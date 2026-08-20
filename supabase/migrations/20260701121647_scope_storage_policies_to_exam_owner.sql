-- Ownership-scoped storage access for the exam-files bucket.
-- Previously the bucket was public with no storage.objects policies at all,
-- meaning any authenticated user could read/write/delete any file in the bucket,
-- and any unauthenticated caller with a URL could read files forever.

-- 1. Helper: does the authenticated caller own the exam referenced by a storage path?
-- Paths are always "<prefix>/<examId>/..." (question-papers/answer-keys/submissions),
-- so the 2nd folder segment is always the exam id.
create or replace function public.owns_exam_storage_object(object_name text)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.exams e
    join public.classes c on c.id = e.class_id
    where e.id::text = (storage.foldername(object_name))[2]
      and c.teacher_id = auth.uid()
  );
$$;

-- 2. Make the bucket private. The app no longer relies on public URLs:
-- the frontend stores storage paths, and the edge function (service-role)
-- downloads files directly regardless of the public flag.
update storage.buckets set public = false where id = 'exam-files';

-- 3. Drop any previously-documented (but never actually applied) broad policies, defensively.
drop policy if exists "Public Read Access" on storage.objects;
drop policy if exists "Authenticated Upload Access" on storage.objects;
drop policy if exists "Authenticated Delete Access" on storage.objects;
drop policy if exists "Authenticated Update Access" on storage.objects;
drop policy if exists "exam_files_owner_select" on storage.objects;
drop policy if exists "exam_files_owner_insert" on storage.objects;
drop policy if exists "exam_files_owner_update" on storage.objects;
drop policy if exists "exam_files_owner_delete" on storage.objects;

-- 4. Ownership-scoped policies: a teacher may only read/write/delete files
-- that live under an exam belonging to one of their own classes.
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
