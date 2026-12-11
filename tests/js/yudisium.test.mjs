// Berkas yudisium per berkas (257, pemilik 2026-12-03): status butir, rekap, saringan, CSV/Excel, folder fakultas, nama salinan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BERKAS_YUDISIUM_BAWAAN, kelengkapanYudisium, statusButirYudisium } from '../../site/pengajuan-mhs.js';
import { folderIdDrive, rekapYudisium, saringYudisium, lembarKelengkapan, csvDari, namaSalinan, periodePengajuan, formDaftarSiap } from '../../site/yudisium.js';

const WAJIB = BERKAS_YUDISIUM_BAWAAN.filter(d => d.wajib).map(d => d.kode);
const f = (jenis, periksa = null, id = Math.random()) => ({ id, jenis, url: 'https://drive.google.com/file/d/X/view', periksa });

test('status butir: benar menang, lalu menunggu, lalu ditolak', () => {
  assert.equal(statusButirYudisium([]), 'belum');
  assert.equal(statusButirYudisium([f('a', 'ditolak')]), 'ditolak');
  assert.equal(statusButirYudisium([f('a', 'ditolak'), f('a')]), 'menunggu');
  assert.equal(statusButirYudisium([f('a', 'ditolak'), f('a', 'benar')]), 'benar');
  const k = kelengkapanYudisium(BERKAS_YUDISIUM_BAWAAN, [f(WAJIB[0], 'benar'), f(WAJIB[1]), f(WAJIB[2], 'ditolak'), f('yud_bukti_tambahan')]);
  assert.equal(k.benar, 1); assert.equal(k.menunggu, 2); assert.deepEqual(k.ditolak.length, 1); assert.equal(k.ada, 3);
});

test('rekap: lengkap hanya bila semua wajib benar; bukti tambahan tidak wajib; berkas terhapus diabaikan', () => {
  const semua = WAJIB.map(j => f(j, 'benar'));
  const xs = [
    { id: 2, nim: '2', nama: 'Budi', status: 'disetujui', data: { periode_id: '7' }, pengajuan_berkas: semua },
    { id: 1, nim: '1', nama: 'Ani', status: 'admin', data: { periode_id: 7 }, pengajuan_berkas: [...semua.slice(1), f(WAJIB[0], 'ditolak'),
      { ...f(WAJIB[0], 'benar'), url: null }] }];
  const r = rekapYudisium(xs);
  assert.deepEqual(r.map(x => x.nim), ['1', '2']);
  assert.equal(r[0].lengkap, false); assert.equal(r[0].benar, WAJIB.length - 1); assert.equal(r[0].belum.length, 1);
  assert.equal(r[1].lengkap, true); assert.equal(r[1].periode_id, 7); assert.equal(periodePengajuan({ data: {} }), null);
  assert.deepEqual(saringYudisium(r, 'lengkap').map(x => x.nim), ['2']);
  assert.deepEqual(saringYudisium(r, 'ditolak').map(x => x.nim), ['1']);
  assert.deepEqual(saringYudisium(r, 'menunggu'), []);
  const L = lembarKelengkapan(r);
  assert.equal(L[0].length, 6 + WAJIB.length);
  assert.deepEqual(L[1].slice(0, 5), [1, '1', 'Ani', 'Belum lengkap', `${WAJIB.length - 1}/${WAJIB.length}`]);
  assert.equal(L[1][6], 'ditolak'); assert.equal(L[2][3], 'Lengkap');
  const csv = csvDari([['a', 'b,c'], ['"x"', 1]]);
  assert.equal(csv, '﻿a,"b,c"\r\n"""x""",1\r\n');
});

test('folder fakultas: sama dengan pola SQL dan cek di tabel', () => {
  assert.equal(folderIdDrive('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing'), '1AbCdEfGhIjKlMnOp');
  assert.equal(folderIdDrive('https://drive.google.com/drive/u/1/folders/1AbCdEfGhIjKlMnOp'), '1AbCdEfGhIjKlMnOp');
  assert.equal(folderIdDrive('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view'), '');
  assert.equal(folderIdDrive('http://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp'), '');
  const sql = readFileSync(new URL('../../supabase/instal-lengkap.sql', import.meta.url), 'utf8');
  assert.ok(sql.includes(String.raw`'^https://drive\.google\.com/drive/(u/[0-9]+/)?folders/[A-Za-z0-9_-]{10,}([/?#]\S*)?$'`));
});

test('nama berkas <Label>_<Nama Lengkap>_<NIM> (258, pemilik 2026-12-04), sama dengan Apps Script', () => {
  assert.equal(namaSalinan('Form Pendaftaran Yudisium', 'Ani Rahma', '102219001', 'PDF'), 'Form Pendaftaran Yudisium_Ani Rahma_102219001.pdf');
  assert.equal(namaSalinan('Bukti tambahan', 'Ani', '1', 'jpg', 2), 'Bukti tambahan 2_Ani_1.jpg');
  assert.equal(namaSalinan('TOEFL/IELTS', 'A:B', '1', 'pdf'), 'TOEFL_IELTS_A_B_1.pdf');
  assert.equal(namaSalinan('L', 'x'.repeat(300), '1', 'pdf').length, 184);
  const gs = readFileSync(new URL('../../apps-script/Code.gs', import.meta.url), 'utf8');
  const i = gs.indexOf('function namaBerkasYud_'), f = gs.slice(i, gs.indexOf('\n}\n', i));
  // Fungsi Apps Script dijalankan di sini: hasilnya harus sama dengan versi situs.
  const namaGs = new Function(f + '\n}\nreturn namaBerkasYud_;')();
  for (const a of [['Form Pendaftaran Yudisium', 'Ani Rahma', '102219001', 'PDF', 0], ['Bukti tambahan', 'Ani', '1', 'jpg', 2],
    ['TOEFL/IELTS', 'A:B  C', '1', 'pdf', 0], ['L', 'x'.repeat(300), '1', 'pdf', 0]]) assert.equal(namaGs(...a), namaSalinan(...a));
  assert.match(gs, /namaBerkasYud_\(b\.label, b\.mahasiswa, b\.nim, ext, nomor\)/);
  assert.match(gs, /if \(p\.jenis === 'yudisium'\) req\.filename = namaBerkasYud_\(labelYud_\(cfg, jb\), p\.nama, p\.nim, ext\)/);
  assert.match(gs, /req\.kind === 'yud_salin'/);
});

test('rekap di folder fakultas (pemilik 2026-12-04): satu Google Spreadsheet di folder induk, diganti tiap Salin, hanya bila tidak ada sisa', () => {
  const gs = readFileSync(new URL('../../apps-script/Code.gs', import.meta.url), 'utf8');
  const i = gs.indexOf('function tulisRekapYud_'), f = gs.slice(i, gs.indexOf('\n}\n', i));
  assert.match(gs, /var REKAP_YUD_NAMA = '00_Rekap kelengkapan yudisium';/);
  assert.match(f, /MimeType\.GOOGLE_SHEETS/); assert.match(f, /moveTo\(tujuan\)/);
  assert.match(f, /sh\.clear\(\)/);                       // diganti list baru, spreadsheet (dan tautannya) tetap
  assert.match(f, /\/\^\[=\+\\-@\]\/\.test\(s\)/);         // nama mahasiswa tidak dibaca sebagai rumus
  assert.match(f, /REKAP_YUD_NAMA \+ '\.csv'/);           // CSV versi sebelumnya dibuang
  assert.match(gs, /if \(!sisa && Array\.isArray\(req\.rekap\)/);
  const html = readFileSync(new URL('../../site/yudisium.html', import.meta.url), 'utf8');
  assert.match(html, /rekap: baris, periode_nama/);
  assert.match(html, /const REKAP_NAMA = '00_Rekap kelengkapan yudisium';/);
});

test('Tugas saya: yudisium hanya muncul sebagai "Periksa n berkas yudisium" bila ada berkas belum diperiksa', async () => {
  const { tugasSaya } = await import('../../site/tugas-saya.js');
  const saya = { id: 'a1', peran: 'admin', dtps: true, kategori: 'tetap', koordinator: [] };
  const kini = new Date('2026-12-03T10:00:00+07:00');
  const yud = (id, berkas, status = 'admin') => ({ id, jenis: 'yudisium', status, nama: 'Mhs ' + id, diperbarui: '2026-12-01', pengajuan_berkas: berkas });
  const ps = [yud(1, [{ periksa: null, url: 'u', dibuat: '2026-12-02' }, { periksa: 'benar', url: 'u', dibuat: '2026-12-01' }]),
    yud(2, [{ periksa: 'ditolak', url: 'u', dibuat: '2026-12-01' }]),
    { id: 3, jenis: 'surat', status: 'admin', nama: 'Mhs Surat', diperbarui: '2026-12-01' }];
  const t = tugasSaya({ saya, karya: [], pengajuanMhs: ps }, kini);
  const yt = t.filter(x => x.jenis === 'yudisium_periksa');
  assert.equal(yt.length, 1); assert.match(yt[0].judul, /Periksa 1 berkas yudisium/); assert.match(yt[0].rinci, /Mhs 1 \(1\)/);
  assert.equal(yt[0].href, 'yudisium.html#menunggu');
  const lama = t.find(x => x.jenis === 'pengajuan_mhs');
  assert.match(lama.judul, /Periksa 1 pengajuan/); assert.match(lama.rinci, /Mhs Surat/); assert.ok(!/Mhs [12]\b/.test(lama.rinci));
});

test('259: form pendaftaran dibuat sesudah isian+spesimen ada, wajib lain benar, dan penghapusan MK (bila diajukan) benar', () => {
  const r = (st, ada = false) => ({ butir: [
    { kode: 'yud_form_pendaftaran', wajib: true, status: ada ? 'benar' : 'belum', berkas: ada ? [{ id: 9 }] : [] },
    { kode: 'yud_laporan_ta', wajib: true, status: st }, { kode: 'yud_hapus_mk', wajib: false, status: 'belum' }] });
  assert.match(formDaftarSiap(r('benar'), {}).alasan, /Menunggu mahasiswa/);
  assert.match(formDaftarSiap(r('menunggu'), { form: {}, ttd_mhs: 'x' }).alasan, /1 berkas wajib lain/);
  assert.match(formDaftarSiap(r('benar'), { form: {}, ttd_mhs: 'x', hapus_mk: { mk: [] } }).alasan, /penghapusan MK/);
  assert.match(formDaftarSiap(r('benar'), { form: {}, ttd_mhs: 'x' }).alasan, /Foto hard copy diterima/);   // 260
  const hc = { oleh: 'Admin', waktu: '2026-12-04T03:00:00Z' };
  assert.deepEqual(formDaftarSiap(r('benar'), { form: {}, ttd_mhs: 'x', foto_hardcopy: hc }), { siap: true, ada: false, alasan: '' });
  assert.equal(formDaftarSiap(r('benar', true), { form: {}, ttd_mhs: 'x', foto_hardcopy: hc }).ada, true);
});
