-- Fix two advisor findings surfaced by the previous two migrations:

-- 1. owns_exam_storage_object had a mutable search_path. Every reference inside it
-- is already schema-qualified (public.exams, public.classes, storage.foldername,
-- auth.uid()), so pinning search_path to empty is safe and closes the lint.
alter function public.owns_exam_storage_object(text) set search_path = '';

-- 2. check_and_increment_rate_limit was granted to `authenticated`, but it is only
-- ever called by the edge function's service-role client. Granting it to
-- `authenticated` would let any signed-in user call it directly via PostgREST
-- RPC with an arbitrary p_teacher_id, letting them corrupt another teacher's
-- rate-limit counter. Restrict to service_role only.
revoke execute on function public.check_and_increment_rate_limit(uuid, int, int) from authenticated;
