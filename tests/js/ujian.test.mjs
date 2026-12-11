// Jadwal ujian, pengawas, dan validasi soal (195, pemilik 2026-11-27).
import test from 'node:test';
import assert from 'node:assert/strict';
import { tumpang, hariIso, bentrok, berhalangan, saranPengawas, cocokAsesmen, tugasUjian, csvUjian, HARI_SOAL } from '../../site/ujian.js';

const U = (id, tanggal, mulai, selesai, ruang, pengawas = [], lain = {}) => ({ id, tanggal, mulai, selesai, ruang, pengawas, ...lain });

test('tumpang: tanggal sama dan jam beririsan; bersambung tidak bentrok', () => {
  assert.ok(tumpang(U(1, '2026-12-14', '08:00', '10:00'), U(2, '2026-12-14', '09:30:00', '11:00:00')));
  assert.ok(!tumpang(U(1, '2026-12-14', '08:00', '10:00'), U(2, '2026-12-14', '10:00', '12:00')));
  assert.ok(!tumpang(U(1, '2026-12-14', '08:00', '10:00'), U(2, '2026-12-15', '08:00', '10:00')));
  assert.equal(hariIso('2026-12-14'), 1);   // Senin
  assert.equal(hariIso('2026-12-20'), 7);   // Minggu
});

test('bentrok ruang (tanpa beda huruf) dan pengawas', () => {
  const xs = [U(1, '2026-12-14', '08:00', '10:00', 'R 2.01', ['d1']), U(2, '2026-12-14', '09:00', '11:00', 'r 2.01 ', ['d1', 'd2']),
    U(3, '2026-12-14', '13:00', '15:00', 'R 2.01', ['d2'])];
  const b = bentrok(xs);
  assert.deepEqual(b.map(x => [x.jenis, x.a.id, x.b.id, x.dosen_id]), [['ruang', 1, 2, undefined], ['pengawas', 1, 2, 'd1']]);
});

test('berhalangan: mingguan per slot, tanggal sepanjang hari, rentang dengan hari', () => {
  const slot = new Map([[1, { mulai: '07:30', selesai: '09:20' }], [2, { mulai: '13:00', selesai: '14:50' }]]);
  const u = U(1, '2026-12-14', '08:00', '10:00');   // Senin pagi
  assert.equal(berhalangan('d1', u, { slot, mingguan: [{ dosen_id: 'd1', hari: 1, slot_id: 1 }] }), 'berhalangan mingguan');
  assert.equal(berhalangan('d1', u, { slot, mingguan: [{ dosen_id: 'd1', hari: 1, slot_id: 2 }] }), '');
  assert.equal(berhalangan('d1', u, { slot, tanggalan: [{ dosen_id: 'd1', tanggal: '2026-12-14', slot_id: null }] }), 'berhalangan pada tanggal itu');
  assert.equal(berhalangan('d1', u, { slot, rentang: [{ dosen_id: 'd1', mulai: '2026-12-10', selesai: '2026-12-20', hari: [1], slot_ids: null }] }),
    'berhalangan (rentang tanggal)');
  assert.equal(berhalangan('d1', u, { slot, rentang: [{ dosen_id: 'd1', mulai: '2026-12-10', selesai: '2026-12-20', hari: [2], slot_ids: null }] }), '');
});

test('saran pengawas: tersedia dulu, pengampu kelas, lalu beban paling ringan', () => {
  const dosen = [{ id: 'a', nama: 'Ahmad' }, { id: 'b', nama: 'Budi' }, { id: 'c', nama: 'Citra' }, { id: 'd', nama: 'Dewi' }];
  const u = U(9, '2026-12-14', '08:00', '10:00');
  const semua = [U(1, '2026-12-14', '09:00', '11:00', 'R1', ['b']), U(2, '2026-12-15', '08:00', '10:00', 'R1', ['a', 'a2'])];
  const r = saranPengawas(u, dosen, semua, {}, ['d']);
  assert.deepEqual(r.map(x => x.id), ['d', 'c', 'a', 'b']);
  assert.equal(r.find(x => x.id === 'b').alasan, 'mengawas ujian lain pada jam itu');
  assert.equal(r.find(x => x.id === 'a').beban, 1);
});

test('cocokAsesmen: nama asesmen Portofolio ke UTS/UAS', () => {
  assert.ok(cocokAsesmen('UTS', 'uts') && cocokAsesmen('Ujian Tengah Semester', 'uts') && cocokAsesmen('uas', 'uas'));
  assert.ok(!cocokAsesmen('Kuis 1', 'uts') && !cocokAsesmen('UTS', 'uas') && !cocokAsesmen('Tugas Besar', 'uas'));
});

test('tugasUjian: mengawas, soal MK saya belum layak, antrean validator', () => {
  const kini = new Date('2026-12-01T02:00:00Z');
  const saya = { id: 'd1', nidn: '001' };
  const mk = [{ kurikulum: 'K26', kode: 'S1', nama: 'Statika', pengampu: ['001'] }, { kurikulum: 'K26', kode: 'S2', nama: 'Hidrolika', pengampu: ['002'] }];
  const dasar = { tahun_akademik: '2026/2027', semester: 'Ganjil', kurikulum: 'K26' };
  const ujian = [
    U(1, '2026-12-14', '08:00', '10:00', 'R1', ['d1'], { ...dasar, jenis: 'uas', kode_mk: 'S2', nama_mk: 'Hidrolika', kelas: 'A' }),
    U(2, '2026-12-15', '08:00', '10:00', 'R2', [], { ...dasar, jenis: 'uas', kode_mk: 'S1', nama_mk: 'Statika', kelas: 'A' }),
    U(3, '2026-12-16', '08:00', '10:00', 'R2', [], { ...dasar, jenis: 'uas', kode_mk: 'S1', nama_mk: 'Statika', kelas: 'B' }),
    U(4, '2027-02-01', '08:00', '10:00', 'R2', ['d1'], { ...dasar, jenis: 'uas', kode_mk: 'S2', nama_mk: 'Hidrolika', kelas: 'B' }),
  ];
  const validasi = [{ ...dasar, kode_mk: 'S2', asesmen: 'UAS', status: 'diajukan' }];
  const r = tugasUjian({ saya, ujian, validasi, mk, validator: true }, kini);
  assert.deepEqual(r.map(x => x.judul), ['Mengawas ujian: 1 jadwal', 'Soal UAS Statika: belum diajukan', 'Validasi soal menunggu: 1']);
  assert.equal(r[0].hari, 13);
  assert.equal(r[1].hari, 14);   // ujian terdekat MK itu (kelas A)
  assert.ok(r[1].hari <= HARI_SOAL);
  // Soal sudah layak: tidak diingatkan; bukan validator: tanpa antrean; pengampu tidak memvalidasi MK sendiri.
  const r2 = tugasUjian({ saya, ujian, validasi: [{ ...dasar, kode_mk: 'S1', asesmen: 'Ujian Akhir Semester', status: 'layak' },
    { ...dasar, kode_mk: 'S1', asesmen: 'UTS', status: 'diajukan' }], mk, validator: true }, kini);
  assert.deepEqual(r2.map(x => x.judul), ['Mengawas ujian: 1 jadwal']);
});

test('CSV jadwal ujian berurutan tanggal dan jam, dengan BOM', () => {
  const c = csvUjian([U(2, '2026-12-15', '08:00:00', '10:00:00', 'R2', ['d1'], { jenis: 'uas', kode_mk: 'S1', nama_mk: 'Statika', kelas: 'A' }),
    U(1, '2026-12-14', '13:00', '15:00', '', [], { jenis: 'uas', kode_mk: 'S2', nama_mk: 'Hidrolika', kelas: 'B' })], id => id === 'd1' ? 'Dosen Satu' : id);
  const baris = c.slice(1).split('\r\n');
  assert.ok(c.startsWith('﻿'));
  assert.equal(baris[1], '"UAS";"2026-12-14";"13:00";"15:00";"";"S2";"Hidrolika";"B";""');
  assert.equal(baris[2], '"UAS";"2026-12-15";"08:00";"10:00";"R2";"S1";"Statika";"A";"Dosen Satu"');
});

test('ujianSaya: peran pengawas/pengampu, tanpa duplikat, urut tanggal dan jam', async () => {
  const { ujianSaya } = await import('../../site/ujian.js');
  const k = { kurikulum: 'K26', kode_mk: 'S1', kelas: 'A' };
  const rows = [{ id: 2, jenis: 'uas', tanggal: '2026-12-15', mulai: '08:00:00', selesai: '10:00:00', ruang: 'R1', kelas_id: 9, kelas_kuliah: k, ujian_pengawas: [{ dosen_id: 'd2' }] },
    { id: 1, jenis: 'uts', tanggal: '2026-10-20', mulai: '13:00', selesai: '15:00', ruang: '', kelas_id: 7, kelas_kuliah: { ...k, kelas: 'B' }, ujian_pengawas: [{ dosen_id: 'd1' }, { dosen_id: 'd2' }] },
    { id: 2, jenis: 'uas', tanggal: '2026-12-15', mulai: '08:00', selesai: '10:00', kelas_id: 9, kelas_kuliah: k, ujian_pengawas: [] }];
  const r = ujianSaya(rows, 'd1', [9], [{ kurikulum: 'K26', kode: 'S1', nama: 'Statika' }], id => ({ d1: 'Satu', d2: 'Dua' })[id]);
  assert.deepEqual(r.map(x => [x.id, x.judul, x.mulai]), [[1, 'Mengawas UTS Statika (B)', '13:00'], [2, 'UAS Statika (A)', '08:00']]);
  assert.equal(r[0].ket, 'Anda pengawas\nPengawas: Satu, Dua');
  assert.equal(r[1].ket, 'Kelas yang Anda ajar\nPengawas: Dua');
});

test('rekapUjian: per semester MK, kelas terjadwal, soal layak per jenis, revisi, beban mengawas', async () => {
  const { rekapUjian } = await import('../../site/ujian.js');
  const kelas = [{ id: 1, tahun_akademik: '2026/2027', semester: 'Ganjil', kurikulum: 'K26', kode_mk: 'S1' },
    { id: 2, tahun_akademik: '2026/2027', semester: 'Ganjil', kurikulum: 'K26', kode_mk: 'S1' },
    { id: 3, tahun_akademik: '2026/2027', semester: 'Ganjil', kurikulum: 'K26', kode_mk: 'S2' }];
  const ujian = [{ kelas_id: 1, jenis: 'uts', pengawas: ['a', 'b'] }, { kelas_id: 2, jenis: 'uts', pengawas: ['a'] }, { kelas_id: 1, jenis: 'uas', pengawas: [] }];
  const validasi = [{ tahun_akademik: '2026/2027', semester: 'Ganjil', asesmen: 'UTS', status: 'layak', riwayat: [{ status: 'diajukan' }, { status: 'revisi' }, { status: 'layak' }] },
    { tahun_akademik: '2026/2027', semester: 'Ganjil', asesmen: 'Ujian Akhir Semester', status: 'diajukan', riwayat: [] }];
  const [r] = rekapUjian({ kelas, ujian, validasi });
  assert.deepEqual([r.mk, r.kelas, r.terjadwal, r.layak, r.menunggu, r.pernahRevisi, r.tugasAwas, r.pengawas, r.bebanAwas.get('a')],
    [2, 3, { uts: 2, uas: 1 }, { uts: 1, uas: 0 }, 1, 1, 3, 2, 2]);
});
