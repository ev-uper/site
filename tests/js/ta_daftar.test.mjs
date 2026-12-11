// Daftar mahasiswa TA (pemilik 2026-12-03; site/ta-daftar.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { keadaanTahap, daftarTA, aktifDi, opsiSemester, ringkasTunggu, urutSemester } from '../../site/ta-daftar.js';

const pen = (id, nim, waktu, extra = {}) => ({ id, jenis: 'ta', nim, nama: 'Mhs ' + nim, status: 'disetujui', dibuat: waktu, diperbarui: waktu,
  data: { tahap_ta: 'penetapan_pembimbing', judul: 'Judul ' + nim, kk_ta: 'GEO' }, pembimbing_id: 'p1',
  pengajuan_riwayat: [{ status: 'pembimbing', waktu }, { status: 'disetujui', waktu }], ...extra });
const aju = (id, nim, tahap, status, extra = {}) => ({ id, jenis: 'ta', nim, nama: 'Mhs ' + nim, status, data: { tahap_ta: tahap },
  dibuat: '2026-10-01', diperbarui: '2026-10-0' + (id % 9 + 1), ta_penguji: [], ...extra });

test('each stage says who is awaited: advisor, TA coordinator (examiners), admin (schedule)', () => {
  assert.equal(keadaanTahap(null, null).kode, 'belum');
  assert.deepEqual(keadaanTahap(aju(1, 'a', 'seminar_proposal', 'pembimbing'), null).siapa, 'pembimbing');
  assert.deepEqual(keadaanTahap(aju(1, 'a', 'seminar_proposal', 'admin'), null).siapa, 'koordinator_ta');
  const k = keadaanTahap(aju(1, 'a', 'seminar_proposal', 'admin', { ta_penguji: ['01'], ta_penguji_luar: 'Dr. Luar' }), null);
  assert.equal(k.kode, 'jadwal'); assert.equal(k.siapa, 'admin');
  const t = keadaanTahap(aju(1, 'a', 'seminar_proposal', 'disetujui'), { tanggal: '2027-02-01', jam: '09.00', ruang: 'R 3.1', status: 'terjadwal' });
  assert.equal(t.kode, 'terjadwal'); assert.match(t.label, /^Terjadwal 1 Feb 2027, 09\.00 · R 3\.1$/);
  assert.equal(keadaanTahap(null, { status: 'selesai', hasil: 'lulus_revisi' }).label, 'Lulus dengan revisi');
  assert.equal(keadaanTahap(null, { status: 'selesai', hasil: 'mengulang' }).kode, 'mengulang');
  assert.equal(keadaanTahap(aju(1, 'a', 'seminar_proposal', 'dikembalikan'), null).siapa, 'mahasiswa');
});

test('only students whose advisor was approved are listed, one row per NIM, with the latest stage', () => {
  const P = [
    pen(1, '101', '2026-09-10T03:00:00Z'),
    pen(2, '102', '2026-03-05T03:00:00Z'),
    { ...pen(3, '103', '2026-09-12T03:00:00Z'), status: 'admin' },                    // belum disahkan: tidak masuk
    aju(10, '101', 'seminar_proposal', 'disetujui'),
    aju(11, '101', 'seminar_kemajuan', 'admin', { ta_penguji: ['01', '02'] }),
    aju(12, '102', 'sidang_akhir', 'disetujui'),
  ];
  const J = [
    { id: 1, pengajuan_id: 10, nim: '101', tahap: 'seminar_proposal', tanggal: '2026-10-20', status: 'selesai', hasil: 'lulus' },
    { id: 2, pengajuan_id: 12, nim: '102', tahap: 'sidang_akhir', tanggal: '2026-11-20', status: 'selesai', hasil: 'lulus' },
    // seminar proposal 102 dicatat admin di Data prodi (tanpa pengajuan): dicocokkan lewat NIM
    { id: 3, pengajuan_id: null, nim: ' 102 ', tahap: 'seminar_proposal', tanggal: '2026-05-02', status: 'selesai', hasil: 'lulus' },
  ];
  const xs = daftarTA(P, J);
  assert.deepEqual(xs.map(x => x.nim), ['101', '102']);
  const [a, b] = xs;
  assert.equal(a.tahap.seminar_proposal.keadaan.kode, 'selesai');
  assert.equal(a.sekarang.tahap, 'seminar_kemajuan');
  assert.equal(a.sekarang.keadaan.siapa, 'admin');
  assert.equal(a.tahap.sidang_akhir.keadaan.kode, 'belum');
  assert.equal(b.tahap.seminar_proposal.keadaan.kode, 'selesai');                 // dari Data prodi
  assert.equal(b.lulus, '2026-11-20');
  assert.deepEqual(ringkasTunggu(xs), { pembimbing: 0, koordinator_ta: 0, admin: 1, terjadwal: 0, lulus: 1 });
});

test('a student appears in every semester from approval until the final defence is passed', () => {
  const b = { disahkan: '2026-03-05T03:00:00Z', lulus: '2026-11-20' };   // Genap 2025/2026 .. Ganjil 2026/2027
  assert.equal(aktifDi(b, { ts: 2026, sm: 'Ganjil' }), false);
  assert.equal(aktifDi(b, { ts: 2026, sm: 'Genap' }), true);
  assert.equal(aktifDi(b, { ts: 2027, sm: 'Ganjil' }), true);           // semester lulus masih tampil
  assert.equal(aktifDi(b, { ts: 2027, sm: 'Genap' }), false);
  const c = { disahkan: '2026-09-10T03:00:00Z', lulus: null };
  assert.equal(aktifDi(c, { ts: 2027, sm: 'Ganjil' }), true);
  assert.equal(aktifDi(c, { ts: 2028, sm: 'Genap' }), true);           // belum lulus: tetap tampil
  // 31 Agustus 20.00 UTC = 1 September WIB: sudah Ganjil TS berikutnya
  assert.equal(aktifDi({ disahkan: '2026-08-31T20:00:00Z' }, { ts: 2026, sm: 'Genap' }), false);
});

test('semester choices run from the earliest approval to the current semester, newest first', () => {
  const kini = { ts: 2027, sm: 'Ganjil' };
  assert.deepEqual(opsiSemester([{ disahkan: '2026-03-05' }], kini),
    [{ ts: 2027, sm: 'Ganjil' }, { ts: 2026, sm: 'Genap' }]);
  assert.deepEqual(opsiSemester([], kini), [kini]);
  assert.equal(urutSemester({ ts: 2027, sm: 'Genap' }) - urutSemester({ ts: 2027, sm: 'Ganjil' }), 1);
});
