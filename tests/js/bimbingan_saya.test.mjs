// Mahasiswa bimbingan saya (pemilik 2026-11-30, patch 222): keadaan TA/KP dan ringkasan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { selesaiTA, keadaanTA, keadaanKP, ringkasBimbingan } from '../../site/bimbingan-saya.js';

test('keadaan TA: tahap lulus, pengajuan berjalan, perlu pemeriksaan pembimbing 1', () => {
  assert.deepEqual(keadaanTA({ peran: 1, lulus: null, berjalan: null }), { lulus: 'Belum ada seminar tercatat', jalan: '', perluSaya: false });
  const k = keadaanTA({ peran: 1, lulus: 'seminar_proposal', berjalan: { tahap: 'seminar_kemajuan', status: 'pembimbing' } });
  assert.equal(k.lulus, 'Lulus seminar proposal');
  assert.equal(k.jalan, 'Seminar kemajuan: diperiksa pembimbing 1');
  assert.equal(k.perluSaya, true);
  assert.equal(keadaanTA({ peran: 2, berjalan: { tahap: 'seminar_kemajuan', status: 'pembimbing' } }).perluSaya, false);   // pembimbing 2 tidak memeriksa
  assert.equal(selesaiTA({ lulus: 'sidang_akhir' }), true);
  assert.equal(selesaiTA({ lulus: 'seminar_kemajuan' }), false);
});

test('keadaan KP dan ringkasan', () => {
  assert.deepEqual(keadaanKP({ tahap: 'selesai', status: 'pembimbing' }), { teks: 'Laporan selesai: menunggu pemeriksaan Anda', perluSaya: true });
  assert.equal(keadaanKP({ tahap: 'pengajuan', status: 'disetujui' }).teks, 'KP berjalan');
  assert.equal(keadaanKP({ tahap: 'selesai', status: 'disetujui', selesai: true }).teks, 'Selesai (laporan disahkan)');
  const d = { ta: [{ lulus: 'sidang_akhir' }, { peran: 1, menunggu: 2 }, { peran: 1, berjalan: { tahap: 'seminar_proposal', status: 'pembimbing' } }, { peran: 2 }],
              kp: [{ tahap: 'selesai', status: 'pembimbing' }, { selesai: true, tahap: 'selesai', status: 'disetujui' }, { tahap: 'pengajuan', status: 'admin' }] };
  assert.deepEqual(ringkasBimbingan(d), { ta: 3, kp: 2, perlu: 3, taSelesai: 1, kpSelesai: 1 });
  assert.deepEqual(ringkasBimbingan({}), { ta: 0, kp: 0, perlu: 0, taSelesai: 0, kpSelesai: 0 });
});
