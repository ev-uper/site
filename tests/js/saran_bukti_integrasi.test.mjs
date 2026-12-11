// Saran bukti integrasi MK (pemilik 2026-12-08): bukti yang sudah diunggah tidak diunggah ulang.
import test from 'node:test';
import assert from 'node:assert/strict';
import { saranBuktiIntegrasi } from '../../site/form-karya.js';

const K = [{ id: 'p1', kategori: 'publikasi', judul: 'Artikel A', induk_id: 'r1' },
  { id: 'l1', kategori: 'luaran', judul: 'HKI B', induk_id: 'r1' },
  { id: 'p2', kategori: 'publikasi', judul: 'Artikel lain', induk_id: 'r9' }];
const B = [
  { karya_id: 'r1', jenis: 'laporan', judul: 'Laporan akhir', url: 'https://drive.google.com/a' },
  { karya_id: 'r1', jenis: 'sk', judul: 'SK', url: 'https://drive.google.com/sk' },
  { karya_id: 'p1', jenis: 'naskah', judul: 'artikel.pdf', url: 'https://drive.google.com/b', sha256: 'ab' },
  { karya_id: 'p1', jenis: 'indeksasi', judul: 'scopus.png', url: 'https://drive.google.com/c' },
  { karya_id: 'l1', jenis: 'sertifikat', judul: 'hki.pdf', url: 'https://drive.google.com/a' },
  { karya_id: 'l1', jenis: 'sertifikat', judul: 'hki2.pdf', url: 'https://drive.google.com/d' },
  { karya_id: 'p2', jenis: 'naskah', judul: 'lain.pdf', url: 'https://drive.google.com/e' }];

test('saranBuktiIntegrasi: parent evidence automatic, children suggested once, private/claim files skipped', () => {
  const S = saranBuktiIntegrasi('r1', K, B);
  assert.deepEqual(S.otomatis.map(b => b.url), ['https://drive.google.com/a']);
  assert.deepEqual(S.saran.map(b => b.url), ['https://drive.google.com/b', 'https://drive.google.com/d']);
  assert.equal(S.saran[0].dari, 'Artikel A');
  assert.equal(S.saran[0].sha256, 'ab');
  assert.equal(S.jenisBukti, 'publikasi');
});

test('saranBuktiIntegrasi: evidence type falls back to report, then grant document', () => {
  assert.equal(saranBuktiIntegrasi('r1', [], B).jenisBukti, 'laporan_akhir');
  assert.equal(saranBuktiIntegrasi('r2', [], [{ karya_id: 'r2', jenis: 'naskah', url: 'https://x/y' }]).jenisBukti, 'naskah_hibah');
  assert.deepEqual(saranBuktiIntegrasi('r3', K, B), { otomatis: [], saran: [], jenisBukti: null });
});
