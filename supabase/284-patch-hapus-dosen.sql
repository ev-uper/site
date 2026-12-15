-- =====================================================================
--  284 — Hapus dosen dari Kelola dosen (pemilik 2026-12-15)
--
--  Untuk salah input atau baris ganda. Dosen yang datanya sudah dipakai TIDAK bisa dihapus lewat jalan ini: banyak
--  tabel memakai "on delete cascade" (karya_penulis, kelas_dosen, hibah_tim, ...) atau "set null" (pengesah RPS,
--  pembimbing TA, ...), jadi penghapusan biasa menghilangkan data tanpa peringatan. Yang pindah: nonaktifkan.
--
--    dosen_terpakai(p_dosen uuid) -> (tabel, kolom, jumlah)   khusus admin; kosong = boleh dihapus.
--        Relasi dibaca dari katalog (foreign key ke dosen), jadi tabel baru ikut diperiksa; ditambah kolom
--        teks NIDN, email penugasan, dan larik penguji/pembimbing yang tidak punya foreign key.
--        Tidak dihitung: pemakaian_halaman dan pintasan_saya (catatan pribadi, ikut terhapus).
--    hapus_dosen(p_dosen uuid) -> nama yang dihapus            khusus admin; bukan akun sendiri; menolak bila terpakai.
--
--  Penghapusan tercatat di jejak (trigger catat_jejak). Aman dijalankan ulang.
-- =====================================================================

create or replace function public.dosen_terpakai(p_dosen uuid)
returns table (tabel text, kolom text, jumlah bigint)
language plpgsql stable security definer set search_path = public as $$
declare d dosen; r record; v_n bigint;
begin
  if not is_admin() then raise exception 'Khusus admin.'; end if;
  select * into d from dosen where id = p_dosen;
  if d.id is null then raise exception 'Dosen tidak ditemukan.'; end if;
  for r in
    -- foreign key ke dosen (id atau nidn)
    select c.relname::text as t, a.attname::text as k, 'sama' as cara,
           case when f.attname = 'nidn' then d.nidn else d.id::text end as nilai
      from pg_constraint x
      join pg_class c on c.oid = x.conrelid
      join pg_attribute a on a.attrelid = x.conrelid and a.attnum = x.conkey[1]
      join pg_attribute f on f.attrelid = x.confrelid and f.attnum = x.confkey[1]
     where x.contype = 'f' and x.confrelid = 'public.dosen'::regclass
       and c.relname not in ('pemakaian_halaman', 'pintasan_saya')
    union
    -- kolom teks berisi NIDN, tanpa foreign key
    select k.table_name::text, k.column_name::text, 'sama', d.nidn
      from information_schema.columns k
      join information_schema.tables t on t.table_schema = k.table_schema and t.table_name = k.table_name and t.table_type = 'BASE TABLE'
     where k.table_schema = 'public' and k.data_type = 'text' and k.column_name like '%nidn%' and k.table_name <> 'dosen'
    union
    -- penugasan lewat email, dan larik NIDN atau id
    select k.table_name::text, k.column_name::text, m.cara, m.nilai
      from (values ('led_penugasan', 'email', 'email', d.email), ('cpl_kelas', 'dosen_email', 'email', d.email),
                   ('ami_temuan', 'pj_email', 'email', d.email),
                   ('jadwal_ta', 'pembimbing', 'larik', d.nidn), ('jadwal_ta', 'penguji', 'larik', d.nidn),
                   ('pengajuan_mahasiswa', 'ta_penguji', 'larik', d.nidn),
                   ('lkps_prestasi_mahasiswa', 'pembimbing', 'larik', d.nidn),
                   ('surat', 'dosen_ids', 'larik', d.id::text)) as m(t, k, cara, nilai)
      join information_schema.columns k on k.table_schema = 'public' and k.table_name = m.t and k.column_name = m.k
     where m.nilai is not null
    order by 1, 2
  loop
    execute format(case r.cara
        when 'larik' then 'select count(*) from public.%I where $1 = any(%I::text[])'
        when 'email' then 'select count(*) from public.%I where lower(%I) = lower($1)'
        else 'select count(*) from public.%I where %I::text = $1' end, r.t, r.k) into v_n using r.nilai;
    if v_n > 0 then tabel := r.t; kolom := r.k; jumlah := v_n; return next; end if;
  end loop;
end $$;

create or replace function public.hapus_dosen(p_dosen uuid)
returns text language plpgsql security definer set search_path = public as $$
declare d dosen; v_pakai text;
begin
  if not is_admin() then raise exception 'Khusus admin.'; end if;
  select * into d from dosen where id = p_dosen for update;
  if d.id is null then raise exception 'Dosen tidak ditemukan.'; end if;
  if d.id = me() then raise exception 'Akun Anda sendiri tidak bisa dihapus.'; end if;
  select string_agg(t.tabel || '.' || t.kolom || ' (' || t.jumlah || ')', ', ') into v_pakai from dosen_terpakai(p_dosen) t;
  if v_pakai is not null then
    raise exception '% sudah dipakai di: %. Nonaktifkan saja.', d.nama, v_pakai; end if;
  delete from dosen where id = p_dosen;
  return d.nama;
end $$;

revoke all on function public.dosen_terpakai(uuid) from public, anon;
revoke all on function public.hapus_dosen(uuid) from public, anon;
grant execute on function public.dosen_terpakai(uuid) to authenticated;
grant execute on function public.hapus_dosen(uuid) to authenticated;
