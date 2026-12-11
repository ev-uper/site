// tools/coba/mock-sb.js urai()/lengkapi(): relasi tersemat PostgREST, termasuk alias 'alias:tabel(kolom)'
// (ruang-kerja.html memuat 'lamaran:asisten_lamaran(status)', patch 202). Mock adalah modul peramban dengan
// await di tingkat atas, jadi FK_ANAK, KE_INDUK, urai dan lengkapi diambil sebagai teks lalu dijalankan di vm.
// Run: node --test tests/js/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SALINAN = ['coba/mock-sb.js', 'site/latihan/mock-sb.js'];

function muat(berkas, DB) {
  const teks = readFileSync(new URL('../../' + berkas, import.meta.url), 'utf8');
  const fk = teks.match(/^const FK_ANAK = .*$/m)[0];
  const awal = teks.indexOf('function urai(');
  const akhir = teks.indexOf('const ambilKolom');
  assert.ok(awal > 0 && akhir > awal, 'urai/lengkapi tidak ditemukan di ' + berkas);
  const ctx = { DB };
  vm.runInNewContext(`${fk}\n${teks.slice(awal, akhir)}\nthis.urai = urai; this.lengkapi = lengkapi;`, ctx);
  return ctx;
}

// Data fiktif.
const DB = () => ({
  asisten_rekrutmen: [{ id: 1, judul: 'Asisten Hidrologi Contoh' }, { id: 2, judul: 'Asisten Beton Contoh' }],
  asisten_lamaran: [{ id: 10, rekrutmen_id: 1, nama: 'Mahasiswa Fiktif A', status: 'diajukan' },
    { id: 11, rekrutmen_id: 1, nama: 'Mahasiswa Fiktif B', status: 'diterima' }],
  dosen: [{ id: 'd1', nama: 'Dosen Fiktif' }],
  karya: [{ id: 5, dosen_id: 'd1', judul: 'Karya Fiktif' }],
});

for (const berkas of SALINAN) {
  test(`${berkas}: alias memuat tabel aslinya di bawah nama alias`, () => {
    const { urai, lengkapi } = muat(berkas, DB());
    const rel = urai('id,judul,status,lamaran:asisten_lamaran(status)');
    assert.deepEqual(JSON.parse(JSON.stringify(rel)), [{ nama: 'asisten_lamaran', kunci: 'lamaran', dalam: false, anak: [] }]);
    const r1 = lengkapi('asisten_rekrutmen', { id: 1, judul: 'x' }, rel);
    assert.equal(r1.lamaran.length, 2);
    assert.equal(r1.asisten_lamaran, undefined);
    assert.equal(lengkapi('asisten_rekrutmen', { id: 2 }, rel).lamaran.length, 0);
  });

  test(`${berkas}: alias dengan !inner, alias induk, dan tanpa alias`, () => {
    const { urai, lengkapi } = muat(berkas, DB());
    const [a] = urai('id, lamaran:asisten_lamaran!inner(status, nama)');
    assert.equal(a.nama, 'asisten_lamaran'); assert.equal(a.kunci, 'lamaran'); assert.equal(a.dalam, true);
    const k = lengkapi('karya', DB().karya[0], urai('judul, penulis:dosen(nama)'));
    assert.equal(k.penulis.nama, 'Dosen Fiktif');
    const [b] = urai('judul, dosen(nama)');
    assert.equal(b.kunci, 'dosen');
    assert.equal(lengkapi('karya', DB().karya[0], [b]).dosen.nama, 'Dosen Fiktif');
  });

  test(`${berkas}: select yang tidak dikenal memberi galat yang jelas`, () => {
    const { urai } = muat(berkas, DB());
    assert.throws(() => urai('id, x-y(z)'), /select tidak didukung/);
  });
}
