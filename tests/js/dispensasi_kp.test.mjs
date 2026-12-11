// Dispensasi KP (228, pemilik 2026-12-01): teks tanggal, ringkasan MK, tugas Ruang kerja.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tglPanjangDisp, rentangDisp, ringkasMatkul, tugasDispensasi } from '../../site/dispensasi-kp.js';

test('tanggal panjang dan rentang', () => {
  assert.equal(tglPanjangDisp('2026-10-05'), '5 Oktober 2026');
  assert.equal(tglPanjangDisp(''), '');
  assert.equal(rentangDisp('2026-10-05', '2026-10-05'), '5 Oktober 2026');
  assert.equal(rentangDisp('2026-10-05', '2026-11-30'), '5 Oktober 2026 s.d. 30 November 2026');
});

test('ringkas mata kuliah: kelas ditulis bila ada', () => {
  assert.equal(ringkasMatkul([{ nama_mk: 'Mekanika Tanah', kelas: 'A' }, { nama_mk: 'Bahasa Inggris', kelas: null }]), 'Mekanika Tanah A; Bahasa Inggris');
});

test('tugas: persetujuan hanya untuk Koordinator KP; tembusan tanpa tenggat; tanpa patch kosong', () => {
  const kini = new Date('2026-12-05T03:00:00Z');
  assert.deepEqual(tugasDispensasi({ kini }), []);
  assert.deepEqual(tugasDispensasi({ menunggu: [{ diajukan: '2026-12-04T03:00:00Z' }], koordinator: false, kini }), []);
  const [a] = tugasDispensasi({ menunggu: [{ diajukan: '2026-12-04T03:00:00Z' }, { diajukan: '2026-12-01T03:00:00Z' }], koordinator: true, kini });
  assert.equal(a.judul, 'Setujui 2 permohonan dispensasi KP');
  assert.equal(a.hari, -1);   // tertua 4 hari lalu, tenggat 3 hari
  const [b] = tugasDispensasi({ tembusan: [{ nama: 'Mhs A', matkul: 'Mekanika Tanah A', selesai: '2026-12-20', kode_verifikasi: 'k1' }], kini });
  assert.equal(b.hari, null);
  assert.match(b.rinci, /^Mhs A \(Mekanika Tanah A, s\.d\. 20 Desember 2026\)$/);
  assert.equal(b.href, 'dispensasi-kp.html?k=k1');
});
