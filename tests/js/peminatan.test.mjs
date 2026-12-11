// Peminatan dan MK pilihan K26 (pemilik 2026-11-27).
import test from 'node:test';
import assert from 'node:assert/strict';
import { susunPeminatan, cekRencana, SKS_PILIHAN } from '../../site/peminatan.js';

const D = {
  situs: { kelompok_keahlian: [{ kode: 'TRN', nama: 'Rekayasa Transportasi', cakupan: 'Jalan', berkas: 'bidang-trn.html' },
    { kode: 'MRK', nama: 'Manajemen Rekayasa Konstruksi' }] },
  dosen: [{ kelompok: 'TRN' }, { kelompok: 'TRN' }, { kelompok: 'MRK' }, { kelompok: 'STR' }],
  kurikulum: [{ kode: 'K26', mk: [
    { kode: 'W1', nama: 'Wajib', sks: 3, sifat: 'wajib' },
    { kode: 'T2', nama: 'Rekayasa Bandara', sks: 2, sifat: 'pilihan', peminatan: 'TRN' },
    { kode: 'T1', nama: 'Analisis Kebutuhan Pergerakan', sks: 3, sifat: 'pilihan', peminatan: 'TRN' },
    { kode: 'M1', nama: 'Standar Internasional', sks: 2, sifat: 'pilihan', peminatan: 'MRK' },
    { kode: 'U1', nama: 'Aspek Kebencanaan', sks: 3, sifat: 'pilihan', peminatan: 'UMUM' }] }],
};

test('per bidang: MK pilihan urut nama dan jumlah dosen; Sipil Umum terpisah', () => {
  const p = susunPeminatan(D);
  assert.deepEqual(p.bidang.map(b => [b.kode, b.mk.map(m => m.kode), b.dosen]), [['TRN', ['T1', 'T2'], 2], ['MRK', ['M1'], 1]]);
  assert.deepEqual(p.umum.map(m => m.kode), ['U1']);
  assert.equal(p.semua.length, 4);
});

test('cekRencana: 12 sks dan 2 MK sebidang topik TA; Sipil Umum tidak dihitung untuk syarat TA', () => {
  const { semua } = susunPeminatan(D);
  const r1 = cekRencana(['T1', 'U1'], 'TRN', semua);
  assert.deepEqual([r1.sks, r1.nBidang, r1.syaratTA, r1.kurangSks, r1.kurangBidang], [6, 1, false, SKS_PILIHAN - 6, 1]);
  const r2 = cekRencana(['T1', 'T2', 'U1', 'M1'], 'TRN', semua);
  assert.deepEqual([r2.sks, r2.syaratTA, r2.cukupSks], [10, true, false]);
  assert.equal(cekRencana(['T1', 'T2'], '', semua).syaratTA, false);
});
