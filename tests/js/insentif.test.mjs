// Klaim insentif publikasi (pemilik 2026-11-24; site/insentif.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { tahunWIB, berkasKurang, bolehKlaim, langkahPengklaim, tugasInsentif, barisExcel, wajibInsentif, korespPengklaim } from '../../site/insentif.js';

const KINI = new Date('2026-11-24T03:00:00Z');
const PUB = { kategori: 'publikasi', tahun: 2026, status: 'terverifikasi' };

test('tahun WIB: 31 Desember 18.00 UTC sudah 1 Januari di WIB', () => {
  assert.equal(tahunWIB(new Date('2026-12-31T16:59:00Z')), 2026);
  assert.equal(tahunWIB(new Date('2026-12-31T17:00:00Z')), 2027);
});

test('berkas wajib (266): artikel; bukti korespondensi hanya bila pengklaim penulis korespondensi', () => {
  assert.deepEqual(berkasKurang([]), ['naskah']);
  assert.deepEqual(berkasKurang([], true), ['naskah', 'korespondensi']);
  assert.deepEqual(berkasKurang([{ jenis: 'naskah' }, { jenis: 'loa' }], true), ['korespondensi']);
  assert.deepEqual(berkasKurang([{ jenis: 'naskah' }]), []);   // co-author: indeksasi, LoA, pernyataan tidak wajib
  assert.deepEqual([wajibInsentif(false), wajibInsentif(true)], [['naskah'], ['naskah', 'korespondensi']]);
  const k = { karya_penulis: [{ dosen_id: 'a', korespondensi: true }, { dosen_id: 'b', korespondensi: false }] };
  assert.deepEqual([korespPengklaim(k, 'a'), korespPengklaim(k, 'b'), korespPengklaim(k, null), korespPengklaim(null, 'a')], [true, false, false, false]);
});

test('boleh klaim: publikasi tahun berjalan, penulis, satu klaim per publikasi, klaim ulang setelah dikembalikan', () => {
  assert.equal(bolehKlaim(PUB, { sayaPenulis: true, kini: KINI }).boleh, true);
  assert.match(bolehKlaim({ ...PUB, tahun: 2025 }, { sayaPenulis: true, kini: KINI }).alasan, /tahun 2026/);
  assert.match(bolehKlaim(PUB, { sayaPenulis: false, kini: KINI }).alasan, /Hanya penulis/);
  assert.match(bolehKlaim({ ...PUB, kategori: 'penelitian' }, { sayaPenulis: true, kini: KINI }).alasan, /hanya untuk publikasi/);
  assert.match(bolehKlaim(PUB, { sayaPenulis: true, sayaId: 'a', klaim: { pengklaim_id: 'b', status: 'diklaim' }, kini: KINI }).alasan, /penulis lain/);
  assert.equal(bolehKlaim(PUB, { sayaPenulis: true, sayaId: 'a', klaim: { pengklaim_id: 'a', status: 'diklaim' }, kini: KINI }).boleh, false);
  assert.equal(bolehKlaim(PUB, { sayaPenulis: true, sayaId: 'a', klaim: { pengklaim_id: 'a', status: 'dikembalikan' }, kini: KINI }).boleh, true);
});

test('langkah pengklaim', () => {
  assert.equal(langkahPengklaim({ status: 'diklaim', pengklaim_id: 'b' }, PUB, []), 'Unggah Artikel (PDF) di bukti karya.');
  const KOR = { ...PUB, karya_penulis: [{ dosen_id: 'a', korespondensi: true }] };
  assert.equal(langkahPengklaim({ status: 'diklaim', pengklaim_id: 'a' }, KOR, [{ jenis: 'naskah' }]), 'Unggah Bukti korespondensi di bukti karya.');
  assert.equal(langkahPengklaim({ status: 'diklaim', pengklaim_id: 'b' }, KOR, [{ jenis: 'naskah' }]), 'Lengkap; menunggu pemeriksaan prodi.');
  assert.equal(langkahPengklaim({ status: 'diklaim' }, { status: 'diajukan' }, BERKAS()), 'Menunggu verifikasi publikasi.');
  assert.equal(langkahPengklaim({ status: 'diklaim' }, PUB, BERKAS()), 'Lengkap; menunggu pemeriksaan prodi.');
  assert.match(langkahPengklaim({ status: 'dikembalikan', catatan: 'Lampirkan LoA.' }, PUB, []), /Lampirkan LoA\..*Klaim ulang/);
});
const BERKAS = () => ['naskah', 'indeksasi', 'loa', 'pernyataan'].map(jenis => ({ jenis, url: `https://drive.google.com/file/d/${jenis}/view` }));

test('Tugas saya: dikembalikan, berkas kurang untuk pengklaim; menunggu pemeriksaan untuk pengelola', () => {
  const klaim = [{ karya_id: 'k1', pengklaim_id: 'a', status: 'dikembalikan', catatan: 'Lampirkan LoA.' },
    { karya_id: 'k2', pengklaim_id: 'a', status: 'diklaim' }, { karya_id: 'k3', pengklaim_id: 'b', status: 'diklaim' }];
  const karya = new Map([['k1', { judul: 'P1' }], ['k2', { judul: 'P2', karya_penulis: [{ dosen_id: 'a', korespondensi: true }] }], ['k3', { judul: 'P3' }]]);
  const bukti = new Map([['k2', [{ jenis: 'naskah' }]], ['k3', BERKAS()]]);
  const t = tugasInsentif({ saya: { id: 'a' }, klaim, karya, bukti });
  assert.deepEqual(t.map(x => x.judul), ['Insentif publikasi: 1 klaim dikembalikan prodi', 'Insentif publikasi: berkas 1 klaim belum lengkap']);
  assert.match(t[1].rinci, /P2 \(kurang: Bukti korespondensi\)/);
  const p = tugasInsentif({ saya: { id: 'z' }, klaim, karya, bukti, pengelola: true });
  assert.deepEqual(p.map(x => x.judul), ['Insentif publikasi: 2 klaim menunggu pemeriksaan']);
});

test('baris Excel pengajuan: kolom tetap, DOI baku, tautan berkas per jenis', () => {
  const rows = barisExcel([{ karya_id: 'k1', pengklaim_id: 'a', status: 'diajukan' }],
    new Map([['k1', { judul: 'Banjir', penulis: ['Ani', 'Budi'], nama_terbitan: 'J. Air', volume: '3', nomor: '1', halaman: '1-9', tahun: 2026,
      indeksasi: 'scopus_q2', doi: 'https://doi.org/10.1/AB' }]]),
    new Map([['k1', BERKAS()]]), new Map([['a', { nama: 'Ani', nidn: '001' }]]));
  assert.equal(rows[0].length, rows[1].length);
  assert.deepEqual(rows[1].slice(0, 10), [1, 'Ani', '001', 'Banjir', 'Ani, Budi', 'J. Air', 'Vol. 3 No. 1 hlm. 1-9', 2026, 'scopus_q2', 'https://doi.org/10.1/AB']);
  assert.deepEqual(rows[0].slice(10, 15), ['Artikel (PDF)', 'Bukti korespondensi', 'Bukti indeksasi', 'LoA / bukti terbit', 'Surat pernyataan']);
  assert.equal(rows[1][11], '');   // bukti korespondensi tidak diunggah
  assert.equal(rows[1][13], 'https://drive.google.com/file/d/loa/view');
  assert.equal(rows[1].at(-1), 'Diajukan ke fakultas');
});

test('272: Tugas saya mengingatkan pengklaim menandatangani ulang bila tanda tangan QR dicabut (hanya bila data tanda tangan ada)', () => {
  const f = { jenis: 'jurnal_nas', sinta: '2', issn: '1', institusi_penerbit: 'X', hibah: false };
  const klaim = [{ id: 1, karya_id: 'a', pengklaim_id: 'd1', status: 'diklaim', formulir: f },
    { id: 2, karya_id: 'b', pengklaim_id: 'd1', status: 'siap', formulir: f },
    { id: 3, karya_id: 'c', pengklaim_id: 'd1', status: 'cair', formulir: f }];
  const karya = new Map([['a', { judul: 'A' }], ['b', { judul: 'B' }], ['c', { judul: 'C' }]]);
  const bukti = new Map(['a', 'b', 'c'].map(k => [k, [{ jenis: 'naskah' }]]));
  const d = { saya: { id: 'd1' }, klaim, karya, bukti };
  const ttd = x => tugasInsentif({ ...d, ttd: x }).filter(t => /tandatangani/.test(t.judul));
  assert.deepEqual(ttd(undefined), []);                                   // patch 272 belum dijalankan
  const [t] = ttd(new Set([2]));                                          // klaim 1 dicabut; 3 sudah cair
  assert.equal(t.judul, 'Insentif publikasi: tandatangani ulang formulir 1 klaim');
  assert.match(t.rinci, /^A\. Tanda tangan QR dicabut/);
  assert.deepEqual(ttd(new Set([1, 2])), []);
});
