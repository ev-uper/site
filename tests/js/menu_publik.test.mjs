// Susunan menu publik (pemilik 2026-11-27): enam kelompok, Akademik dipisah, Mahasiswa bersubjudul,
// label menu = judul tab = h1 (aturan penamaan 2026-11-19).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.document ??= { querySelector: () => null, querySelectorAll: () => [], title: '' };
const { MENU } = await import('../../site/kerangka.js');

test('menu groups are Profil, Akademik, Dosen dan riset, Mahasiswa, Kinerja, Kontak', () => {
  assert.deepEqual(MENU.map(m => m.judul), ['Profil', 'Akademik', 'Dosen dan riset', 'Mahasiswa', 'Kinerja', 'Kontak']);
  const akad = MENU.find(m => m.id === 'akademik').isi.map(x => x.href);
  for (const h of ['kurikulum.html', 'ekuivalensi-kurikulum.html', 'tugas-akhir.html']) assert.ok(akad.includes(h), h);
});

test('every page appears once, every item links, every subheading is followed by an item', () => {
  const xs = MENU.flatMap(m => m.isi);
  const hrefs = xs.filter(x => !x.sub && x.href !== '#').map(x => x.href);
  assert.equal(new Set(hrefs).size, hrefs.length);
  for (const m of MENU) m.isi.forEach((x, i) => {
    if (x.sub) assert.ok(m.isi[i + 1] && !m.isi[i + 1].sub, `${m.id}: ${x.sub}`);
    else assert.ok(x.judul && x.href, JSON.stringify(x));
  });
});

test('Pengajuan: menu label, tab title, and h1 match', () => {
  const x = MENU.find(m => m.id === 'mahasiswa').isi.find(x => x.href === 'pengajuan.html');
  const html = readFileSync(new URL('../../site/pengajuan.html', import.meta.url), 'utf8');
  assert.equal(x.judul, 'Pengajuan');
  assert.match(html, /<title>Pengajuan — /);
  assert.match(html, /<h1>Pengajuan<\/h1>/);
});

test('moved pages highlight the Akademik group', () => {
  for (const f of ['kurikulum.html', 'ekuivalensi-kurikulum.html'])
    assert.match(readFileSync(new URL(`../../site/${f}`, import.meta.url), 'utf8'), /pasangKerangka\(\{ aktif: 'akademik'/, f);
});
