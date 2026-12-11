// Prompt AI pengisian templat RPS (pemilik 2026-11-27): site/rps-prompt.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { promptRps } from '../../site/rps-prompt.js';
import { rapikanRps } from '../../site/rps.js';

const mk = { kurikulum: 'K26', kode: '41320', nama: 'Mekanika Bahan', sks: 3, semester: 3, sks_kuliah: 3 };
const cpl = [{ kode: 'G', rumusan: 'Mampu menerapkan matematika' }, { kode: 'I', rumusan: 'Mampu merancang' }];

test('promptRps: data MK, CPL, silabus otomatis; kerangka 16 pekan bila belum ada; dosen mengisi materi dan tugas', () => {
  const x = promptRps({ mk, R: rapikanRps(null, mk, {}), cpl, silabus: { tujuan: 'Tujuan silabus', deskripsi: 'Deskripsi silabus', pustaka: '1. Hibbeler' } });
  for (const s of ['Tugas Anda: MENGISI templat impor RPS', 'K26 41320 Mekanika Bahan; 3 sks', 'CPL-G: Mampu menerapkan matematika',
    'Tujuan MK (silabus): Tujuan silabus', 'Deskripsi silabus', '1. Hibbeler', 'Pekan 1: [materi/bahan; pustaka; tugas]', 'Pekan 8: UTS',
    'Pekan 16: UAS', 'jenis perkuliahan: reguler', 'jangan mengganti atau menambah', 'sel B2', 'CPL tanpa awalan, mis. G']) assert.ok(x.includes(s), s);
});

test('promptRps: isian pekan dan asesmen yang sudah ada dipakai sebagai titik awal', () => {
  const R = rapikanRps(null, mk, {});
  R.pekan[0] = { ...R.pekan[0], pekan: '1-2', materi: 'Tegangan dan regangan', pustaka: 'P1 bab 1', penugasan: 'Tugas 1' };
  const x = promptRps({ mk, R, S: { asesmen: [{ nama: 'Kuis 1' }, { nama: 'UTS' }] }, cpl });
  assert.ok(x.includes('Pekan 1-2: Tegangan dan regangan; pustaka P1 bab 1; tugas: Tugas 1'));
  assert.ok(x.includes('Kuis 1; UTS [lengkapi pekan dan bobot]'));
});
