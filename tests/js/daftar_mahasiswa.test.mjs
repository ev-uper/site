// Daftar mahasiswa (pemilik 2026-11-26): site/daftar-mahasiswa.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { susunDaftar, saringDaftar, ringkasDaftar, lembarDaftar, teksPeriode } from '../../site/daftar-mahasiswa.js';

const mahasiswa = [
  { nim: '104123001', nama: 'Aktif Satu', email: 'a@x.id', angkatan: 2023 },
  { nim: '104121002', nama: 'Cuti Dua', angkatan: 2021 },
  { nim: '104119003', nama: 'Lulus Tiga', angkatan: 2019, lulus_periode: '2023-08' },
];
const semester = [
  { nim: '104123001', ts: 2026, semester: 'Genap', sks_total: 60, ipk: 3.1, wali_id: 'd1' },
  { nim: '104123001', ts: 2027, semester: 'Ganjil', sks_total: 80, ipk: 3.25, wali_id: 'd2' },   // terbaru
  { nim: '104121002', ts: 2026, semester: 'Genap', sks_total: 100, ipk: 2.5, wali_id: 'd1' },
  { nim: '104119003', ts: 2023, semester: 'Genap', sks_total: 144, ipk: 3.4, wali_id: 'd1' },
];
const dosen = [{ id: 'd1', nidn: '001', nama: 'Dosen Satu' }, { id: 'd2', nidn: '002', nama: 'Dosen Dua' }];
const jadwal = [
  { nim: '104119003', tahap: 'seminar_proposal', tanggal: '2022-09-01', status: 'selesai', pembimbing: ['001'] },
  { nim: '104119003', tahap: 'sidang_akhir', tanggal: '2023-07-20', status: 'selesai', hasil: 'lulus', pembimbing: ['001'],
    pembimbing_luar: 'Pak Luar (luar kampus)' },
  { nim: '104119003', tahap: 'sidang_akhir', tanggal: '2023-08-30', status: 'batal', pembimbing: ['002'] },
];

test('susunDaftar: status, semester terakhir, wali, TA terakhir yang tidak batal', () => {
  const xs = susunDaftar({ mahasiswa, semester, dosen, jadwal });
  assert.deepEqual(xs.map(x => [x.nim, x.status]), [['104123001', 'aktif'], ['104121002', 'tidak_aktif'], ['104119003', 'lulus']]);
  const a = xs[0];
  assert.equal(a.ipk, 3.25); assert.equal(a.sks, 80); assert.equal(a.wali, 'Dosen Dua'); assert.equal(a.semester_terakhir, '2026/2027 Ganjil');
  const l = xs[2];
  assert.deepEqual(l.ta, { tahap: 'Sidang akhir', tanggal: '2023-07-20', status: 'selesai', hasil: 'lulus',
    pembimbing: ['Dosen Satu', 'Pak Luar (luar kampus)'] });
  assert.equal(xs[1].ta, null);
});

test('saringDaftar, ringkasDaftar, lembarDaftar, teksPeriode', () => {
  const xs = susunDaftar({ mahasiswa, semester, dosen, jadwal });
  assert.deepEqual(saringDaftar(xs, { q: 'lulus' }).map(x => x.nim), ['104119003']);
  assert.deepEqual(saringDaftar(xs, { q: '1041230' }).map(x => x.nim), ['104123001']);
  assert.deepEqual(saringDaftar(xs, { status: 'lulus', tahunLulus: '2023' }).map(x => x.nim), ['104119003']);
  assert.equal(saringDaftar(xs, { angkatan: 2021 }).length, 1);
  assert.deepEqual(ringkasDaftar(xs), { semua: 3, aktif: 1, lulus: 1, tidak_aktif: 1 });
  const L = lembarDaftar(xs);
  assert.equal(L.length, 4);
  assert.deepEqual(L[3].slice(1, 7), ['104119003', 'Lulus Tiga', '', 2019, 'Lulus', 'Agustus 2023']);
  assert.equal(teksPeriode('2025-02'), 'Februari 2025');
});
