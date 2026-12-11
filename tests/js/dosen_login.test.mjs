// site/dosen-login.js: email utama atau alternatif (instal-lengkap.sql); satu permintaan saya_masuk (246).
// Run: node --test tests/js/
import test from 'node:test';
import assert from 'node:assert/strict';
import { dosenLogin, sayaMasuk, pilihKolom } from '../../site/dosen-login.js';

// sb tiruan: mencatat permintaan; rpc = { nama: jawaban }.
const sbTiruan = rpc => {
  const log = [];
  const q = { select: k => (log.push(['select', k]), q), eq: (c, v) => (log.push(['eq', c, v]), q),
    ilike: (c, v) => (log.push(['ilike', c, v]), q), maybeSingle: async () => ({ data: { id: 'X' }, error: null }) };
  return { log, rpc: async n => (log.push(['rpc', n]), rpc[n] ?? { data: null, error: { message: `function ${n} does not exist` } }),
    from: t => (log.push(['from', t]), q) };
};
const sesi = { user: { email: 'nama@gmail.com' } };
const TANPA_246 = { saya_masuk: { data: null, error: { message: 'function saya_masuk does not exist' } } };

test('patch 69 ada (tanpa 246): dosen dicari menurut id dari id_dosen_login', async () => {
  const sb = sbTiruan({ ...TANPA_246, id_dosen_login: { data: 'uuid-1', error: null } });
  assert.deepEqual(await dosenLogin(sb, sesi, 'id,nama'), { data: { id: 'X' }, error: null });
  assert.deepEqual(sb.log, [['rpc', 'saya_masuk'], ['rpc', 'id_dosen_login'], ['from', 'dosen'], ['select', 'id,nama'], ['eq', 'id', 'uuid-1']]);
});

test('email tidak terdaftar (tanpa 246): data null tanpa kueri dosen', async () => {
  const sb = sbTiruan({ ...TANPA_246, id_dosen_login: { data: null, error: null } });
  assert.deepEqual(await dosenLogin(sb, sesi), { data: null, error: null });
  assert.equal(sb.log.length, 2);
});

test('patch 69 belum dijalankan: kembali ke pencarian email login', async () => {
  const sb = sbTiruan({ ...TANPA_246 });
  await dosenLogin(sb, sesi, '*');
  assert.deepEqual(sb.log.slice(2), [['from', 'dosen'], ['select', '*'], ['ilike', 'email', 'nama@gmail.com']]);
});

test('246: satu permintaan dipakai bersama; kolom dipilih dari baris lengkap', async () => {
  const baris = { id: 'u1', nama: 'Ani', email: 'nama@gmail.com', peran: 'dosen', dtps: true };
  const sb = sbTiruan({ saya_masuk: { data: { dosen: baris, koordinator: [{ jabatan: 'kaprodi' }] }, error: null } });
  assert.deepEqual(await dosenLogin(sb, sesi, 'id, nama'), { data: { id: 'u1', nama: 'Ani' }, error: null });
  assert.deepEqual(await dosenLogin(sb, sesi, '*'), { data: baris, error: null });
  assert.equal((await sayaMasuk(sb, sesi)).koordinator[0].jabatan, 'kaprodi');
  assert.deepEqual(sb.log, [['rpc', 'saya_masuk']]);                 // tiga pemakaian, satu permintaan
  await sayaMasuk(sb, sesi, true);                                    // segar = baca ulang
  assert.equal(sb.log.length, 2);
});

test('246: kolom yang tidak ada di baris lengkap = server menjawab lewat cara lama', async () => {
  assert.match(pilihKolom({ id: 1 }, 'id,kategori').error.message, /kategori/);
  const sb = sbTiruan({ saya_masuk: { data: { dosen: { id: 'u1' }, koordinator: [] }, error: null }, id_dosen_login: { data: 'u1', error: null } });
  assert.deepEqual(await dosenLogin(sb, sesi, 'id,kategori'), { data: { id: 'X' }, error: null });
  assert.deepEqual(sb.log.map(x => x[1]).slice(0, 3), ['saya_masuk', 'id_dosen_login', 'dosen']);
});

test('246: email tak terdaftar = null tanpa permintaan lain', async () => {
  const sb = sbTiruan({ saya_masuk: { data: { dosen: null, koordinator: [] }, error: null } });
  assert.deepEqual(await dosenLogin(sb, sesi, 'id'), { data: null, error: null });
  assert.equal(sb.log.length, 1);
});

test('246: kolom berelasi memakai cara lama', async () => {
  const sb = sbTiruan({ saya_masuk: { data: { dosen: { id: 'u1' }, koordinator: [] }, error: null }, id_dosen_login: { data: 'u1', error: null } });
  await dosenLogin(sb, sesi, 'id,koordinator(jabatan)');
  assert.deepEqual(sb.log.map(x => x[1] || x[0]).slice(0, 2), ['id_dosen_login', 'dosen']);
});
