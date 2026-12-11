// site/galat.js (237): saringan galat dan pengiriman ke galat_catat, dijalankan di jendela tiruan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const KODE = readFileSync(new URL('../../site/galat.js', import.meta.url), 'utf8');
const LOK = { origin: 'https://sipil.example.id', pathname: '/cv-site/kelola.html', hostname: 'sipil.example.id' };
const UA = 'Mozilla/5.0 (Windows NT 10.0) Chrome/130';

function jendela({ lok = LOK, sb = true } = {}) {
  const pendengar = {}, kiriman = [];
  const w = {
    location: lok, navigator: { userAgent: UA },
    SB_URL: sb ? 'https://x.supabase.co' : undefined, SB_KEY: sb ? 'kunci' : undefined,
    addEventListener: (n, f) => { pendengar[n] = f; },
    fetch: (url, o) => { kiriman.push({ url, o, isi: JSON.parse(o.body) }); return Promise.resolve({}); },
  };
  w.window = w;
  vm.runInNewContext(KODE, w);
  return { w, pendengar, kiriman };
}
const saring = jendela().w.galatHalaman.saring;

test('galat skrip situs sendiri: halaman tanpa query, sumber relatif tanpa ?v=', () => {
  const x = saring({ jenis: 'galat', pesan: "Uncaught SyntaxError: Identifier 'JENIS' has already been declared",
    berkas: LOK.origin + '/cv-site/kelola.html?k=RAHASIA', baris: 120, kolom: 5 }, { ...LOK, pathname: '/cv-site/kelola.html' }, UA);
  assert.equal(x.p_halaman, '/cv-site/kelola.html');
  assert.equal(x.p_sumber, '/cv-site/kelola.html:120:5');
  assert.equal(x.p_jenis, 'galat');
  assert.ok(!JSON.stringify(x).includes('RAHASIA'));
});

test('dilewati: ekstensi, lintas asal tanpa rincian, ResizeObserver, koneksi putus, localhost, perayap', () => {
  assert.equal(saring({ jenis: 'galat', pesan: 'x is undefined', berkas: 'chrome-extension://abc/c.js' }, LOK, UA), null);
  assert.equal(saring({ jenis: 'galat', pesan: 'x', berkas: 'https://iklan.example.com/a.js' }, LOK, UA), null);
  assert.equal(saring({ jenis: 'galat', pesan: 'Script error.' }, LOK, UA), null);
  assert.equal(saring({ jenis: 'galat', pesan: 'ResizeObserver loop completed with undelivered notifications.' }, LOK, UA), null);
  assert.equal(saring({ jenis: 'janji', pesan: 'TypeError: Failed to fetch' }, LOK, UA), null);
  assert.equal(saring({ jenis: 'janji', pesan: 'Load failed' }, LOK, UA), null);
  assert.equal(saring({ jenis: 'galat', pesan: 'x' }, { ...LOK, hostname: 'localhost' }, UA), null);
  assert.equal(saring({ jenis: 'galat', pesan: 'x' }, LOK, 'Googlebot/2.1'), null);
  assert.equal(saring({ jenis: 'galat', pesan: '   ' }, LOK, UA), null);
});

test('dicatat: modul gagal diimpor (janji) dan CDN pustaka', () => {
  const j = saring({ jenis: 'janji', pesan: 'TypeError: Failed to fetch dynamically imported module: https://sipil.example.id/cv-site/x.js?v=1',
    tumpukan: 'TypeError: ...\n    at muat (https://sipil.example.id/cv-site/menu.js?v=2:10:3)' }, LOK, UA);
  assert.equal(j.p_jenis, 'janji');
  assert.equal(j.p_sumber, 'at muat (/cv-site/menu.js:10:3)');
  const c = saring({ jenis: 'galat', pesan: 'e', berkas: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm', baris: 1, kolom: 2 }, LOK, UA);
  assert.ok(c && c.p_sumber.startsWith('https://cdn.jsdelivr.net/'));
  assert.equal(saring({ jenis: 'janji', pesan: 'boom', tumpukan: 'at f (chrome-extension://abc/x.js:1:1)' }, LOK, UA), null);
});

test('pesan dipotong 500 karakter dan spasi dirapikan', () => {
  const x = saring({ jenis: 'galat', pesan: 'a\n\n b' + 'c'.repeat(900) }, LOK, UA);
  assert.equal(x.p_pesan.length, 500);
  assert.ok(x.p_pesan.startsWith('a b'));
});

test('pendengar: kirim ke galat_catat dengan keepalive, sekali per galat, paling banyak 5 per halaman', async () => {
  const { pendengar, kiriman } = jendela();
  const galat = pesan => pendengar.error({ target: undefined, message: pesan, filename: LOK.origin + '/cv-site/a.js?v=1', lineno: 1, colno: 1 });
  galat('A'); galat('A');
  assert.equal(kiriman.length, 1);
  assert.match(kiriman[0].url, /\/rest\/v1\/rpc\/galat_catat$/);
  assert.equal(kiriman[0].o.keepalive, true);
  assert.equal(kiriman[0].o.headers.apikey, 'kunci');
  ['B', 'C', 'D', 'E', 'F', 'G'].forEach(galat);
  assert.equal(kiriman.length, 5);
});

test('pendengar: skrip gagal dimuat (fase tangkap) dan janji gagal', () => {
  const { pendengar, kiriman } = jendela();
  pendengar.error({ target: { tagName: 'SCRIPT', src: LOK.origin + '/cv-site/hilang.js?v=9' } });
  pendengar.error({ target: { tagName: 'IMG', src: LOK.origin + '/cv-site/foto.jpg' } });   // gambar: tidak dicatat
  pendengar.unhandledrejection({ reason: { name: 'TypeError', message: 'x.map is not a function', stack: 'at f (' + LOK.origin + '/cv-site/b.js:3:4)' } });
  assert.deepEqual(kiriman.map(k => [k.isi.p_jenis, k.isi.p_pesan]),
    [['muat', 'Gagal memuat /cv-site/hilang.js'], ['janji', 'TypeError: x.map is not a function']]);
});

test('tanpa config.js (SB_URL kosong): tidak mengirim dan tidak melempar galat', () => {
  const { pendengar, kiriman } = jendela({ sb: false });
  pendengar.error({ message: 'x', filename: '' });
  assert.equal(kiriman.length, 0);
});

test('semua halaman yang memuat config.js juga memuat galat.js tepat sesudahnya', async () => {
  const { readdirSync } = await import('node:fs');
  const dir = new URL('../../site/', import.meta.url);
  const kurang = readdirSync(dir).filter(f => f.endsWith('.html')).filter(f => {
    const s = readFileSync(new URL(f, dir), 'utf8');
    return /<script src="config\.js[^"]*"><\/script>/.test(s) && !/<script src="config\.js[^"]*"><\/script>\r?\n<script src="galat\.js[^"]*"><\/script>/.test(s);
  });
  assert.deepEqual(kurang, []);
});
