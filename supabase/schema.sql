-- PaperChecker Database Schema — consolidated bootstrap reference
--
-- This file reflects the schema as currently deployed to the "PaperChecker AI"
-- Supabase project (kowgbcqwpavfziijgbbf), including all fixes applied during
-- the backend security audit (see supabase/migrations/ for the incremental
-- history). Run this on a fresh Supabase project to reproduce the current
-- state in one pass; on an existing project, prefer applying the files in
-- supabase/migrations/ in order instead of re-running this file.

-- 1. EXTENSIONS
create extension if not exists "uuid-ossp";

-- 2. TABLES
create table if not exists public.teachers (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text,
  avatar_url text,
  created_at timestamptz default now()
);

create table if not exists public.classes (
  id uuid primary key default uuid_generate_v4(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  name text not null,
  division text,
  created_at timestamptz default now()
);

create table if not exists public.students (
  id uuid primary key default uuid_generate_v4(),
  class_id uuid not null references public.classes(id) on delete cascade,
  name text not null,
  roll_number text not null,
  created_at timestamptz default now(),
  unique(class_id, roll_number)
);

create table if not exists public.exams (
  id uuid primary key default uuid_generate_v4(),
  class_id uuid not null references public.classes(id) on delete cascade,
  name text not null,
  date date not null,
  total_marks integer not null,
  question_paper_url text,   -- storage path, e.g. "question-papers/{examId}/{filename}" (NOT a public URL)
  answer_key_url text,       -- storage path, e.g. "answer-keys/{examId}/{filename}" (NOT a public URL)
  grading_difficulty text default 'medium' check (grading_difficulty in ('easy', 'medium', 'hard')),
  handwriting_check boolean default false,
  handwriting_max_marks integer default 0,
  grammar_check boolean default false,
  grammar_max_marks integer default 0,
  created_at timestamptz default now()
);

create table if not exists public.submissions (
  id uuid primary key default uuid_generate_v4(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  submission_url text,       -- storage path, e.g. "submissions/{examId}/{studentId}/{filename}" (NOT a public URL)
  status text default 'pending' check (status in ('pending', 'processing', 'graded', 'error')),
  marks_obtained decimal,
  ai_response jsonb,
  error_message text,
  created_at timestamptz default now(),
  graded_at timestamptz,
  unique(exam_id, student_id)
);

-- Server-side rate limiting for the grade-submission edge function.
create table if not exists public.grading_rate_limits (
  teacher_id uuid primary key references public.teachers(id) on delete cascade,
  window_start timestamptz not null default now(),
  request_count int not null default 0
);

-- 3. ROW LEVEL SECURITY
alter table public.teachers enable row level security;
alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.exams enable row level security;
alter table public.submissions enable row level security;
alter table public.grading_rate_limits enable row level security;
-- grading_rate_limits intentionally has NO policies for authenticated/anon:
-- only the edge function's service-role client touches it (bypasses RLS).

-- 4. RLS POLICIES (auth.uid() wrapped in a SELECT to avoid per-row re-evaluation)
create policy "teachers_self_management" on public.teachers
  for all using ((select auth.uid()) = id);

create policy "classes_teacher_access" on public.classes
  for all using (teacher_id = (select auth.uid()));

create policy "students_teacher_access" on public.students
  for all using (exists (
    select 1 from public.classes
    where id = students.class_id
    and teacher_id = (select auth.uid())
  ));

create policy "exams_teacher_access" on public.exams
  for all using (exists (
    select 1 from public.classes
    where id = exams.class_id
    and teacher_id = (select auth.uid())
  ));

create policy "submissions_teacher_access" on public.submissions
  for all using (exists (
    select 1 from public.exams
    join public.classes on public.exams.class_id = public.classes.id
    where public.exams.id = submissions.exam_id
    and public.classes.teacher_id = (select auth.uid())
  ));

create policy "service_role_full_access" on public.submissions
  for all to service_role using (true) with check (true);

-- 5. STORAGE — private bucket, ownership-scoped policies
-- (see supabase/migrations/20260701121647_scope_storage_policies_to_exam_owner.sql)
insert into storage.buckets (id, name, public)
values ('exam-files', 'exam-files', false)
on conflict (id) do update set public = false;

create or replace function public.owns_exam_storage_object(object_name text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.exams e
    join public.classes c on c.id = e.class_id
    where e.id::text = (storage.foldername(object_name))[2]
      and c.teacher_id = auth.uid()
  );
$$;

create policy "exam_files_owner_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'exam-files' and public.owns_exam_storage_object(name));

create policy "exam_files_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'exam-files' and public.owns_exam_storage_object(name));

create policy "exam_files_owner_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'exam-files' and public.owns_exam_storage_object(name));

create policy "exam_files_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'exam-files' and public.owns_exam_storage_object(name));

-- 6. SERVER-SIDE RATE LIMITING (see supabase/migrations/20260701121703_add_grading_rate_limit.sql)
create or replace function public.check_and_increment_rate_limit(
  p_teacher_id uuid,
  p_limit int,
  p_window_seconds int
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row record;
begin
  insert into public.grading_rate_limits (teacher_id, window_start, request_count)
  values (p_teacher_id, now(), 1)
  on conflict (teacher_id) do update
    set window_start = case
          when public.grading_rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
          then now()
          else public.grading_rate_limits.window_start
        end,
        request_count = case
          when public.grading_rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
          then 1
          else public.grading_rate_limits.request_count + 1
        end
  returning * into v_row;

  return v_row.request_count <= p_limit;
end;
$$;

revoke execute on function public.check_and_increment_rate_limit(uuid, int, int) from public, anon, authenticated;
grant execute on function public.check_and_increment_rate_limit(uuid, int, int) to service_role;

-- 7. ENABLE REALTIME FOR LIVE SUBMISSION STATUS UPDATES
alter publication supabase_realtime add table public.submissions;

-- 8. NEW-USER TRIGGER (SECURITY DEFINER, but EXECUTE is revoked from
-- anon/authenticated/public — only the trigger itself invokes it)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.teachers (id, email, name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do update set
    email = excluded.email,
    name = coalesce(excluded.name, public.teachers.name),
    avatar_url = coalesce(excluded.avatar_url, public.teachers.avatar_url);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
