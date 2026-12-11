// Seminar KP (227, pemilik 2026-12-01): nilai 70/30, langkah, tugas Ruang kerja.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ASPEK_INSTANSI, ASPEK_PRODI, nilaiLengkap, nilaiAkhir, bacaNilai, kurangSeminar, tugasSeminarKP } from '../../site/seminar-kp.js';

const PR = { b2: 80, c1: 85, c2: 90, d1: 75, d5: 80, f1: 70 }, IN = { b2: 90, c2: 85, c3: 80, d1: 85, d5: 90, f2: 80 };
const P = { id: 5, jenis: 'kp', tahap: 'selesai', status: 'admin', pembimbing_id: 'd1', nama: 'Mhs A', data: {} };

test('nilai: lengkap enam aspek 1-100; akhir 70/30 sama dengan SQL (83,5)', () => {
  assert.ok(nilaiLengkap(PR, ASPEK_PRODI) && nilaiLengkap(IN, ASPEK_INSTANSI));
  assert.ok(!nilaiLengkap({ ...PR, f1: 101 }, ASPEK_PRODI) && !nilaiLengkap({ b2: 80 }, ASPEK_PRODI) && !nilaiLengkap(IN, ASPEK_PRODI));
  assert.equal(nilaiAkhir({ nilai_prodi: PR, nilai_instansi: IN }), 83.5);
  assert.equal(nilaiAkhir({ nilai_prodi: PR, nilai_instansi: IN }, 60), 83);
  assert.equal(nilaiAkhir({ nilai_prodi: PR }), null);
});

test('bacaNilai: kosong = tidak diubah, koma desimal, galat bila sebagian', () => {
  assert.deepEqual(bacaNilai({}, ASPEK_PRODI, 'Prodi'), { nilai: null });
  assert.deepEqual(bacaNilai({ b2: '80,5', c1: '85', c2: '90', d1: '75', d5: '80', f1: '70' }, ASPEK_PRODI, 'Prodi').nilai.b2, 80.5);
  assert.match(bacaNilai({ b2: '80' }, ASPEK_PRODI, 'Prodi').galat, /^Prodi: isi keenam aspek/);
  assert.ok(bacaNilai({ ...PR, f1: '0' }, ASPEK_PRODI, 'Prodi').galat);
});

test('kurangSeminar: urutan jadwal -> hasil -> nilai -> final; dikecualikan dan susulan kosong', () => {
  const H = '2026-09-15';
  assert.deepEqual(kurangSeminar(P, undefined, H).map(x => x.kode), ['jadwal']);
  assert.deepEqual(kurangSeminar(P, { tanggal: '2026-09-20' }, H).map(x => x.kode), ['tunggu']);
  assert.deepEqual(kurangSeminar(P, { tanggal: '2026-09-10' }, H).map(x => x.kode), ['hasil']);
  const s = { tanggal: '2026-09-10', terlaksana: true, nilai_prodi: PR, final_status: 'menunggu' };
  assert.deepEqual(kurangSeminar(P, s, H).map(x => x.kode), ['nilai_instansi', 'final']);
  assert.deepEqual(kurangSeminar(P, { ...s, nilai_instansi: IN, final_status: 'revisi' }, H).map(x => [x.kode, x.pembimbing]), [['final_mhs', false]]);
  assert.deepEqual(kurangSeminar(P, { ...s, nilai_instansi: IN, final_status: 'disetujui' }, H), []);
  assert.deepEqual(kurangSeminar(P, { dikecualikan: true }, H), []);
  assert.deepEqual(kurangSeminar({ ...P, data: { susulan: 'selesai' } }, undefined, H), []);
  assert.deepEqual(kurangSeminar({ ...P, status: 'pembimbing' }, undefined, H), []);
});

test('tugasSeminarKP: hanya pembimbingnya, hanya langkah pembimbing; null tanpa patch', () => {
  const H = '2026-09-15';
  assert.equal(tugasSeminarKP([P], null, 'd1', H), null);
  assert.match(tugasSeminarKP([P], [], 'd1', H).judul, /1 mahasiswa/);
  assert.equal(tugasSeminarKP([P], [], 'd2', H), null);
  assert.equal(tugasSeminarKP([P], [{ pengajuan_id: 5, tanggal: '2026-09-20' }], 'd1', H), null);
  assert.match(tugasSeminarKP([P], [{ pengajuan_id: 5, tanggal: '2026-09-10' }], 'd1', H).rinci, /Mhs A \(isi berita acara/);
});
