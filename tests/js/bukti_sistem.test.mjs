// Saran bukti dari Ruang kerja (pemilik 2026-11-29).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUKTI_SISTEM, saranBelum, urlSaran } from '../../site/bukti-sistem.js';
import { UNSUR_BUTIR } from '../../site/instrumen/lam-teknik-s1/unsur-butir.js';

const DASAR = 'https://x.github.io/cv-site/skor.html?ts=2027#butir-16';

test('setiap saran menunjuk unsur yang ada di instrumen dan halaman yang ada di situs', () => {
  for (const s of BUKTI_SISTEM) {
    assert.ok(UNSUR_BUTIR[String(s.butir)]?.unsur?.[String(s.unsur)], `butir ${s.butir} unsur ${s.unsur}`);
    const berkas = s.href.split('#')[0];
    assert.ok(readFileSync(new URL(`../../site/${berkas}`, import.meta.url), 'utf8').length > 0, berkas);
  }
});

test('urlSaran relatif terhadap alamat situs, tanpa alamat mutlak di kode', () => {
  assert.equal(urlSaran('monitoring.html#cpl', DASAR), 'https://x.github.io/cv-site/monitoring.html#cpl');
});

test('saranBelum: per butir; yang sudah tertaut pada unsur yang sama tidak muncul (jangkar diabaikan)', () => {
  assert.deepEqual(saranBelum(16, [], DASAR).map(s => s.unsur), [5, 6, 7, 8]);
  const bukti = [{ unsur: 8, url: 'https://x.github.io/cv-site/pantauan-semester.html#arsip' },
    { unsur: 6, url: 'https://x.github.io/cv-site/evaluasi-pembelajaran.html' }];
  assert.deepEqual(saranBelum(16, bukti, DASAR).map(s => s.unsur), [5, 7]);
  // Halaman sama untuk unsur lain tetap disarankan.
  assert.deepEqual(saranBelum(54, [{ unsur: 1, url: 'https://x.github.io/cv-site/monitoring.html#iku' }], DASAR).map(s => s.unsur), [4]);
  assert.deepEqual(saranBelum(1, [], DASAR), []);
  assert.equal(saranBelum(13, [], DASAR)[0].url, 'https://x.github.io/cv-site/monitoring.html#cpl');
});

test('halamanSitus: alamat situs sendiri saja (bukan berkas Drive)', async () => {
  const { halamanSitus } = await import('../../site/bukti-sistem.js');
  assert.equal(halamanSitus('https://x.github.io/cv-site/monitoring.html#cpl', DASAR), true);
  assert.equal(halamanSitus('https://drive.google.com/file/d/abc/view', DASAR), false);
  assert.equal(halamanSitus('', DASAR), false);
  assert.equal(halamanSitus('bukan url', DASAR), false);
});
