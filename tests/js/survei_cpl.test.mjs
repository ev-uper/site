// Penilaian CPL di survei pemangku (pemilik 2026-11-27): site/survei-kepuasan.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pertanyaanCPL, pasangCPL, kesenjanganCPL, htmlKesenjangan, templatSurvei, cekPertanyaan, MAKS_PERTANYAAN }
  from '../../site/survei-kepuasan.js';

const CPL = [{ kode: 'A', rumusan: 'Takwa', rumusan_en: 'Faith' }, { kode: 'B', rumusan: 'Etis', rumusan_en: 'Ethical' }];

test('pertanyaanCPL: sisi per kelompok, pilihan 1-5, petunjuk hanya di pertanyaan pertama tiap sisi', () => {
  const p = pertanyaanCPL(CPL, 'pengguna');
  assert.deepEqual(p.filter(q => q.cpl).map(q => q.id), ['cpl_a_p', 'cpl_b_p', 'cpl_a_k', 'cpl_b_k']);
  assert.deepEqual(p.filter(q => !q.cpl).map(q => q.id), ['kebutuhan', 'kebutuhan_lain']);
  assert.equal(p[0].jenis, 'pilihan'); assert.deepEqual(p[0].opsi, ['1', '2', '3', '4', '5']);
  assert.equal(p[0].teks, 'CPL-A: Takwa'); assert.equal(p[0].teks_en, 'PLO A: Faith'); assert.ok(p[0].ket); assert.ok(!p[1].ket);
  assert.deepEqual(pertanyaanCPL(CPL, 'mahasiswa').map(q => q.cpl_sisi), ['kuasai', 'kuasai']);
  assert.deepEqual(pertanyaanCPL(CPL, 'mitra').filter(q => q.cpl).map(q => q.cpl_sisi), ['penting', 'penting']);
  assert.deepEqual(pertanyaanCPL(CPL, 'tendik'), []);
});

test('pasangCPL: sebelum bagian masukan, dipasang ulang tanpa ganda, semua templat lolos cekPertanyaan', () => {
  const t = pasangCPL(templatSurvei('mahasiswa'), CPL, 'mahasiswa');
  const iCpl = t.findIndex(q => q.cpl), iMasukan = t.findIndex(q => q.bagian === 'masukan');
  assert.ok(iCpl >= 0 && iCpl < iMasukan);
  const ulang = pasangCPL(t, [CPL[0]], 'mahasiswa');
  assert.deepEqual(ulang.filter(q => q.cpl).map(q => q.id), ['cpl_a_k']);
  const sebelas = [...Array(11)].map((_, i) => ({ kode: String.fromCharCode(65 + i), rumusan: 'r' }));
  for (const k of ['mahasiswa', 'dosen', 'tendik', 'mitra', 'pengguna', 'alumni']) {
    const xs = pasangCPL(templatSurvei(k), sebelas, k);
    assert.equal(cekPertanyaan(xs), '', k); assert.ok(xs.length <= MAKS_PERTANYAAN, k);
  }
});

test('kesenjanganCPL: rerata per sisi dan selisih; htmlKesenjangan menandai selisih >= 1', () => {
  const p = pertanyaanCPL(CPL, 'pengguna');
  const opsi = { cpl_a_p: { 5: 3, 4: 1 }, cpl_a_k: { 3: 2, 2: 2 }, cpl_b_p: { 4: 2 }, cpl_b_k: { 4: 1, 3: 1 } };
  const g = kesenjanganCPL(p, opsi);
  assert.deepEqual(g.map(x => [x.kode, x.penting, x.kuasai, x.selisih]), [['A', 4.75, 2.5, 2.25], ['B', 4, 3.5, 0.5]]);
  const h = htmlKesenjangan(g);
  assert.match(h, /<b>2,25<\/b> ▲/); assert.doesNotMatch(h, /0,50<\/b>/);
  assert.equal(htmlKesenjangan(kesenjanganCPL(templatSurvei('tendik'), {})), '');
  assert.deepEqual(kesenjanganCPL(pertanyaanCPL(CPL, 'mahasiswa'), {}).map(x => x.kuasai), [null, null]);
});

test('templatKurikulum: alumni dan pengguna ringkas (tanpa pertanyaan tracer), CPL dua sisi, lolos cekPertanyaan', async () => {
  const m = await import('../../site/survei-kepuasan.js');
  const sebelas = [...Array(11)].map((_, i) => ({ kode: String.fromCharCode(65 + i), rumusan: 'r' + i }));
  assert.deepEqual(m.KELOMPOK_KURIKULUM, ['alumni', 'pengguna']);
  for (const k of m.KELOMPOK_KURIKULUM) {
    const xs = m.templatKurikulum(k, sebelas);
    assert.equal(m.cekPertanyaan(xs), '', k);
    assert.equal(xs.filter(q => q.cpl).length, 22, k);
    assert.ok(xs.some(q => q.id === 'kebutuhan') && xs.at(-1).id === 'saran', k);
    assert.ok(!xs.some(q => /tunggu|gaji|penghasilan/i.test(q.teks)), k);   // tidak mengulang tracer CDC
  }
  assert.ok(m.templatKurikulum('pengguna', sebelas).some(q => q.id === 'jumlah_lulusan'));
  assert.deepEqual(m.templatKurikulum('mahasiswa', sebelas), []);
});
