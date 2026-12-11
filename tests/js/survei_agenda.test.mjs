// Siapkan survei dari Agenda tugas (owner 2026-11-27): site/survei-agenda.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tebakSurveiAgenda, drafDariAgenda, tsTanggal } from '../../site/survei-agenda.js';

test('tebakSurveiAgenda: judul isi awal agenda 2026/2027', () => {
  const k = j => tebakSurveiAgenda(j).map(x => `${x.kelompok}/${x.jenis}`);
  assert.deepEqual(k('Survei dosen (rapat prodi akhir semester Ganjil)'), ['dosen/kepuasan']);
  assert.deepEqual(k('Survei tenaga kependidikan'), ['tendik/kepuasan']);
  assert.deepEqual(k('Survei mitra dan industri (mitra aktif)'), ['mitra/kepuasan']);
  assert.deepEqual(k('Survei mahasiswa (perwalian akhir semester Genap)'), ['mahasiswa/kepuasan']);
  assert.deepEqual(k('Survei kurikulum alumni dan pengguna (setelah tracer CDC)'), ['alumni/kurikulum', 'pengguna/kurikulum']);
  assert.deepEqual(k('Survei alumni 3-5 tahun (capaian tujuan pendidikan/PEO)'), ['alumni/kurikulum']);
  assert.deepEqual(k('Analisis hasil survei dan kesenjangan CPL; terima laporan tracer CDC'), []);
  assert.deepEqual(k('Publikasikan hasil survei dan tindak lanjutnya'), []);
});

test('drafDariAgenda: TS, tanggal, judul, sudah ada, agenda lewat tenggat dilewati', () => {
  const agenda = [{ id: 1, judul: 'Survei dosen (rapat prodi)', mulai: '2026-12-01', tenggat: '2026-12-19', status: 'terbuka' },
    { id: 2, judul: 'Survei mitra dan industri', mulai: '2026-12-01', tenggat: null, status: 'terbuka' },
    { id: 3, judul: 'Survei mahasiswa', mulai: '2026-05-15', tenggat: '2026-06-15', status: 'terbuka' },       // lewat
    { id: 4, judul: 'Survei tendik', mulai: '2026-12-01', tenggat: '2026-12-19', status: 'selesai' }];
  const xs = drafDariAgenda(agenda, [{ id: 9, kelompok: 'dosen', mulai: '2026-12-01' }],
    { hariIni: '2026-11-27', labelKelompok: k => ({ dosen: 'Dosen', mitra: 'Mitra kerja sama' })[k] });
  assert.deepEqual(xs.map(x => [x.kelompok, x.judul, x.tahun_ts, x.mulai, x.selesai, x.ada_id]), [
    ['dosen', 'Survei kepuasan dosen 2026/2027', 2027, '2026-12-01', '2026-12-19', 9],
    ['mitra', 'Survei kepuasan mitra kerja sama 2026/2027', 2027, '2026-12-01', '2026-12-31', null]]);
  assert.equal(tsTanggal('2027-07-01'), 2027);
});
