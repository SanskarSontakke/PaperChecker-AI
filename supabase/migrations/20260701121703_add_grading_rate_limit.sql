-- Server-side rate limiting for the grade-submission edge function.
-- The previous rate limit lived only in browser memory (grading.service.ts),
-- trivially bypassed by a page refresh or a direct API call.

create table if not exists public.grading_rate_limits (
  teacher_id uuid primary key references public.teachers(id) on delete cascade,
  window_start timestamptz not null default now(),
  request_count int not null default 0
);

alter table public.grading_rate_limits enable row level security;
-- No policies for authenticated/anon: only the edge function (service_role,
-- which bypasses RLS) touches this table. Teachers never query it directly.

-- Atomic check-and-increment: returns true if the caller is still within the
-- limit (and increments the counter), false if the limit is already exceeded.
-- Uses a single INSERT ... ON CONFLICT to avoid a race between concurrent requests.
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

revoke execute on function public.check_and_increment_rate_limit(uuid, int, int) from public;
revoke execute on function public.check_and_increment_rate_limit(uuid, int, int) from anon;
grant execute on function public.check_and_increment_rate_limit(uuid, int, int) to authenticated, service_role;
