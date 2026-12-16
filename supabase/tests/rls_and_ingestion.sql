-- Pengujian integrasi: isolasi RLS antar pengguna, akses anon, dan ingestion token.
-- Jalankan di SQL editor Supabase atau: psql "$DATABASE_URL" -f supabase/tests/rls_and_ingestion.sql
-- Seluruh data uji di-rollback di akhir sehingga tidak meninggalkan jejak.

begin;

do $$
declare
  ua uuid := '11111111-1111-1111-1111-111111111111';
  ub uuid := '22222222-2222-2222-2222-222222222222';
  tok_a text := 'ss_test_token_a_0000000000000000000000000000';
  ha uuid;
  hb uuid;
  n int;
  ev bigint;
  rejected boolean;
begin
  insert into auth.users (id, email) values
    (ua, 'rls-a@test.invalid'),
    (ub, 'rls-b@test.invalid');

  insert into public.hosts (owner_id, name, token_hash)
  values (ua, 'host-a', encode(sha256(convert_to(tok_a, 'utf8')), 'hex'))
  returning id into ha;

  insert into public.hosts (owner_id, name)
  values (ub, 'host-b')
  returning id into hb;

  -- 1. Pengguna A hanya melihat host miliknya.
  perform set_config('request.jwt.claims', json_build_object('sub', ua::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.hosts;
  reset role;
  if n <> 1 then raise exception 'FAIL 1: A melihat % host (harus 1)', n; end if;

  -- 2. Pengguna B tidak bisa membaca host milik A.
  perform set_config('request.jwt.claims', json_build_object('sub', ub::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.hosts where id = ha;
  reset role;
  if n <> 0 then raise exception 'FAIL 2: B bisa membaca host A'; end if;

  -- 3. Pengguna A tidak bisa menyisipkan event untuk host B.
  rejected := false;
  perform set_config('request.jwt.claims', json_build_object('sub', ua::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.events (host_id, owner_id, severity, kind, message)
    values (hb, ua, 'info', 'cross_tenant', 'harus ditolak');
  exception when others then
    rejected := true;
  end;
  reset role;
  if not rejected then raise exception 'FAIL 3: A berhasil menulis event ke host B'; end if;

  -- 4. Role anon tidak bisa membaca tabel hosts secara langsung.
  set local role anon;
  select count(*) into n from public.hosts;
  reset role;
  if n <> 0 then raise exception 'FAIL 4: anon bisa membaca hosts (%)', n; end if;

  -- 5. Token salah ditolak dengan kode 28000.
  rejected := false;
  set local role anon;
  begin
    perform public.ingest_heartbeat('ss_salah_sama_sekali');
  exception when sqlstate '28000' then
    rejected := true;
  end;
  reset role;
  if not rejected then raise exception 'FAIL 5: token salah diterima oleh ingest_heartbeat'; end if;

  -- 6. Token benar: heartbeat mengembalikan host A dan event tersimpan untuk A.
  set local role anon;
  if public.ingest_heartbeat(tok_a) <> ha then raise exception 'FAIL 6a: heartbeat host salah'; end if;
  ev := public.ingest_event(tok_a, 'critical', 'malware_detected', 'uji integrasi');
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', ua::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.events where id = ev and owner_id = ua and host_id = ha;
  reset role;
  if n <> 1 then raise exception 'FAIL 6b: event dari agent tidak tersimpan untuk pemilik yang benar'; end if;

  -- 7. Severity tidak valid ditolak oleh constraint.
  rejected := false;
  set local role anon;
  begin
    perform public.ingest_event(tok_a, 'fatal', 'x', 'y');
  exception when check_violation then
    rejected := true;
  end;
  reset role;
  if not rejected then raise exception 'FAIL 7: severity tidak valid diterima'; end if;

  -- 8. Pemilik bisa mengakui (acknowledge) event miliknya, tetapi pengguna lain tidak.
  perform set_config('request.jwt.claims', json_build_object('sub', ub::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.events set acknowledged_at = now() where id = ev;
  get diagnostics n = row_count;
  reset role;
  if n <> 0 then raise exception 'FAIL 8a: B bisa mengakui event A'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', ua::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.events set acknowledged_at = now() where id = ev;
  get diagnostics n = row_count;
  reset role;
  if n <> 1 then raise exception 'FAIL 8b: pemilik tidak bisa mengakui event sendiri'; end if;

  raise notice 'SEMUA PENGUJIAN RLS & INGESTION LULUS (8/8)';
end $$;

rollback;
