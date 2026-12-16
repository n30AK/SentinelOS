-- SentinelOS migrasi 2: token agent per host, ingestion heartbeat/event, dan acknowledge alert.
-- Agent tidak memiliki sesi Supabase; autentikasi memakai token (disimpan sebagai SHA-256).

alter table public.hosts  add column if not exists token_hash text unique;
alter table public.events add column if not exists acknowledged_at timestamptz;

create index if not exists events_open_alerts_idx
  on public.events (owner_id, created_at desc)
  where acknowledged_at is null and severity in ('warning', 'critical');

create policy "events: owner can acknowledge"
  on public.events for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Dijadikan security definer agar tetap bisa membaca hosts saat dipanggil dari fungsi ingestion (role anon).
create or replace function public.events_host_owner_check()
returns trigger language plpgsql security definer set search_path = '' as $$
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

create or replace function public.ingest_heartbeat(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_host uuid;
begin
  if p_token is null or char_length(p_token) > 200 then
    raise exception 'invalid agent token' using errcode = '28000';
  end if;

  update public.hosts
     set last_seen_at = now(), status = 'online'
   where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex')
  returning id into v_host;

  if v_host is null then
    raise exception 'invalid agent token' using errcode = '28000';
  end if;
  return v_host;
end;
$$;

create or replace function public.ingest_event(
  p_token text, p_severity text, p_kind text, p_message text
)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_host uuid;
  v_owner uuid;
  v_id bigint;
begin
  if p_token is null or char_length(p_token) > 200 then
    raise exception 'invalid agent token' using errcode = '28000';
  end if;

  select h.id, h.owner_id into v_host, v_owner
    from public.hosts h
   where h.token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex');

  if v_host is null then
    raise exception 'invalid agent token' using errcode = '28000';
  end if;

  insert into public.events (host_id, owner_id, severity, kind, message)
  values (v_host, v_owner, p_severity, p_kind, p_message)
  returning id into v_id;

  update public.hosts set last_seen_at = now(), status = 'online' where id = v_host;
  return v_id;
end;
$$;

revoke all on function public.ingest_heartbeat(text) from public;
revoke all on function public.ingest_event(text, text, text, text) from public;
grant execute on function public.ingest_heartbeat(text) to anon, authenticated;
grant execute on function public.ingest_event(text, text, text, text) to anon, authenticated;
