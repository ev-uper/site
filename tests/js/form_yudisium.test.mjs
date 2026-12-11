// Form yudisium otomatis (instal-lengkap.sql, pemilik 2026-12-04): fungsi murni site/form-yudisium.js.
// PDF-nya (pdf-lib dari CDN) diperiksa di peramban (situs coba), bukan di sini.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// Paket templat hanya punya instal-lengkap.sql, bukan patch bernomor (2026-12-09).
const HANYA_SUMBER = { skip: !fs.existsSync(new URL('../../tools/make_package.py', import.meta.url)) && 'hanya di repo sumber (patch bernomor)' };
import { teksAman, bungkus, tanggalForm, LAMPIRAN_DAFTAR, keteranganLampiran, barisDaftar, kurangDaftar, dariDataUrl }
  from '../../site/form-yudisium.js';

test('teksAman: huruf di luar WinAnsi diganti, tanda kutip/pisah dirapikan', () => {
  assert.equal(teksAman('“Uji” – Ṡ…\nbaris'), '"Uji" - S... baris');
  assert.equal(teksAman('Rp 5.000 ✓'), 'Rp 5.000 ?');
  assert.equal(teksAman(null), '');
});

test('bungkus: baris tidak lebih lebar dari batas; kata panjang dipotong', () => {
  const ukur = s => s.length;
  assert.deepEqual(bungkus('satu dua tiga empat', 9, ukur), ['satu dua', 'tiga', 'empat']);
  assert.deepEqual(bungkus('abcdefghijkl', 5, ukur), ['abcde', 'fghij', 'kl']);
  assert.deepEqual(bungkus('', 5, ukur), ['']);
  for (const b of bungkus('Pengaruh variasi kadar air terhadap kuat geser tanah lempung ekspansif', 20, ukur)) assert.ok(b.length <= 20, b);
});

test('tanggalForm: tanggal Indonesia (WIB)', () => {
  assert.equal(tanggalForm('2026-12-04'), '4 Desember 2026');
  assert.equal(tanggalForm('2026-12-31T20:00:00Z'), '1 Januari 2027');   // 03.00 WIB
  assert.equal(tanggalForm('bukan tanggal'), '');
});

test('LAMPIRAN_DAFTAR: butir yud_* ada di daftar 258/260; SPP = yud_spp, foto cetak = centang admin foto_hardcopy (260)', HANYA_SUMBER, () => {
  const sql = ['instal-lengkap.sql', 'instal-lengkap.sql']
    .map(f => fs.readFileSync(new URL('../../supabase/' + f, import.meta.url), 'utf8')).join('\n');
  const kode = new Set([...sql.matchAll(/\('(yud_[a-z0-9_]+)', '[^']+', (?:true|false), \d+/g)].map(m => m[1]));
  for (const [, ks] of LAMPIRAN_DAFTAR) for (const k of ks.filter(k => k.startsWith('yud_'))) assert.ok(kode.has(k), k);
  assert.deepEqual(LAMPIRAN_DAFTAR.filter(([, ks]) => !ks.length), []);
  assert.deepEqual(LAMPIRAN_DAFTAR[7][1], ['yud_spp']);
  assert.deepEqual(LAMPIRAN_DAFTAR[11][1], ['foto_hardcopy']);
  assert.match(sql, /'foto_hardcopy'/);
});

test('keteranganLampiran: centang bila semua butirnya benar; penghapusan MK tidak diajukan = "tidak ada"', () => {
  const st = { yud_laporan_ta: 'benar', yud_transkrip: 'menunggu', yud_foto_bw: 'benar', yud_foto_warna: 'benar' };
  const k = keteranganLampiran(st, false);
  assert.equal(k.length, LAMPIRAN_DAFTAR.length);
  assert.equal(k[0], 'centang');
  assert.equal(k[1], '');
  assert.equal(k[2], 'tidak ada');
  assert.equal(k[7], '');            // SPP belum benar
  assert.equal(k[8], 'centang');     // foto BW + warna
  assert.equal(k[11], '');           // foto hard copy belum dicentang admin
  const k2 = keteranganLampiran({ yud_spp: 'benar', foto_hardcopy: 'benar' }, false);
  assert.equal(k2[7], 'centang'); assert.equal(k2[11], 'centang');
  assert.equal(keteranganLampiran({ yud_hapus_mk: 'benar' }, true)[2], 'centang');
  assert.equal(keteranganLampiran({}, true)[2], '');
});

test('barisDaftar dan kurangDaftar', () => {
  const f = { nama_ijazah: 'Ani', tempat_lahir: 'Jakarta', tanggal_lahir: '2003-05-01', judul: 'J', pembimbing_1: 'P1', tanggal_sidang: '2026-11-20',
    nilai_sidang: 'A', lama_studi: '8' };
  const b = barisDaftar(f, 'Teknik Contoh');
  assert.deepEqual(b.identitas[3], ['Tempat/Tanggal Lahir', 'Jakarta, 1 Mei 2003']);
  assert.deepEqual(b.identitas[2], ['Program Studi', 'Teknik Contoh']);
  const ta = Object.fromEntries(b.ta);
  assert.equal(ta['Dosen Pembimbing II'], '-');
  assert.equal(ta['Tanggal Sidang Tugas Akhir'], '20 November 2026');
  assert.equal(ta['Nilai Sidang Tugas Akhir'], 'A (dalam indeks huruf)');
  assert.equal(ta['Lama Studi'], '8 semester');
  assert.deepEqual(kurangDaftar(f), ['Judul TA (Inggris)', 'Tempat penelitian', 'Dosen Penguji I', 'Dosen Penguji II', 'Tahun masuk']);
});

test('dariDataUrl: hanya PNG/JPEG base64', () => {
  const g = dariDataUrl('data:image/png;base64,iVBORw==');
  assert.equal(g.png, true);
  assert.deepEqual([...g.bytes.slice(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
  assert.equal(dariDataUrl('data:image/jpeg;base64,/9j/').png, false);
  assert.equal(dariDataUrl('data:image/svg+xml;base64,PHN2Zz4='), null);
  assert.equal(dariDataUrl('javascript:alert(1)'), null);
});

test('QR form menuju verifikasi-yudisium.html yang memanggil yudisium_form_verifikasi', () => {
  const ph = fs.readFileSync(new URL('../../site/persetujuan-yudisium.html', import.meta.url), 'utf8');
  const vh = fs.readFileSync(new URL('../../site/verifikasi-yudisium.html', import.meta.url), 'utf8');
  assert.match(ph, /new URL\('verifikasi-yudisium\.html\?k='/);
  assert.match(vh, /sb\.rpc\('yudisium_form_verifikasi'/);
  assert.doesNotMatch(vh, /ipk_/);   // medan IPK tidak ditampilkan di halaman publik
});
