// Lampiran insentif publikasi sebagai satu PDF (266, pemilik 2026-12-04; site/insentif-pdf.js). PDF-nya (pdf-lib dari CDN)
// diperiksa di peramban (situs coba); di sini susunannya.
import test from 'node:test';
import assert from 'node:assert/strict';
import { susunLampiranPdf, namaPdfLampiran } from '../../site/insentif-pdf.js';

test('file name', () => {
  assert.equal(namaPdfLampiran('Dr. Adi', 'Debit banjir'), 'Lampiran_Insentif_Dr_Adi_Debit_banjir.pdf');
});

test('PDF and images are merged; Word, links outside the prodi Drive and missing files become placeholder pages', () => {
  const s = susunLampiranPdf([
    { jenis: 'naskah', judul: 'Artikel', url: 'u1', name: 'artikel.pdf', mime: 'application/pdf', data: 'JVBERg==' },
    { jenis: 'naskah', judul: 'Naskah Word', url: 'u2', name: 'naskah.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', data: 'UEs=' },
    { jenis: 'korespondensi', judul: 'Surel', url: 'u3', name: 'surel.jpg', mime: 'image/jpeg', data: '/9j/' },
    { jenis: 'korespondensi', judul: '', url: 'https://jurnal.contoh.id/x', alasan: 'bukan berkas Drive prodi' },
    { jenis: 'ttd', judul: 'Spesimen tanda tangan pengaju', url: 'u5', name: 'ttd.png', mime: 'image/png', data: 'iVBOR' }], ['korespondensi']);
  assert.equal('ttd' in s, false);   // 272: spesimen tidak dipakai lagi (tanda tangan QR)
  assert.deepEqual(s.bagian.map(b => [b.label, b.jenis, !!b.data]), [['Artikel', 'pdf', true], ['Artikel', null, false],
    ['Bukti korespondensi', 'gambar', true], ['Bukti korespondensi', null, false]]);
  assert.match(s.bagian[1].alasan, /berkas DOCX tidak bisa digabung ke PDF/);
  assert.equal(s.bagian[3].alasan, 'berkas tidak tersimpan di Drive prodi');
  assert.deepEqual(s.kurang, ['Bukti korespondensi']);
});

test('272: the old specimen row is ignored (signature is a QR); a file too large becomes a placeholder', () => {
  assert.deepEqual(susunLampiranPdf([{ jenis: 'ttd', url: 'u', alasan: 'melebihi batas ukuran zip' }]).bagian, []);
  assert.equal(susunLampiranPdf([{ jenis: 'naskah', url: 'u', alasan: 'melebihi batas ukuran zip' }]).bagian[0].alasan, 'berkas terlalu besar untuk digabung');
});
