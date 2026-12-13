-- INSERT ... RETURNING checks the SELECT policy against the new row, but the
-- security-definer helper can't see a row inserted in the same statement.
-- Check ownership directly first so owners can create and read their business.
drop policy "Read accessible businesses" on public.businesses;
create policy "Read accessible businesses" on public.businesses for select
  using (owner_id = (select auth.uid()) or public.can_access_business(id));

drop policy "Edit businesses" on public.businesses;
create policy "Edit businesses" on public.businesses for update
  using (owner_id = (select auth.uid()) or public.can_edit_business(id))
  with check (owner_id = (select auth.uid()) or public.can_edit_business(id));
