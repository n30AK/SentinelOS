-- SentinelOS migrasi 3: rate limit untuk endpoint ingestion.
-- Penghitung disimpan di Postgres agar berlaku lintas instance serverless.
-- Tabel tidak bisa diakses anon/authenticated langsung; hanya lewat fungsi security definer.

create table if not exists public.ingest_rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);

alter table public.ingest_rate_limits enable row level security;
revoke all on public.ingest_rate_limits from anon, authenticated;

-- Mengembalikan true bila permintaan masih dalam batas. Jendela direset setelah p_window_seconds.
create or replace function public.ingest_rate_check(p_key text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_hits integer;
begin
  if p_key is null or char_length(p_key) > 200 or p_limit < 1 or p_window_seconds < 1 then
    raise exception 'invalid rate limit arguments' using errcode = '22023';
  end if;

  insert into public.ingest_rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update set
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end,
    hits         = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end
  returning hits into v_hits;

  return v_hits <= p_limit;
end;
$$;

revoke all on function public.ingest_rate_check(text, integer, integer) from public;
grant execute on function public.ingest_rate_check(text, integer, integer) to anon, authenticated;
