// Formulir ganti pembimbing / ubah judul TA (276, pemilik 2026-12-08).
import test from 'node:test';
import assert from 'node:assert/strict';
import { bolehSahkan, sedangMenunggu, teksTtd, tugasUbahTa, barisFormulir } from '../../site/ta-ubah.js';

const pb = (peran, o = {}) => ({ peran, ke: 1, label: peran, keputusan: null, terlewati: false, ...o });
const U = (ttd, o = {}) => ({ id: 5, jenis: 'pembimbing', status: 'menunggu', ttd, lewat_7_hari: false, ...o });

test('bolehSahkan: new supervisor must agree; old supervisor agrees or 7 days pass', () => {
  assert.equal(bolehSahkan(U([pb('pembimbing_lama'), pb('pembimbing_baru'), pb('koordinator')])), false);
  assert.equal(bolehSahkan(U([pb('pembimbing_lama'), pb('pembimbing_baru', { keputusan: 'setuju' }), pb('koordinator')])), false);
  assert.equal(bolehSahkan(U([pb('pembimbing_lama'), pb('pembimbing_baru', { keputusan: 'setuju' }), pb('koordinator')], { lewat_7_hari: true })), true);
  assert.equal(bolehSahkan(U([pb('pembimbing_lama', { keputusan: 'setuju' }), pb('pembimbing_baru', { keputusan: 'setuju' }), pb('koordinator')])), true);
  assert.equal(bolehSahkan(U([pb('pembimbing', { keputusan: 'setuju' }), pb('pembimbing', { ke: 2 })], { jenis: 'judul', lewat_7_hari: true })), false);
  assert.equal(bolehSahkan(U([pb('pembimbing_baru', { keputusan: 'setuju' })], { status: 'disahkan' })), false);
  assert.deepEqual(sedangMenunggu(U([pb('pembimbing_lama', { terlewati: true }), pb('pembimbing_baru'), pb('koordinator')])).map(t => t.peran), ['pembimbing_baru']);
});

test('teksTtd and tugasUbahTa: readable states and task links', () => {
  assert.match(teksTtd(pb('pembimbing', { keputusan: 'setuju', waktu: '2026-12-08T03:00:00Z', skala: 'besar' }), U([])), /seminar proposal diulang/);
  assert.equal(teksTtd(pb('pembimbing_lama', { terlewati: true }), U([])), 'Tidak menanggapi 7 hari sejak diajukan');
  assert.equal(teksTtd(pb('pembimbing'), U([])), 'Belum menandatangani');
  assert.equal(teksTtd(pb('pembimbing', { keputusan: 'tolak', catatan: 'terlalu luas' }), U([])), 'Menolak: terlalu luas');
  const t = tugasUbahTa([{ id: 7, jenis: 'judul', nama: 'Ani', tugas: 'sahkan' }, { id: 8, jenis: 'pembimbing', nama: 'Budi', tugas: 'setujui' }]);
  assert.deepEqual(t.map(x => x.judul), ['Ketahui perubahan judul TA: Ani', 'Setujui penggantian pembimbing TA: Budi']);
  assert.equal(t[0].href, 'pengajuan-mahasiswa.html#ubah-ta-7');
});

test('barisFormulir: rows for supervisor change and title change', () => {
  const p = barisFormulir({ jenis: 'pembimbing', nama: 'Ani', nim: '1', judul_lama: 'J', lama1: { nama: 'A' }, lama2: { nama: 'B' },
    baru1: { nama: 'C' }, pb2: 'tetap', baru2: { nama: 'B' }, alasan: 'x', status: 'menunggu', dibuat: '2026-12-08T00:00:00Z' },
    { prodi: 'Teknik Contoh', institusi: 'Universitas Contoh' });
  assert.deepEqual(p.find(r => r[0] === 'Pembimbing baru'), ['Pembimbing baru', '1. C; 2. B']);
  assert.deepEqual(p.find(r => r[0] === 'Program studi'), ['Program studi', 'Teknik Contoh, Universitas Contoh']);
  const j = barisFormulir({ jenis: 'judul', nama: 'Ani', nim: '1', judul_lama: 'Lama', judul_baru: 'Baru', lama1: { nama: 'A' }, alasan: 'x',
    status: 'disahkan', ttd: [{ label: 'Pembimbing 1', skala: 'besar' }] });
  assert.deepEqual(j.find(r => r[0] === 'Judul baru'), ['Judul baru', 'Baru']);
  assert.match(j.find(r => r[0] === 'Penilaian perubahan')[1], /seminar proposal diulang/);
});
