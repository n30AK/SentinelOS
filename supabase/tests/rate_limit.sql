-- Pengujian rate limit ingestion. Jalankan di SQL editor Supabase. Seluruh data di-rollback.
begin;
do $$
declare
  ok boolean;
  i int;
  blocked boolean := false;
begin
  -- Batas 3 per jendela: permintaan ke-1..3 lolos, ke-4 diblokir.
  for i in 1..3 loop
    ok := public.ingest_rate_check('test:rl-a', 3, 60);
    if not ok then raise exception 'FAIL 1: permintaan ke-% seharusnya lolos', i; end if;
  end loop;
  ok := public.ingest_rate_check('test:rl-a', 3, 60);
  if ok then raise exception 'FAIL 2: permintaan ke-4 seharusnya diblokir'; end if;

  -- Kunci berbeda memiliki penghitung sendiri.
  ok := public.ingest_rate_check('test:rl-b', 3, 60);
  if not ok then raise exception 'FAIL 3: kunci lain seharusnya tidak terpengaruh'; end if;

  -- Jendela kedaluwarsa: penghitung direset.
  update public.ingest_rate_limits set window_start = now() - interval '2 minutes' where key = 'test:rl-a';
  ok := public.ingest_rate_check('test:rl-a', 3, 60);
  if not ok then raise exception 'FAIL 4: setelah jendela habis seharusnya lolos lagi'; end if;

  -- Argumen tidak valid ditolak.
  begin
    perform public.ingest_rate_check('x', 0, 60);
    raise exception 'FAIL 5: limit 0 seharusnya ditolak';
  exception when sqlstate '22023' then null;
  end;

  raise notice 'rate_limit: 5/5 lulus';
end $$;
rollback;
