// 253: QR dibubuhkan pada PDF pindaian sebagai kotak-kotak vektor (stempel-pdf.js gambarQR).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gambarQR } from '../../site/stempel-pdf.js';

test('253: gambarQR = latar putih + modul gelap (baris berurutan digabung), tepi 1 modul, (x, y) pojok kiri-bawah', () => {
  const kotak = [], page = { drawRectangle: o => kotak.push(o) }, rgb = (r, g, b) => `${r}${g}${b}`;
  // 3 x 3 modul + tepi 1 modul tiap sisi = 5 sel; sisi 50 -> sel 10.
  const m = [[true, true, false], [false, false, false], [true, false, true]];
  gambarQR(page, m, 100, 200, 50, rgb);
  assert.deepEqual(kotak, [
    { x: 100, y: 200, width: 50, height: 50, color: '111' },          // latar putih seluas kotak
    { x: 110, y: 230, width: 20, height: 10, color: '000' },          // baris 0: dua modul digabung, tepat di bawah tepi atas
    { x: 110, y: 210, width: 10, height: 10, color: '000' },          // baris 2
    { x: 130, y: 210, width: 10, height: 10, color: '000' },
  ]);
});

// 254: tanda tangan dan paraf bergambar (bubuhkanGambar).
import { kotakGambar, hitungBubuhan, salinKeSemua, UKURAN_GAMBAR } from '../../site/stempel-pdf.js';

test('254: kotakGambar = pusat di (cx, cy), tinggi dari rasio gambar; rasio tidak sah = persegi', () => {
  assert.deepEqual(kotakGambar(100, 200, 40, 2), { x: 80, y: 190, width: 40, height: 20 });
  assert.deepEqual(kotakGambar(0, 0, 10, 0), { x: -5, y: -5, width: 10, height: 10 });
});

test('254: hitungBubuhan per jenis; paraf lebih kecil dari tanda tangan', () => {
  assert.deepEqual(hitungBubuhan([{ jenis: 'ttd' }, { jenis: 'paraf' }, { jenis: 'paraf' }]), { ttd: 1, paraf: 2 });
  assert.ok(UKURAN_GAMBAR.paraf.awal < UKURAN_GAMBAR.ttd.awal);
});

test('254: salinKeSemua menyalin ke halaman lain; halaman yang sudah berparaf di dekatnya dilewati', () => {
  const p = { hal: 1, jenis: 'paraf', cx: 500, cy: 60, lebar: 1.5 };
  const ada = { hal: 3, jenis: 'paraf', cx: 505, cy: 62, lebar: 1.5 }, ttd = { hal: 2, jenis: 'ttd', cx: 500, cy: 60, lebar: 4 };
  const xs = salinKeSemua([p, ada, ttd], p, 4);
  assert.deepEqual(xs.filter(x => x.jenis === 'paraf').map(x => x.hal).sort(), [1, 2, 3, 4]);
  assert.equal(xs.length, 5);                                   // halaman 2 dan 4 bertambah; ttd di halaman 2 bukan paraf
  assert.deepEqual(xs.at(-1), { ...p, hal: 4 });
});
