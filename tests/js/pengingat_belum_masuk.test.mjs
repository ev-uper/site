// Pengingat "belum pernah masuk ruang kerja" (192, pemilik 2026-11-27).
import test from 'node:test';
import assert from 'node:assert/strict';
import { penerimaBelumMasuk, RINCI_BELUM_MASUK } from '../../site/pengingat-dosen.js';

const D = [
  { id: 'a', nama: 'Budi', email: 'b@u.id', peran: 'dosen', aktif: true },
  { id: 'b', nama: 'Ani', email: 'a@u.id', peran: 'admin', aktif: true, dtps: false },
  { id: 'c', nama: 'Asesor', email: 'c@u.id', peran: 'asesor', aktif: true },
  { id: 'd', nama: 'Dekan', email: 'd@u.id', peran: 'pimpinan', aktif: true },
  { id: 'e', nama: 'Nonaktif', email: 'e@u.id', peran: 'dosen', aktif: false },
  { id: 'f', nama: 'Tanpa email', email: '', peran: 'dosen', aktif: true },
  { id: 'g', nama: 'Sudah masuk', email: 'g@u.id', peran: 'dosen', aktif: true },
];

test('hanya dosen/admin aktif ber-email yang ada di daftar fungsi, urut nama; staf non-DTPS ikut', () => {
  const r = penerimaBelumMasuk(D, ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.deepEqual(r.map(p => p.nama), ['Ani', 'Budi']);
  assert.ok(r.every(p => p.rinci === RINCI_BELUM_MASUK && /Profil saya/.test(p.rinci) && /RPS/.test(p.rinci)));
});

test('daftar kosong atau null = tidak ada penerima', () => {
  assert.deepEqual(penerimaBelumMasuk(D, []), []);
  assert.deepEqual(penerimaBelumMasuk(D, null), []);
});
