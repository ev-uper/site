// Satu kotak lacak untuk kiriman (193), lamaran asisten (202), dan pinjam alat (204) (pemilik 2026-11-28).
import test from 'node:test';
import assert from 'node:assert/strict';
import { lacakSemua, htmlLacak, POLA_KODE } from '../../site/lacak.js';

const sbPalsu = jawab => ({ rpc: async (f, a) => {
  assert.equal(a.p_kode, 'M7KQ2X9PRT');
  if (jawab[f] instanceof Error) throw jawab[f];
  return jawab[f] === 'galat' ? { error: { message: 'tidak ada' } } : { data: jawab[f] ?? null };
} });

test('kode dicari di ketiga layanan; fungsi yang gagal dilewati', async () => {
  const r = await lacakSemua(sbPalsu({ lacak_masukan: null, lacak_lamaran: 'galat',
    lacak_pinjam: { alat: 'Total station', laboratorium: 'Lab Survei', jumlah: 1, status: 'ditolak', tanggal_pinjam: '2026-12-01', rencana_kembali: '2026-12-03', catatan: 'Unit <habis>' } }), 'M7KQ2X9PRT');
  assert.deepEqual([r.masukan, r.lamaran], [null, null]);
  const h = htmlLacak(r);
  assert.ok(h.includes('Peminjaman alat') && h.includes('Ditolak') && h.includes('Unit &lt;habis&gt;'));
  const r2 = await lacakSemua(sbPalsu({ lacak_masukan: new Error('jaringan') }), 'M7KQ2X9PRT');
  assert.deepEqual(r2, { masukan: null, lamaran: null, pinjam: null });
});

test('hasil kiriman dan lamaran; tidak ditemukan', () => {
  const h = htmlLacak({ masukan: { jenis: 'pengaduan', kategori: 'fasilitas', status: 'selesai', dikirim: '2026-11-01', selesai_pada: '2026-11-05', tindak_publik: 'AC diganti' },
    lamaran: { judul: 'Asisten praktikum Bahan', status: 'diterima', dikirim: '2026-11-02', diputuskan: '2026-11-10' } });
  assert.ok(h.includes('Pengaduan') && h.includes('fasilitas dan sarana') && h.includes('Selesai') && h.includes('AC diganti'));
  assert.ok(h.includes('Lamaran asisten') && h.includes('Diterima'));
  assert.match(htmlLacak({}), /Kode tidak ditemukan/);
  assert.ok(POLA_KODE.test('M7KQ2X9PRT') && !POLA_KODE.test('abc'));
});
