// Rencana pengembangan dosen dan tendik (198, pemilik 2026-11-27).
import test from 'node:test';
import assert from 'node:assert/strict';
import { rekapSdm, rekapTahun, tugasSdm, csvSdm } from '../../site/sdm.js';

const R = [
  { dosen_id: 'a', jenis: 'studi_lanjut', uraian: 'S3', tahun_target: 2026, status: 'berjalan' },
  { dosen_id: 'a', jenis: 'pelatihan', uraian: 'BIM', tahun_target: 2026, status: 'selesai', selesai_pada: '2026-05-01' },
  { dosen_id: 'b', jenis: 'pelatihan', uraian: 'SAP2000', tahun_target: 2026, status: 'batal' },
  { tendik_id: 1, jenis: 'sertifikasi', uraian: 'Laboran', tahun_target: 2027, status: 'rencana' },
  { dosen_id: 'a', jenis: 'pelatihan', uraian: 'Python', tahun_target: 2026, status: 'rencana' },
];

test('rekap per tahun x jenis: target tanpa batal, persen selesai', () => {
  assert.deepEqual(rekapSdm(R).map(x => [x.tahun, x.jenis, x.target, x.selesai, x.berjalan, x.batal, x.persen]),
    [[2026, 'studi_lanjut', 1, 0, 1, 0, 0], [2026, 'pelatihan', 2, 1, 0, 1, 50], [2027, 'sertifikasi', 1, 0, 0, 0, 0]]);
  assert.deepEqual(rekapTahun(R).map(x => [x.tahun, x.target, x.selesai, x.persen]), [[2026, 3, 1, 33], [2027, 1, 0, 0]]);
});

test('tugas: rencana sendiri yang belum selesai mulai Oktober tahun target; sebelum itu tidak', () => {
  assert.equal(tugasSdm(R, 'a', new Date('2026-09-15T03:00:00Z')), null);
  const t = tugasSdm(R, 'a', new Date('2026-10-02T03:00:00Z'));
  assert.equal(t.judul, 'Rencana pengembangan: 2 belum selesai');
  assert.equal(t.hari, 90);
  assert.match(t.rinci, /Studi lanjut: S3 \(target 2026, berjalan\)/);
  assert.equal(tugasSdm(R, 'b', new Date('2027-01-05T03:00:00Z')), null);   // milik b hanya yang batal
  assert.ok(tugasSdm(R, 'a', new Date('2027-01-05T03:00:00Z')).hari < 0);
});

test('CSV urut tahun lalu nama, dengan BOM', () => {
  const c = csvSdm(R.slice(0, 4), r => r.dosen_id ? 'Dosen ' + r.dosen_id : 'Laboran');
  const b = c.slice(1).split('\r\n');
  assert.ok(c.startsWith('﻿'));
  assert.equal(b[1], '"Dosen a";"Dosen";"Studi lanjut";"S3";"2026";"Berjalan";"";"";"";""');
  assert.equal(b[4], '"Laboran";"Tendik";"Sertifikasi";"Laboran";"2027";"Rencana";"";"";"";""');
});
