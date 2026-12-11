// 254: tanda tangan dokumen (site/tanda-tangan.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { tugasTtd, tanggalHapus, periksaAjuan, periksaSpesimen, SIMPAN_HARI_AWAL, PDF_MAKS, GAMBAR_MAKS,
  urlVerifikasiTtd, kodePendek, tanggalTtd, barisQR, teksKaki, isiQrTtd, kodeDariQr, ECC_QR_TTD } from '../../site/tanda-tangan.js';

const SQL = new URL('../../supabase/instal-lengkap.sql', import.meta.url);
// Repo prodi (templat) tidak punya patch bernomor; penanda repo sumber sama dengan tests/js/pengajuan-mhs.test.mjs.
const HANYA_SUMBER = { skip: !existsSync(new URL('../../tools/make_package.py', import.meta.url)) && 'hanya di repo sumber (patch bernomor)' };

test('254/255: tugasTtd — Kaprodi: menunggu; admin pengaju saja: belum diunduh dan dikembalikan 7 hari terakhir', () => {
  const kini = new Date('2026-12-10T05:00:00Z');
  const xs = [{ judul: 'A', status: 'menunggu', diajukan_oleh: 'adm' },
    { judul: 'B', status: 'ditandatangani', url: 'u', diunduh: null, diajukan_oleh: 'adm' },
    { judul: 'C', status: 'ditandatangani', url: 'u', diunduh: '2026-12-09T00:00:00Z', diajukan_oleh: 'adm' },
    { judul: 'D', status: 'ditandatangani', url: null, diunduh: null, diajukan_oleh: 'adm' },                  // sudah dihapus
    { judul: 'E', status: 'dikembalikan', diputuskan: '2026-12-08T00:00:00Z', catatan_penanda: 'Lampiran kurang', diajukan_oleh: 'adm' },
    { judul: 'F', status: 'dikembalikan', diputuskan: '2026-11-01T00:00:00Z', diajukan_oleh: 'adm' },
    { judul: 'G', status: 'ditandatangani', url: 'u', diunduh: null, diajukan_oleh: 'admin-lain' }];   // 255: bukan pengaju
  assert.deepEqual(tugasTtd(xs, { penanda: true }, kini).map(x => x.judul), ['Tanda tangani dokumen: A']);
  const a = tugasTtd(xs, { pengaju: 'adm' }, kini);
  assert.deepEqual(a.map(x => x.judul), ['Unduh dokumen bertanda tangan: B', 'Dokumen dikembalikan: E']);
  assert.equal(a[1].rinci, 'Catatan: Lampiran kurang');
  assert.deepEqual(tugasTtd(xs, {}, kini), []);
});

test('254: tanggalHapus = diputuskan + lama simpan (WIB); menunggu atau sudah dihapus = null', () => {
  assert.equal(tanggalHapus({ status: 'ditandatangani', url: 'u', diputuskan: '2026-12-03T18:00:00Z' }, 30), '2027-01-03');   // 4 Des WIB + 30
  assert.equal(tanggalHapus({ status: 'menunggu', url: 'u', diputuskan: null }), null);
  assert.equal(tanggalHapus({ status: 'dikembalikan', url: null, diputuskan: '2026-12-03T00:00:00Z' }), null);
});

test('254: periksaAjuan dan periksaSpesimen', () => {
  const pdf = { name: 'a.pdf', type: 'application/pdf', size: 1000 };
  assert.equal(periksaAjuan({ judul: 'ab', berkas: pdf }), 'Tulis judul dokumen (paling sedikit 3 huruf).');
  assert.equal(periksaAjuan({ judul: 'Surat', berkas: null }), 'Pilih berkas PDF.');
  assert.equal(periksaAjuan({ judul: 'Surat', berkas: { name: 'a.docx', type: '', size: 1 } }), 'Berkas harus PDF.');
  assert.equal(periksaAjuan({ judul: 'Surat', berkas: { ...pdf, size: PDF_MAKS + 1 } }), 'PDF paling besar 25 MB.');
  assert.equal(periksaAjuan({ judul: 'Surat', berkas: pdf }), '');
  assert.equal(periksaSpesimen({ name: 'ttd.gif', type: 'image/gif', size: 1 }), 'Spesimen harus gambar PNG atau JPG.');
  assert.equal(periksaSpesimen({ name: 'ttd.png', type: 'image/png', size: GAMBAR_MAKS + 1 }), 'Gambar spesimen paling besar 2 MB.');
  assert.equal(periksaSpesimen({ name: 'ttd.jpg', type: 'image/jpeg', size: 10 }), '');
});

test('254: angka sama dengan SQL dan Apps Script (lama simpan awal, batas ukuran, rute)', HANYA_SUMBER, () => {
  const sql = readFileSync(SQL, 'utf8'), gs = readFileSync(new URL('../../apps-script/Code.gs', import.meta.url), 'utf8');
  assert.ok(sql.includes(`('ttd_dokumen_simpan_hari', ${SIMPAN_HARI_AWAL},`));
  assert.match(gs, /var TTD_PDF_MAKS = 25 \* 1024 \* 1024, TTD_GAMBAR_MAKS = 2 \* 1024 \* 1024;/);
  assert.equal(PDF_MAKS, 25 * 1024 * 1024); assert.equal(GAMBAR_MAKS, 2 * 1024 * 1024);
  const halaman = readFileSync(new URL('../../site/tanda-tangan-dokumen.html', import.meta.url), 'utf8');
  for (const k of new Set([...halaman.matchAll(/kind: '(ttd_[a-z_]+)'/g)].map(m => m[1]))) assert.match(gs, new RegExp(`req\.kind === '${k}'`), k);
});

test('262: dokumen mendesak diberi awalan MENDESAK di Tugas saya', () => {
  const kini = new Date('2026-12-04T03:00:00Z');
  const xs = [{ id: 1, judul: 'A', status: 'menunggu', mendesak: true }, { id: 2, judul: 'B', status: 'menunggu' }];
  assert.deepEqual(tugasTtd(xs, { penanda: true }, kini).map(x => x.judul), ['MENDESAK: Tanda tangani dokumen: A', 'Tanda tangani dokumen: B']);
});

test('272: tanda tangan QR — alamat verifikasi, kode pendek, tanggal WIB, teks di bawah QR, catatan kaki pengganti paraf', () => {
  const k = '3f2a9c1b-0d4e-4f00-8a11-222233334444';
  assert.equal(urlVerifikasiTtd(k, 'https://x.github.io/cv-site/insentif.html?form=3#a'), `https://x.github.io/cv-site/verifikasi-ttd.html?k=${k}`);
  assert.equal(kodePendek(k), '3F2A9C1B');
  assert.equal(tanggalTtd('2026-12-08T18:30:00Z'), '9 Desember 2026');   // 01.30 WIB sudah tanggal 9
  assert.equal(tanggalTtd('bukan tanggal'), '');
  assert.deepEqual(barisQR('Dr. Adi', '2026-12-08T03:00:00Z'), ['Ditandatangani secara elektronik', 'Dr. Adi', '8 Desember 2026']);
  assert.equal(teksKaki(k, 2, 7), 'Kode verifikasi 3F2A9C1B · hal. 2/7');
  assert.equal(teksKaki(k, 1, 3, 'Lampiran insentif publikasi'), 'Lampiran insentif publikasi · Kode verifikasi 3F2A9C1B · hal. 1/3');
  assert.equal(teksKaki(null, 1, 1), 'Belum ditandatangani · hal. 1/1');
});

test('272: Tugas saya Kaprodi meminta tanda tangan QR', () => {
  assert.equal(tugasTtd([{ status: 'menunggu', judul: 'Surat' }], { penanda: true })[0].rinci, 'Bubuhkan tanda tangan QR Anda.');
});

test('272: halaman tanda tangan memakai QR, tanpa spesimen; SQL mensahkan kode saat ditandatangani', HANYA_SUMBER, () => {
  const h = readFileSync(new URL('../../site/tanda-tangan-dokumen.html', import.meta.url), 'utf8');
  assert.ok(h.includes("sb.rpc('ttd_dokumen_kode'") && h.includes('spesimen: { ttd, paraf }') && h.includes('bubuhkanKaki('));
  assert.ok(!h.includes('ttd_spesimen_buka') && !h.includes('data-spes'));
  const sql = readFileSync(new URL('../../supabase/instal-lengkap.sql', import.meta.url), 'utf8');
  assert.match(sql, /grant execute on function public\.ttd_qr_cek\(text\) to anon, authenticated;/);
  assert.match(sql, /update ttd_qr set ditandatangani = now\(\)/);
});

test('QR 15 mm (pemilik 2026-12-08): isi QR = alamat pendek v.html + kode kapital tanpa tanda hubung; v.html mengembalikannya ke uuid', () => {
  const kode = 'cb8f8e7c-0b1f-4cfe-9297-ab76c46a5d1b';
  assert.deepEqual(isiQrTtd(kode, 'https://contoh.github.io/situs/insentif.html'),
    [['https://contoh.github.io/situs/v.html?k=', 'Byte'], ['CB8F8E7C0B1F4CFE9297AB76C46A5D1B', 'Alphanumeric']]);
  assert.equal(ECC_QR_TTD, 'L');
  assert.equal(kodeDariQr('CB8F8E7C0B1F4CFE9297AB76C46A5D1B'), kode);
  assert.equal(kodeDariQr(kode.toUpperCase()), kode);
  for (const x of ['', null, 'CB8F8E7C', 'ZZ8F8E7C0B1F4CFE9297AB76C46A5D1B', kode + '0']) assert.equal(kodeDariQr(x), null, String(x));
  const v = readFileSync(new URL('../../site/v.html', import.meta.url), 'utf8');
  assert.match(v, /location\.replace\('verifikasi-ttd\.html\?k=' \+ kode\)/);
  assert.match(v, /noindex/);
  for (const f of ['insentif.html', 'tanda-tangan-dokumen.html']) {
    const h = readFileSync(new URL('../../site/' + f, import.meta.url), 'utf8');
    assert.ok(h.includes('matriksQR(isiQrTtd(') && h.includes('ECC_QR_TTD)'), f);
  }
  const td = readFileSync(new URL('../../site/tanda-tangan-dokumen.html', import.meta.url), 'utf8');
  // Pemilik 2026-12-08: tanda tangan QR 20 mm, paraf QR 15 mm diklik (bukan di pojok setiap halaman); jumlah paraf dikirim.
  assert.ok(td.includes('ukur(QR_TTD_MM, ttd') && td.includes('ukur(QR_PARAF_MM, paraf') && td.includes('paraf: n.paraf }'));
  assert.ok(td.includes('teksKaki(q.kode, i, n)),') && !td.includes('teksKaki(q.kode, i, n), mq)'));
  const sp = readFileSync(new URL('../../site/stempel-pdf.js', import.meta.url), 'utf8');
  assert.match(sp, /export const QR_TTD_MM = 20, QR_PARAF_MM = 15;/);
  const ip = readFileSync(new URL('../../site/insentif-pdf.js', import.meta.url), 'utf8');
  assert.ok(ip.includes('const s = QR_TTD_PT;') && !/teksKaki\([^)]*\)[^;]*matriks/.test(ip));
});
