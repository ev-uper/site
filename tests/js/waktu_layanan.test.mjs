// Waktu layanan pengajuan mahasiswa (site/waktu-layanan.js, pemilik 2026-12-01).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hariKerja, episodeLayanan, episodeTerbuka, rekapWaktuLayanan, targetUntuk, TARGET_BAWAAN } from '../../site/waktu-layanan.js';

// 2026-11-27 Jumat, 11-28 Sabtu, 11-29 Minggu, 11-30 Senin, 12-01 Selasa, 12-02 Rabu, 12-03 Kamis. Jam UTC 02:00 = 09:00 WIB.
const W = d => `2026-${d}T02:00:00Z`;

test('hari kerja: lewati akhir pekan dan hari libur; hari yang sama = 0', () => {
  assert.equal(hariKerja(W('11-27'), W('11-27')), 0);
  assert.equal(hariKerja(W('11-27'), W('11-30')), 1);                       // Jumat -> Senin
  assert.equal(hariKerja(W('11-27'), W('12-02')), 3);                       // Sen, Sel, Rab
  assert.equal(hariKerja(W('11-27'), W('12-02'), new Set(['2026-12-01'])), 2);
  assert.equal(hariKerja('2026-11-27T16:30:00Z', '2026-11-28T01:00:00Z'), 0);   // 23.30 dan 08.00 WIB Sabtu: tanggal WIB Sabtu, bukan hari kerja
});

test('episode: pemeriksa lalu admin; dikembalikan lalu dikirim ulang = dua episode; dibatalkan tidak dihitung', () => {
  const pengajuan = [{ id: 1, jenis: 'surat' }, { id: 2, jenis: 'cuti' }, { id: 3, jenis: 'kp' }];
  const riwayat = [
    { pengajuan_id: 1, status: 'draf', waktu: W('11-20') },
    { pengajuan_id: 1, status: 'admin', waktu: W('11-27') },
    { pengajuan_id: 1, status: 'dikembalikan', waktu: W('11-30') },
    { pengajuan_id: 1, status: 'admin', waktu: W('12-01') },
    { pengajuan_id: 1, status: 'disetujui', waktu: W('12-01') },
    { pengajuan_id: 2, status: 'pembimbing', waktu: W('11-27') },
    { pengajuan_id: 2, status: 'admin', waktu: W('12-01') },
    { pengajuan_id: 2, status: 'disetujui', waktu: W('12-03') },
    { pengajuan_id: 3, status: 'admin', waktu: W('11-27') },
    { pengajuan_id: 3, status: 'dibatalkan', waktu: W('11-30') },
  ];
  const e = episodeLayanan(pengajuan, riwayat);
  assert.deepEqual(e.map(x => [x.pengajuan_id, x.hasil, x.hari]).sort(), [[1, 'dikembalikan', 1], [1, 'disetujui', 0], [2, 'disetujui', 4]]);
  const cuti = e.find(x => x.pengajuan_id === 2);
  assert.equal(cuti.hariPemeriksa, 2);   // dosen wali: Jumat -> Selasa
  assert.equal(cuti.hariAdmin, 2);       // Kaprodi: Selasa -> Kamis
  assert.equal(e.find(x => x.hasil === 'disetujui' && x.pengajuan_id === 1).hariPemeriksa, 0);   // langsung admin
});

test('tahap lapor selesai KP = episode sendiri', () => {
  const e = episodeLayanan([{ id: 9, jenis: 'kp' }], [
    { pengajuan_id: 9, status: 'admin', tahap: 'pengajuan', waktu: W('11-27') },
    { pengajuan_id: 9, status: 'pembimbing', tahap: 'selesai', waktu: W('11-30') },
    { pengajuan_id: 9, status: 'disetujui', tahap: 'pengajuan', waktu: W('11-30') },
    { pengajuan_id: 9, status: 'disetujui', tahap: 'selesai', waktu: W('12-03') }]);
  assert.deepEqual(e.map(x => [x.tahap, x.hari]).sort(), [['pengajuan', 1], ['selesai', 3]]);
});

test('episode terbuka: masih menunggu prodi', () => {
  const t = episodeTerbuka([{ id: 1, jenis: 'surat' }, { id: 2, jenis: 'surat' }], [
    { pengajuan_id: 1, status: 'admin', waktu: W('11-27') },
    { pengajuan_id: 2, status: 'admin', waktu: W('11-27') }, { pengajuan_id: 2, status: 'disetujui', waktu: W('11-30') }], new Set(), W('12-02'));
  assert.deepEqual(t.map(x => [x.pengajuan_id, x.hari]), [[1, 3]]);
});

test('rekap: target per jenis, persen tepat waktu, baris semua', () => {
  assert.equal(targetUntuk(null, 'ta'), TARGET_BAWAAN);
  assert.equal(targetUntuk(5, 'ta'), 5);
  assert.equal(targetUntuk({ bawaan: 3, ta: 7 }, 'ta'), 7);
  assert.equal(targetUntuk({ bawaan: 2 }, 'kp'), 2);
  const ep = [{ jenis: 'surat', hari: 1, hariPemeriksa: 0, hariAdmin: 1, hasil: 'disetujui' },
              { jenis: 'surat', hari: 5, hariPemeriksa: 0, hariAdmin: 5, hasil: 'dikembalikan' },
              { jenis: 'ta', hari: 6, hariPemeriksa: 4, hariAdmin: 2, hasil: 'disetujui' }];
  const r = rekapWaktuLayanan(ep, { bawaan: 3, ta: 7 });
  const s = r.find(x => x.jenis === 'surat'), ta = r.find(x => x.jenis === 'ta'), semua = r.at(-1);
  assert.deepEqual([s.n, s.rerata, s.median, s.tepat, s.persen, s.terlama, s.dikembalikan], [2, 3, 3, 1, 50, 5, 1]);
  assert.deepEqual([ta.target, ta.tepat, ta.persen, ta.rerataPemeriksa], [7, 1, 100, 4]);
  assert.deepEqual([semua.jenis, semua.n, semua.tepat, semua.target], ['semua', 3, 2, null]);
  assert.deepEqual(rekapWaktuLayanan([]), []);
  assert.equal(rekapWaktuLayanan(ep, 3, e => e.jenis === 'ta').length, 2);   // ta + semua
});
