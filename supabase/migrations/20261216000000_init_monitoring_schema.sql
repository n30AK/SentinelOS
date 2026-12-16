-- SentinelOS: skema awal untuk monitoring host dan event keamanan.
-- Setiap baris dimiliki oleh satu user (owner_id) dan dilindungi RLS.

create table if not exists public.hosts (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 100),
  hostname     text,
  status       text not null default 'unknown'
               check (status in ('online', 'degraded', 'offline', 'unknown')),
  last_seen_at timestamptz,
  created_at   timestamptz not null default now()
);

create table if not exists public.events (
  id         bigint generated always as identity primary key,
  host_id    uuid not null references public.hosts(id) on delete cascade,
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  severity   text not null check (severity in ('info', 'warning', 'critical')),
  kind       text not null check (char_length(kind) between 1 and 60),
  message    text not null check (char_length(message) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists events_owner_created_idx on public.events (owner_id, created_at desc);
create index if not exists events_host_idx on public.events (host_id);

alter table public.hosts  enable row level security;
alter table public.events enable row level security;

create policy "hosts: owner can read"
  on public.hosts for select to authenticated using (owner_id = (select auth.uid()));
create policy "hosts: owner can insert"
  on public.hosts for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "hosts: owner can update"
  on public.hosts for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "hosts: owner can delete"
  on public.hosts for delete to authenticated using (owner_id = (select auth.uid()));

create policy "events: owner can read"
  on public.events for select to authenticated using (owner_id = (select auth.uid()));
create policy "events: owner can insert"
  on public.events for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "events: owner can delete"
  on public.events for delete to authenticated using (owner_id = (select auth.uid()));

-- Event hanya boleh merujuk host milik user yang sama.
create or replace function public.events_host_owner_check()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (
    select 1 from public.hosts h
    where h.id = new.host_id and h.owner_id = new.owner_id
  ) then
    raise exception 'host % does not belong to owner %', new.host_id, new.owner_id;
  end if;
  return new;
end;
$$;

create trigger events_host_owner_check
  before insert or update on public.events
  for each row execute function public.events_host_owner_check();
