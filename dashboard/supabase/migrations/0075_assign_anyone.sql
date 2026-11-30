-- Anyone in emet can give a task to anyone (not only their own group).
-- Project tasks still only go to that project's members; Ollin guests only get project tasks.
create or replace function public.can_assign(p_card_id uuid, p_user uuid) returns boolean language sql stable security definer set search_path = public as $$
  select public.is_leader() or public.is_coach() or p_user = public.my_profile_id() or coalesce((
    select case when b.owner_id is not null then true -- private boards: assignees_only_owner decides
                when b.project_id is not null then exists (select 1 from public.project_members m where m.project_id = b.project_id and m.user_id = p_user)
                else public.is_member() and exists (select 1 from public.profiles p where p.id = p_user and not p.is_guest) end
    from public.cards c join public.boards b on b.id = c.board_id where c.id = p_card_id), false)
$$;
