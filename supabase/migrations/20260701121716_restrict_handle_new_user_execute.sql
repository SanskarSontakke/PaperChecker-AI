-- Advisor finding: handle_new_user() is SECURITY DEFINER and was callable
-- directly via RPC by anon/authenticated roles (/rest/v1/rpc/handle_new_user),
-- even though it's only meant to run as the on_auth_user_created trigger.
-- Triggers invoke the function regardless of these grants, so revoking
-- direct EXECUTE access does not break the signup flow.
revoke execute on function public.handle_new_user() from public;
revoke execute on function public.handle_new_user() from anon;
revoke execute on function public.handle_new_user() from authenticated;
