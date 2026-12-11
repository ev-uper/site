// Kotak masuk mahasiswa di Tugas saya (193, pemilik 2026-11-27).
import test from 'node:test';
import assert from 'node:assert/strict';
const { tugasKotakMasuk, HARI_KOTAK, tugasSaya } = await import('../../site/tugas-saya.js');

const kini = new Date('2026-12-10T03:00:00Z');
const xs = [
  { jenis: 'pengaduan', status: 'baru', dikirim: '2026-12-01T02:00:00Z' },
  { jenis: 'masukan', status: 'baru', dikirim: '2026-12-08T02:00:00Z' },
  { jenis: 'masukan', status: 'selesai', dikirim: '2026-11-01T02:00:00Z' },
  { jenis: 'tanya', status: 'baru', dikirim: '2026-12-09T02:00:00Z' },
];

test('hanya status baru; pengaduan disebut dulu; tenggat 7 hari sejak kiriman tertua', () => {
  const t = tugasKotakMasuk(xs, kini);
  assert.equal(t.judul, 'Kotak masuk mahasiswa: 1 pengaduan, 1 masukan, 1 pertanyaan belum ditinjau');
  assert.equal(t.hari, HARI_KOTAK - 9);
  assert.match(t.rinci, /9 hari lalu/);
});

test('tanpa kiriman baru = tidak ada tugas', () => {
  assert.equal(tugasKotakMasuk([], kini), null);
  assert.equal(tugasKotakMasuk([{ jenis: 'masukan', status: 'ditindaklanjuti', dikirim: '2026-12-01' }], kini), null);
});

test('masuk ke Tugas saya dengan tautan ke kotak masuk', () => {
  const r = tugasSaya({ saya: { peran: 'admin', dtps: false, koordinator: [] }, kotakMasuk: xs }, kini);
  const k = r.find(x => x.jenis === 'kotak');
  assert.equal(k.href, 'kelola-layanan-mahasiswa.html#kotak');
  assert.equal(k.tingkat, 'lewat');
});
