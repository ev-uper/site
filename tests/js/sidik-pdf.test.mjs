// 273: sidik SHA-256 berkas PDF bertanda tangan QR (site/sidik-pdf.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { sidikBytes, b64KeBytes, belumAda273, teksHasilSidik, catatSidik, KET_SIDIK } from '../../site/sidik-pdf.js';

const baca = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const HANYA_SUMBER = { skip: !existsSync(new URL('../../tools/make_package.py', import.meta.url)) && 'hanya di repo sumber (patch bernomor)' };

test('273: sidikBytes = SHA-256 heksadesimal (vektor uji FIPS "abc"); base64 -> bytes', async () => {
  assert.equal(await sidikBytes(new TextEncoder().encode('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.deepEqual([...b64KeBytes('JVBERg==')], [0x25, 0x50, 0x44, 0x46]);   // "%PDF"
  assert.equal(await sidikBytes(b64KeBytes('JVBERg==')), await sidikBytes(new TextEncoder().encode('%PDF')));
});

test('273: catatSidik mengirim sidik huruf kecil + kode huruf kecil; patch belum ada = null, galat lain dilempar', async () => {
  const panggil = [];
  const sb = galat => ({ rpc: async (n, a) => { panggil.push([n, a]); return { data: galat ? null : { ok: true }, error: galat }; } });
  const s = await catatSidik(sb(null), 'mhs', 'ABCDEF01-0000-4000-8000-000000000000', new TextEncoder().encode('abc'));
  assert.equal(s, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.deepEqual(panggil[0], ['sidik_catat', { p_sumber: 'mhs', p_kode: 'abcdef01-0000-4000-8000-000000000000', p_sidik: s }]);
  assert.equal(await catatSidik(sb({ message: 'Could not find the function public.sidik_catat in the schema cache' }), 'ttd', 'x', new Uint8Array(1)), null);
  await assert.rejects(catatSidik(sb({ message: 'Sidik berkas dicatat penanda tangannya' }), 'ttd', 'x', new Uint8Array(1)), /gagal dicatat: Sidik berkas dicatat/);
  assert.ok(belumAda273({ message: 'function sidik_cek does not exist' }) && !belumAda273({ message: 'permission denied' }));
});

test('273: teks hasil pemeriksaan berkas: asli (dengan versi), bukan asli, belum ada sidik', () => {
  const ok = teksHasilSidik({ ada: true, cocok: true, ket: 'kaprodi', dibuat: '2026-12-08T02:00:00Z' });
  assert.equal(ok.ok, true);
  assert.equal(ok.judul, 'Berkas asli');
  assert.match(ok.isi, /^Isi berkas ini sama persis dengan formulir yang dibubuhi QR Kaprodi yang dibuat sistem pada 8 Desember 2026.* WIB\.$/);
  const wali = teksHasilSidik({ ada: true, cocok: true, ket: 'wali', dibuat: '2026-12-08T02:00:00Z' }, r => (r.ket === 'wali' ? 'Ini versi sebelum QR Kaprodi.' : ''));
  assert.match(wali.isi, /QR dosen wali.*Ini versi sebelum QR Kaprodi\.$/);
  const bukan = teksHasilSidik({ ada: true, cocok: false });
  assert.equal(bukan.ok, false);
  assert.equal(bukan.judul, 'Bukan berkas asli');
  assert.match(bukan.isi, /dipotong atau ditempel/);
  assert.equal(teksHasilSidik({ ada: false, cocok: false }).judul, 'Belum bisa diperiksa');
  assert.deepEqual(Object.keys(KET_SIDIK).sort(), ['dokumen', 'fpi', 'hapus_mk', 'insentif', 'kaprodi', 'wali']);
});

test('273: setiap pembuat berkas mencatat sidik SEBELUM berkas disimpan/diunduh; halaman verifikasi memasang pemeriksaan berkas', () => {
  const sebelum = (f, a, b) => { const h = baca(f), i = h.indexOf(a), j = h.indexOf(b, i); assert.ok(i > 0 && j > i, `${f}: ${a} sebelum ${b}`); };
  sebelum('site/insentif.html', "catatSidik(sb, 'ttd', t.kode, bytes)", 'simpanBlob(');
  sebelum('site/tanda-tangan-dokumen.html', "catatSidik(sb, 'ttd', q.kode, b64KeBytes(data))", "kind: 'ttd_simpan'");
  sebelum('site/pengajuan-mahasiswa.html', "catatSidik(sb, 'mhs', s.kode, b64KeBytes(data))", "kind: 'mhs_stempel'");
  sebelum('site/persetujuan-yudisium.html', "catatSidik(sb, 'yudisium', x.isi.kode, bytes)", "kind: 'yud_form_simpan'");
  for (const f of ['site/verifikasi-ttd.html', 'site/formulir-mahasiswa.html', 'site/verifikasi-yudisium.html'])
    assert.match(baca(f), /pasangPeriksaBerkas\(\$\('isi'\), sb, kode/, f);
});

test('273: SQL — tabel tertutup, catat hanya yang berhak, cek publik', HANYA_SUMBER, () => {
  const sql = baca('supabase/instal-lengkap.sql');
  assert.match(sql, /revoke all on public\.sidik_pdf from anon, authenticated/);
  assert.match(sql, /revoke all on function public\.sidik_catat\(text, text, text\) from public, anon;/);
  assert.match(sql, /grant execute on function public\.sidik_cek\(text, text\) to anon, authenticated/);
  for (const s of ['formulir_peran(p)', 'yud_form_boleh_simpan(p, v_form)', 'pengelola_insentif()', 'q.penanda_id = me()']) assert.ok(sql.includes(s), s);
});
