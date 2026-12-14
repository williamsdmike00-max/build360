-- Trigger functions are never called directly; keep them out of the public RPC API.
revoke execute on function public.crm_business_created() from public, anon, authenticated;
revoke execute on function public.crm_touch_contact() from public, anon, authenticated;
revoke execute on function public.crm_deal_closed_at() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
-- Access helpers are only needed by signed-in users (RLS policies call them).
revoke execute on function public.can_access_business(uuid) from public, anon;
revoke execute on function public.can_edit_business(uuid) from public, anon;
grant execute on function public.can_access_business(uuid) to authenticated;
grant execute on function public.can_edit_business(uuid) to authenticated;
alter function public.set_updated_at() set search_path = '';
