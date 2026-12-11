// Syarat TA K26: 2 MK pilihan sesuai KK topik TA (196, pemilik 2026-11-27).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkPilihanK26, mkPilihanBidang, teksCekMK, periksaIsian, TAHAP_PEMBIMBING_TA } from '../../site/pengajuan-mhs.js';

const D = { kurikulum: [{ kode: 'K21', mk: [{ kode: 'X1', nama: 'Lama', sifat: 'pilihan', peminatan: 'TRN' }] },
  { kode: 'K26', mk: [{ kode: 'W1', nama: 'Wajib', sifat: 'wajib' }, { kode: 'T2', nama: 'Perencanaan Bandara', sks: 2, sifat: 'pilihan', peminatan: 'TRN' },
    { kode: 'T1', nama: 'Jalan Rel', sks: 3, sifat: 'pilihan', peminatan: 'TRN' }, { kode: 'G1', nama: 'Geoteknik Lanjut', sks: 3, sifat: 'pilihan', peminatan: 'GEO' }] }] };

test('MK pilihan K26 saja, disaring per KK dan urut nama', () => {
  const xs = mkPilihanK26(D);
  assert.deepEqual(xs.map(m => m.kode), ['T2', 'T1', 'G1']);
  assert.deepEqual(mkPilihanBidang(xs, 'TRN').map(m => m.kode), ['T1', 'T2']);
  assert.deepEqual(mkPilihanBidang(xs, ''), []);
});

test('periksaIsian: kurikulum wajib; K26 wajib 2 MK berbeda; K21 bebas', () => {
  const dasar = { nama: 'Mhs', pembimbing: 'p1', data: { tahap_ta: TAHAP_PEMBIMBING_TA, kk_ta: 'TRN', judul: 'Simpang' } };
  const g = data => periksaIsian('ta', { ...dasar, data: { ...dasar.data, ...data } });
  assert.ok(g({}).includes('Pilih kurikulum Anda (K21 atau K26).'));
  const pesan = 'Pilih 2 mata kuliah pilihan sesuai bidang TA yang telah, sedang, atau akan Anda ambil.';
  assert.ok(g({ kurikulum_ta: 'K26', mk_pilihan_ta: ['T1'] }).includes(pesan));
  assert.ok(g({ kurikulum_ta: 'K26', mk_pilihan_ta: ['T1', 'T1'] }).includes(pesan));
  assert.deepEqual(g({ kurikulum_ta: 'K26', mk_pilihan_ta: ['T1', 'T2'] }), []);
  assert.deepEqual(g({ kurikulum_ta: 'K21' }), []);
});

test('teks status verifikasi transkrip', () => {
  assert.equal(teksCekMK(null), 'belum diverifikasi koordinator TA');
  assert.equal(teksCekMK({ sesuai: true, oleh: 'Koor TA' }), 'sesuai (Koor TA)');
  assert.equal(teksCekMK({ sesuai: false, catatan: 'T2 belum lulus' }), 'TIDAK sesuai: T2 belum lulus');
});
