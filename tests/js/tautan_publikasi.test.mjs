// Tautan publikasi yang bisa diklik (pemilik 2026-11-24; site/tautan-publikasi.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { doiBaku, urlPublikasi, aTautan, htmlDoi } from '../../site/tautan-publikasi.js';
import { tautanPublikasiKarya } from '../../site/karya-tampil.js';

test('DOI dibakukan; DOI didahulukan, lalu URL; Google Drive tidak pernah ditampilkan', () => {
  assert.equal(doiBaku('https://dx.doi.org/10.1/AB'), '10.1/AB');
  assert.equal(doiBaku('doi: 10.1/AB'), '10.1/AB');
  assert.equal(urlPublikasi({ doi: 'https://doi.org/10.1/AB', url: 'https://jurnal.id/a' }), 'https://doi.org/10.1/AB');
  assert.equal(urlPublikasi({ url: 'https://jurnal.id/a' }), 'https://jurnal.id/a');
  assert.equal(urlPublikasi({ url: 'https://drive.google.com/file/d/x' }), '');
  assert.equal(urlPublikasi({ url: 'jurnal.id/a' }), '');
});

test('HTML tautan: tab baru, teks di-escape, DOI sebagai tautan', () => {
  assert.equal(aTautan('https://a.id/?x=1&y=2', 'Hujan & <banjir>'),
    '<a href="https://a.id/?x=1&amp;y=2" target="_blank" rel="noopener">Hujan &amp; &lt;banjir&gt;</a>');
  assert.equal(aTautan('', 'Judul'), 'Judul');
  assert.equal(htmlDoi({ doi: '10.1/AB' }), 'DOI <a href="https://doi.org/10.1/AB" target="_blank" rel="noopener">10.1/AB</a>');
  assert.equal(htmlDoi({}), '');
});

test('daftar Karya ruang kerja: tautan hanya untuk publikasi', () => {
  assert.match(tautanPublikasiKarya({ kategori: 'publikasi', doi: '10.1/AB' }), /href="https:\/\/doi\.org\/10\.1\/AB"[^>]*>DOI 10\.1\/AB</);
  assert.match(tautanPublikasiKarya({ kategori: 'publikasi', url: 'https://jurnal.id/a' }), />Tautan publikasi</);
  assert.equal(tautanPublikasiKarya({ kategori: 'penelitian', url: 'https://x.id' }), '');
  assert.equal(tautanPublikasiKarya({ kategori: 'publikasi' }), '');
});

// dosen.html dulu merakit profil sendiri dengan salinan aturan ini; sejak 2026-12-09 hanya pengalih ke
// dosen/<slug>.html (halaman_publik.py memakai doi_baku), jadi tidak ada salinan yang perlu dijaga sama.
test('dosen.html hanya pengalih, tanpa salinan aturan tautan', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../../site/dosen.html', import.meta.url), 'utf8');
  assert.ok(html.includes("'dosen/' + d + '.html'") && !html.includes('doi.org'));
});
