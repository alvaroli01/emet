-- Alvaro, 2026-12-02: emet Agency — the system the team runs the marketing agency from.
-- Playbook: obsidian/emet/🟢 Projects/emet Agency/. Leads stay in Scout / Customer prospects;
-- this adds what happens after a client says yes: the client list and each client's content calendar,
-- plus a private link (no login) where the client approves the pieces. No answer in 48 h = approved.

create table public.agency_clients (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (length(name) between 1 and 120),
  package         text not null default 'starter' check (package in ('starter', 'growth', 'expansion', 'custom')),
  monthly_fee     numeric(10,2) check (monthly_fee >= 0),
  status          text not null default 'onboarding' check (status in ('onboarding', 'active', 'paused', 'ended')),
  start_date      date,
  renewal_date    date,
  main_contact_id uuid references public.profiles(id) on delete set null,
  languages       text,
  platforms       text,
  drive_url       text,
  notes           text,
  approve_token   uuid not null unique default gen_random_uuid(),   -- the client's private approval link
  created_by      uuid default public.my_profile_id() references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create trigger agency_clients_updated before update on public.agency_clients
  for each row execute function public.set_updated_at();

create table public.agency_pieces (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.agency_clients(id) on delete cascade,
  planned_for date not null,
  platform    text not null default 'instagram',
  format      text not null default 'post' check (format in ('post', 'carousel', 'reel', 'story', 'ad', 'other')),
  idea        text not null check (length(idea) between 1 and 500),
  goal        text check (goal in ('reach', 'trust', 'sell')),
  language    text,
  owner_id    uuid references public.profiles(id) on delete set null,
  status      text not null default 'idea' check (status in ('idea', 'making', 'check', 'to_client', 'approved', 'scheduled', 'live')),
  file_link   text,
  client_note text,                     -- what the client asked to change
  sent_at     timestamptz,              -- when it went to the client (48 h clock)
  decided_at  timestamptz,
  decided_by  text check (decided_by in ('client', 'auto')),
  created_at  timestamptz not null default now()
);
create index on public.agency_pieces (client_id, planned_for);

-- Start/stop the 48 h clock when a piece is sent to / taken back from the client
create or replace function public.agency_piece_clock() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'to_client' and (tg_op = 'INSERT' or old.status is distinct from 'to_client') then
    new.sent_at := now(); new.decided_at := null; new.decided_by := null;
  elsif new.status not in ('to_client', 'approved', 'scheduled', 'live') then
    new.sent_at := null;
  end if;
  return new;
end $$;
create trigger agency_pieces_clock before insert or update on public.agency_pieces
  for each row execute function public.agency_piece_clock();

grant select, insert, update, delete on public.agency_clients to authenticated;
grant select, insert, update, delete on public.agency_pieces to authenticated;
alter table public.agency_clients enable row level security;
alter table public.agency_pieces enable row level security;

-- The whole team works on every client together; coaches can look
create policy agency_clients_read on public.agency_clients for select to authenticated using (public.is_member() or public.is_coach());
create policy agency_clients_write on public.agency_clients for all to authenticated using (public.is_member()) with check (public.is_member());
create policy agency_pieces_read on public.agency_pieces for select to authenticated using (public.is_member() or public.is_coach());
create policy agency_pieces_write on public.agency_pieces for all to authenticated using (public.is_member()) with check (public.is_member());

-- 48 h rule: pieces waiting on the client for 48 h count as approved
create or replace function public.agency_auto_approve() returns int language sql security definer set search_path = '' as $$
  with done as (
    update public.agency_pieces set status = 'approved', decided_at = now(), decided_by = 'auto'
     where status = 'to_client' and sent_at < now() - interval '48 hours'
    returning 1)
  select count(*)::int from done
$$;
revoke execute on function public.agency_auto_approve() from public, anon;
grant execute on function public.agency_auto_approve() to authenticated;

-- Client approval page (no login; the token is the key). Shows only what was sent to them.
create or replace function public.agency_review(p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.agency_clients;
begin
  select * into c from public.agency_clients where approve_token = p_token and status <> 'ended';
  if not found then return null; end if;
  update public.agency_pieces set status = 'approved', decided_at = now(), decided_by = 'auto'
   where client_id = c.id and status = 'to_client' and sent_at < now() - interval '48 hours';
  return jsonb_build_object(
    'client', c.name,
    'pieces', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'planned_for', p.planned_for, 'platform', p.platform, 'format', p.format,
               'idea', p.idea, 'language', p.language, 'file_link', p.file_link, 'status', p.status, 'sent_at', p.sent_at,
               'client_note', p.client_note) order by p.planned_for, p.created_at)
      from public.agency_pieces p
      where p.client_id = c.id
        and (p.status = 'to_client' or (p.status in ('approved', 'scheduled', 'live') and p.planned_for >= current_date - 31))
    ), '[]'::jsonb));
end $$;

-- The client's answer: approve, or send back with what to change
create or replace function public.agency_decide(p_token uuid, p_piece uuid, p_ok boolean, p_note text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not p_ok and coalesce(length(trim(p_note)), 0) = 0 then return false; end if;
  update public.agency_pieces p
     set status = case when p_ok then 'approved' else 'making' end,
         client_note = case when p_ok then p.client_note else left(trim(p_note), 1000) end,
         decided_at = now(), decided_by = 'client'
   where p.id = p_piece and p.status = 'to_client'
     and p.client_id = (select id from public.agency_clients where approve_token = p_token and status <> 'ended');
  return found;
end $$;

revoke execute on function public.agency_review(uuid) from public;
revoke execute on function public.agency_decide(uuid, uuid, boolean, text) from public;
grant execute on function public.agency_review(uuid) to anon, authenticated;
grant execute on function public.agency_decide(uuid, uuid, boolean, text) to anon, authenticated;
