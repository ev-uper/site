// Daftar tarif lab sebagai PDF (pemilik 2026-12-04; site/tarif-lab-pdf.js). PDF-nya (pdf-lib dari CDN) diperiksa di
// peramban; di sini susunannya.
import test from 'node:test';
import assert from 'node:assert/strict';
import { modelTarif, namaPdfTarif, rupiah, aman } from '../../site/tarif-lab-pdf.js';

test('rupiah and file name', () => {
  assert.equal(rupiah(1250000), 'Rp 1.250.000');
  assert.equal(rupiah(500), 'Rp 500');
  assert.equal(rupiah(0), 'Rp 0');
  assert.equal(namaPdfTarif('Laboratorium Struktur (Bahan dan Konstruksi)'), 'Daftar_Tarif_Struktur_Bahan_dan_Konstruksi.pdf');
  assert.equal(namaPdfTarif(''), 'Daftar_Tarif_Laboratorium.pdf');
});

test('columns only when filled; empty fee -> hubungi lab; details under the name', () => {
  const m = modelTarif({
    lab: 'Laboratorium Mekanika Tanah', prodi: 'Program Studi Teknik Contoh', institusi: 'Universitas Pertamina',
    kontak: 'lab@contoh.ac.id', alamat: 'https://contoh.ac.id/lab-2-mekanika-tanah.html', diperbarui: '4 Desember 2026',
    layanan: [
      { nama: 'Uji sondir', metode: 'ASTM D3441', satuan: 'per titik', tarif: 1250000, syarat_contoh: 'Akses lokasi' },
      { nama: 'Uji batas cair', tarif: null },
      { nama: '  ' },
    ],
  });
  assert.deepEqual(m.kolom.map(k => k.kunci), ['no', 'nama', 'satuan', 'tarif']);   // tanpa kolom Lama
  assert.equal(m.unit, 'Program Studi Teknik Contoh, Universitas Pertamina');
  assert.deepEqual(m.baris.map(b => [b.no, b.nama, b.tarif]), [['1.', 'Uji sondir', 'Rp 1.250.000'], ['2.', 'Uji batas cair', 'hubungi lab']]);
  assert.deepEqual(m.baris[0].rinci, ['ASTM D3441', 'Benda uji: Akses lokasi']);
  assert.equal(m.catatan.length, 3);
  assert.match(m.catatan[0], /dapat berubah/);
  assert.match(m.catatan[1], /lab-2-mekanika-tanah\.html$/);
});

test('without fees: no fee column and no fee note', () => {
  const m = modelTarif({ lab: 'Lab', layanan: [{ nama: 'Uji', lama_kerja: '3 hari' }] });
  assert.deepEqual(m.kolom.map(k => k.kunci), ['no', 'nama', 'lama']);
  assert.deepEqual(m.catatan, []);
});

test('text outside WinAnsi is replaced so the standard PDF font does not fail', () => {
  assert.equal(aman('f′c ≥ 25 MPa → σ'), 'f?c >= 25 MPa -> sigma');
  assert.equal(aman('Kuat tekan — 28 hari, ±5 %'), 'Kuat tekan — 28 hari, ±5 %');
  assert.equal(aman('a\nb'), 'a b');
});
