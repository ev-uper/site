// Cek DOI terdaftar di doi.org (pemilik 2026-11-29).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cekDoi, pesanDoi, periksaBanyak, URL_HANDLE } from '../../site/doi-cek.js';

// fetch palsu: responseCode per DOI, 'jaringan' melempar galat.
const palsu = peta => async url => {
  const d = decodeURI(url.slice(URL_HANDLE.length));
  if (peta[d] === 'jaringan') throw new Error('offline');
  return { json: async () => ({ responseCode: peta[d] ?? 100 }) };
};
const P = palsu({ '10.5109/7402637': 1, '10.1/err': 2, '10.1/net': 'jaringan' });

test('cekDoi: terdaftar, tidak, gagal, bukan DOI, kosong; URL doi.org dibakukan', async () => {
  assert.deepEqual(await cekDoi('10.5109/7402637', P), { status: 'terdaftar', doi: '10.5109/7402637' });
  assert.deepEqual(await cekDoi('https://doi.org/10.5109/7402637', P), { status: 'terdaftar', doi: '10.5109/7402637' });
  assert.equal((await cekDoi('10.31284/j.jts.2023.v4i2.5042', P)).status, 'tidak');
  assert.equal((await cekDoi('10.1/err', P)).status, 'gagal');
  assert.equal((await cekDoi('10.1/net', P)).status, 'gagal');
  assert.equal((await cekDoi('https://link.contoh.com/artikel', P)).status, 'bukan');
  assert.equal((await cekDoi('  ', P)).status, 'kosong');
});

test('pesanDoi: peringatan tidak terdaftar menyebut DOI dan jalan keluarnya', () => {
  const m = pesanDoi({ status: 'tidak', doi: '10.1/x' });
  assert.equal(m.kelas, 'err');
  assert.match(m.teks, /10\.1\/x TIDAK terdaftar/);
  assert.match(m.teks, /kosongkan DOI/);
  assert.equal(pesanDoi({ status: 'terdaftar', doi: '10.1/y' }).kelas, 'ok');
  assert.equal(pesanDoi({ status: 'gagal', doi: '10.1/y' }).kelas, '');
  assert.equal(pesanDoi({ status: 'kosong', doi: '' }).teks, '');
});

test('periksaBanyak: tanpa DOI dilewati, hasil dikelompokkan, jeda di antara permintaan', async () => {
  const jeda = [], prog = [];
  const h = await periksaBanyak([{ id: 1, doi: '10.5109/7402637' }, { id: 2, doi: '' }, { id: 3, doi: '10.9/salah' },
    { id: 4, doi: 'bukan doi' }, { id: 5, doi: '10.1/net' }], { ambil: P, jeda: 5, tunggu: async ms => jeda.push(ms), progres: (i, n) => prog.push(`${i}/${n}`) });
  assert.equal(h.diperiksa, 4);
  assert.deepEqual(h.tidak.map(x => [x.id, x.doi_baku]), [[3, '10.9/salah']]);
  assert.deepEqual(h.bukan.map(x => x.id), [4]);
  assert.equal(h.gagal, 1);
  assert.deepEqual(prog, ['1/4', '2/4', '3/4', '4/4']);
  assert.deepEqual(jeda, [5, 5, 5]);
});
