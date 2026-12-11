// Forum pemangku kepentingan (200, pemilik 2026-11-27).
import test from 'node:test';
import assert from 'node:assert/strict';
import { rekapMasukan, perKategori, tugasPemangku, csvMasukan, kategoriSumber } from '../../site/pemangku.js';

const P = [{ id: 1, kategori: 'industri' }, { id: 2, kategori: 'alumni' }];
const M = [
  { id: 1, tanggal: '2026-03-01', pemangku_id: 1, topik: 'kurikulum', isi: 'BIM', status: 'diadopsi', tindak_lanjut: 'RPS' },
  { id: 2, tanggal: '2026-05-01', pemangku_id: 2, topik: 'kurikulum', isi: 'Magang', status: 'tidak_diadopsi', alasan: 'Sudah ada' },
  { id: 3, tanggal: '2026-11-01', sumber_nama: 'Asosiasi X', sumber_kategori: 'asosiasi_profesi', topik: 'cpl', isi: 'Etika', status: 'baru', pj_dosen_id: 'd1', tenggat: '2026-12-05' },
  { id: 4, tanggal: '2025-10-01', pemangku_id: 1, topik: 'vmts', isi: 'Energi', status: 'dikaji' },
];

test('rekap per tahun x topik dengan persen tertindaklanjuti', () => {
  assert.deepEqual(rekapMasukan(M).map(r => [r.tahun, r.topik, r.masuk, r.diadopsi, r.tidak, r.baru, r.dikaji, r.persen]),
    [[2025, 'vmts', 1, 0, 0, 0, 1, 0], [2026, 'kurikulum', 2, 1, 1, 0, 0, 100], [2026, 'cpl', 1, 0, 0, 1, 0, 0]]);
});

test('kategori sumber dari pemangku tertaut atau isian bebas', () => {
  assert.equal(kategoriSumber(M[0], P), 'industri');
  assert.equal(kategoriSumber(M[2], P), 'asosiasi_profesi');
  assert.deepEqual(perKategori(M, P, 2026), { industri: 1, alumni: 1, asosiasi_profesi: 1 });
});

test('tugas: PJ 14 hari sebelum tenggat; pengelola masukan baru > 14 hari', () => {
  const kini = new Date('2026-11-27T03:00:00Z');
  const t = tugasPemangku(M, 'd1', true, kini);
  assert.deepEqual(t.map(x => [x.judul, x.hari]), [['Tindak lanjut masukan pemangku: 1', 8], ['Masukan pemangku belum dikaji: 1', -12]]);
  assert.deepEqual(tugasPemangku(M, 'd2', false, kini), []);
  assert.deepEqual(tugasPemangku(M, 'd1', false, new Date('2026-11-10T03:00:00Z')), []);
});

test('CSV urut tanggal', () => {
  const b = csvMasukan(M.slice(0, 2), x => (x.pemangku_id === 1 ? 'PT A' : 'Alumni B')).slice(1).split('\r\n');
  assert.equal(b[1], '"2026-03-01";"PT A";"";"Kurikulum";"BIM";"Diadopsi";"RPS";"";"";"";""');
  assert.equal(b[2], '"2026-05-01";"Alumni B";"";"Kurikulum";"Magang";"Tidak diadopsi";"";"Sudah ada";"";"";""');
});
