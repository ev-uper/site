// Karier dan rekrutmen asisten (202, pemilik 2026-11-28).
import test from 'node:test';
import assert from 'node:assert/strict';
import { sisaHari, kiniWIB, saringLowongan, tempatRekrutmen, drafSkAsisten, tugasKarier, rekapAsisten, rekapLowongan } from '../../site/karier.js';

test('sisaHari dan kiniWIB', () => {
  assert.equal(sisaHari('2026-12-05', '2026-11-28'), 7);
  assert.equal(sisaHari('2026-11-27', '2026-11-28'), -1);
  assert.equal(sisaHari(null, '2026-11-28'), null);
  assert.equal(kiniWIB(new Date('2026-11-28T18:30:00Z')), '2026-11-29');
});

test('saringLowongan: jenis dan kata di judul/organisasi/bidang/lokasi', () => {
  const xs = [{ judul: 'Site engineer', organisasi: 'PT A', jenis: 'kerja', lokasi: 'Jakarta' },
    { judul: 'Magang drafter', organisasi: 'CV B', jenis: 'magang', bidang: 'BIM' }];
  assert.equal(saringLowongan(xs, { jenis: 'magang' }).length, 1);
  assert.deepEqual(saringLowongan(xs, { cari: 'bim' }).map(x => x.judul), ['Magang drafter']);
  assert.deepEqual(saringLowongan(xs, { cari: 'jakarta' }).map(x => x.judul), ['Site engineer']);
  assert.equal(saringLowongan(xs).length, 2);
});

test('drafSkAsisten: perihal, daftar nama urut, jenis sk', () => {
  const r = { jenis: 'praktikum', semester: 'Genap', tahun_akademik: '2026/2027' };
  const d = drafSkAsisten(r, [{ nama: 'Zaki', nim: '2' }, { nama: 'Ayu', nim: '1' }], { labNama: 'Laboratorium Mekanika Tanah' });
  assert.equal(d.jenis, 'sk');
  assert.equal(d.perihal, 'Asisten Praktikum Laboratorium Mekanika Tanah Semester Genap Tahun Akademik 2026/2027');
  assert.ok(d.isi.includes('1. Ayu (NIM 1)\n2. Zaki (NIM 2)'));
  const m = drafSkAsisten({ jenis: 'mk', kode_mk: 'TS2101', semester: 'Ganjil', tahun_akademik: '2026/2027' }, [], { mkNama: 'Statika' });
  assert.equal(m.perihal, 'Asisten Mata Kuliah TS2101 Statika Semester Ganjil Tahun Akademik 2026/2027');
  assert.equal(tempatRekrutmen({ jenis: 'praktikum', laboratorium: 'Lab X' }), 'Lab X');
});

test('tugasKarier: usulan >= 3 hari, lamaran lewat tutup, SK hanya untuk penyusun surat', () => {
  const kini = '2026-11-28';
  const lowongan = [{ status: 'usulan', diusulkan: '2026-11-24T10:00:00Z' }, { status: 'usulan', diusulkan: '2026-11-27T10:00:00Z' }];
  const rekrutmen = [{ judul: 'A', status: 'tutup', tutup: '2026-11-20', lamaran: [{ status: 'masuk' }, { status: 'diterima' }] },
    { judul: 'B', status: 'tutup', tutup: '2026-11-20', sk_surat_id: null, lamaran: [{ status: 'diterima' }] },
    { judul: 'C', status: 'tutup', tutup: '2026-11-20', sk_surat_id: 9, lamaran: [{ status: 'diterima' }] },
    { judul: 'D', status: 'buka', tutup: '2026-12-20', lamaran: [{ status: 'masuk' }] }];
  assert.deepEqual(tugasKarier({ lowongan, rekrutmen }, kini).map(t => t.judul), ['1 usulan lowongan belum diputuskan', 'Putuskan lamaran: A']);
  assert.deepEqual(tugasKarier({ rekrutmen, surat: true }, kini).map(t => t.judul), ['Putuskan lamaran: A', 'Buat SK asisten: B']);
  assert.deepEqual(tugasKarier({}, kini), []);
});

test('rekap asisten per tahun akademik dan lowongan per tahun/jenis', () => {
  const r = rekapAsisten([{ tahun_akademik: '2026/2027', kuota: 2, lamaran: [{ status: 'diterima' }, { status: 'ditolak' }] },
    { tahun_akademik: '2026/2027', kuota: 1, lamaran: [] }, { tahun_akademik: '2025/2026', kuota: 3, lamaran: [{ status: 'diterima' }] }]);
  assert.deepEqual(r.map(x => [x.tahun_akademik, x.rekrutmen, x.kuota, x.pelamar, x.diterima]), [['2026/2027', 2, 3, 2, 1], ['2025/2026', 1, 3, 1, 1]]);
  const l = rekapLowongan([{ tayang_pada: '2026-03-01', jenis: 'kerja', sumber: 'alumni', status: 'tutup' }, { tayang_pada: '2026-05-01', jenis: 'kerja', status: 'tayang' },
    { tayang_pada: '2026-05-01', jenis: 'magang', status: 'ditolak' }, { jenis: 'kerja', status: 'usulan' }]);
  assert.deepEqual(l.map(x => [x.tahun, x.jenis, x.n, x.dariAlumni]), [[2026, 'kerja', 2, 1]]);
});
