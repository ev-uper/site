// Pemakaian halaman ruang kerja (instal-lengkap.sql, pemilik 2026-11-20).
import test from 'node:test';
import assert from 'node:assert/strict';
import { gabungPemakaian, statusPakai, berkasDari } from '../../site/pemakaian.js';

const MODUL = [
  { judul: 'Mata kuliah saya', halaman: [{ href: 'rps.html', judul: 'RPS' }, { href: 'silabus.html', judul: 'Silabus' }] },
  { judul: 'Pengelolaan', halaman: [{ href: 'data-prodi.html?tab=mk', judul: 'Mata kuliah dan CPL' }, { href: 'data-prodi.html', judul: 'Data prodi' },
    { href: 'hasil-survei.html', judul: 'Hasil survei' }] }];

test('statusPakai and berkasDari', () => {
  assert.equal(statusPakai(null), 'tidak');
  assert.equal(statusPakai({ kunjungan: 2, pengguna: 1 }), 'jarang');
  assert.equal(statusPakai({ kunjungan: 25, pengguna: 1 }), 'aktif');
  assert.equal(statusPakai({ kunjungan: 3, pengguna: 3 }), 'aktif');
  assert.equal(statusPakai(null, true), 'publik');
  assert.equal(berkasDari('monitoring.html#cpl'), 'monitoring.html');
});

test('gabungPemakaian lists unopened menu pages first, merges duplicate menu entries, keeps pages outside the menu', () => {
  const rekap = { halaman: [{ halaman: 'rps.html', kunjungan: 40, pengguna: 6, hari: 10, terakhir: '2026-12-01', peran: { dosen: 6 }, jabatan: {} },
    { halaman: 'data-prodi.html', kunjungan: 2, pengguna: 1, hari: 1, terakhir: '2026-11-25' },
    { halaman: 'ruang-kerja.html', kunjungan: 90, pengguna: 9 }] };
  const g = gabungPemakaian(MODUL, rekap);
  assert.deepEqual(g.menu.map(b => [b.berkas, b.status]), [['silabus.html', 'tidak'], ['data-prodi.html', 'jarang'], ['rps.html', 'aktif'],
    ['hasil-survei.html', 'publik']]);
  assert.deepEqual(g.menu.find(b => b.berkas === 'data-prodi.html').judul, ['Mata kuliah dan CPL', 'Data prodi']);
  assert.deepEqual(g.lain.map(r => r.halaman), ['ruang-kerja.html']);
  assert.deepEqual(g.ringkas, { aktif: 1, jarang: 1, tidak: 1, publik: 1 });
  assert.equal(gabungPemakaian(MODUL, null).ringkas.tidak, 3);
});

// 236 (pemilik 2026-12-01): keterlibatan dosen (butir 4, 56).
import { keterlibatanDosen } from '../../site/pemakaian.js';
test('keterlibatan dosen: alasan perlu perhatian dan urutan', () => {
  const r = keterlibatanDosen({
    dosen: [{ id: 'a', nama: 'Adi' }, { id: 'b', nama: 'Budi' }, { id: 'c', nama: 'Citra' }],
    aktivitas: [{ dosen_id: 'a', terakhir: '2026-11-30', hari_aktif_30: 5, pernah_masuk: true },
                { dosen_id: 'b', terakhir: null, hari_aktif_30: 0, pernah_masuk: false },
                { dosen_id: 'c', terakhir: '2026-10-01', hari_aktif_30: 0, pernah_masuk: true }],
    konfirmasi: new Set(['a']),
    wali: [{ wali_id: 'a', pertemuan: 2, minimal: 2 }, { wali_id: 'a', pertemuan: 0, minimal: 2 }],
    menunggu: [{ dosen_id: 'a', lewat: true }, { dosen_id: 'a', lewat: false }] });
  const by = Object.fromEntries(r.map(x => [x.id, x]));
  assert.deepEqual(by.a.perhatian, ['perwalian: 1 mahasiswa belum mencapai minimal pertemuan', '1 pengajuan menunggu melewati target']);
  assert.deepEqual([by.a.wali, by.a.waliBelum, by.a.menunggu, by.a.lewat, by.a.konfirmasi], [2, 1, 2, 1, true]);
  assert.deepEqual(by.b.perhatian, ['belum pernah masuk', 'jadwal berhalangan belum dikonfirmasi']);
  assert.deepEqual(by.c.perhatian, ['tidak membuka ruang kerja 30 hari terakhir', 'jadwal berhalangan belum dikonfirmasi']);
  assert.equal(keterlibatanDosen({ aktivitas: [{ dosen_id: 'b', pernah_masuk: true, hari_aktif_30: 1 }], konfirmasi: null })[0].konfirmasi, null);
});
