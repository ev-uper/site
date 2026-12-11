// Mutu survei (pemilik 2026-11-27): site/survei-mutu.js target responden dan uji instrumen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { targetResponden, persenRespons, kerjasamaBerlaku, cronbachAlpha, pearson, kategoriAlpha, ujiInstrumen,
  htmlMutuSurvei, ambilSemua } from '../../site/survei-mutu.js';

const hari = '2026-12-01';
const data = {
  mahasiswa: [{ status: 'aktif' }, { status: 'aktif' }, { status: 'tidak_aktif' },
    { status: 'lulus', lulus_periode: '2026-08' }, { status: 'lulus', lulus_periode: '2025-08' }],
  dosen: [{ peran: 'dosen', aktif: true }, { peran: 'admin', dtps: true }, { peran: 'admin', dtps: false },   // admin bukan dosen
    { peran: 'pimpinan', dtps: false }, { peran: 'dosen', aktif: false },
    { peran: 'dosen', tugas_belajar: 'S3', tugas_belajar_mulai: '2025-09-01', tugas_belajar_selesai: '2029-08-31' },
    { peran: 'dosen', tugas_belajar: 'S3', tugas_belajar_mulai: '2027-01-01' }],                             // belum mulai TB
  tendik: [{ aktif: true, status_kerja: 'tetap' }, { aktif: true, status_kerja: 'kontrak' }, { aktif: true, status_kerja: 'magang' },
    { aktif: false, status_kerja: 'tetap' }],
  kerjasama: [{ mitra: 'PT Satu', tanggal_mulai: '2025-01-01', tanggal_selesai: '2027-12-31' },
    { mitra: 'PT  satu', tahun_mulai: 2024 },                     // nama sama (huruf/spasi beda): dihitung sekali
    { mitra: 'PT Dua', tahun_mulai: 2020, tahun_selesai: 2025 },  // sudah berakhir
    { mitra: 'PT Tiga', tanggal_mulai: '2027-02-01' }],           // belum mulai
};

test('targetResponden: aturan per kelompok', () => {
  const g = k => targetResponden(k, data, { tahunTs: 2027, hari }).target;
  assert.equal(g('mahasiswa'), 2);
  assert.equal(g('alumni'), 1);           // lulusan 2026 untuk TS 2026/2027
  assert.equal(g('dosen'), 3);            // dosen aktif, admin DTPS, dosen yang TB-nya belum mulai
  assert.equal(g('tendik'), 2);
  assert.equal(g('mitra'), 1);
  assert.match(targetResponden('alumni', data, { tahunTs: 2027, hari }).aturan, /2026/);
  const p = targetResponden('pengguna', data, { tahunTs: 2027, hari });
  assert.equal(p.target, null); assert.equal(p.catatan, '');
});

test('targetResponden: data tidak terbaca atau kosong memberi catatan, bukan angka', () => {
  const a = targetResponden('tendik', { tendik: null }, { tahunTs: 2027, hari });
  assert.equal(a.target, null); assert.match(a.catatan, /hanya terbaca admin/);
  const b = targetResponden('mahasiswa', { mahasiswa: [] }, { tahunTs: 2027, hari });
  assert.equal(b.target, null); assert.match(b.catatan, /belum ada mahasiswa aktif/);
});

test('kerjasamaBerlaku dan persenRespons', () => {
  assert.equal(kerjasamaBerlaku({ tahun_mulai: 2026, tahun_selesai: 2026 }, '2026-12-31'), true);
  assert.equal(kerjasamaBerlaku({ tanggal_selesai: '2026-11-30' }, hari), false);
  assert.equal(persenRespons(14, 17), 82.35);
  assert.equal(persenRespons(3, null), null);
});

test('cronbachAlpha, pearson, kategori', () => {
  assert.equal(cronbachAlpha([[1, 2], [2, 3], [3, 4]]), 1);
  assert.equal(cronbachAlpha([[1, 1], [2, 3], [3, 2]]), 0.67);   // 2 x (1 - 2/3)
  assert.equal(cronbachAlpha([[1, 1], [2, 2]]), null);           // < 3 responden
  assert.equal(cronbachAlpha([[2, 2], [2, 2], [2, 2]]), null);   // seragam
  assert.equal(pearson([1, 2, 3], [2, 4, 6]), 1);
  assert.equal(pearson([1, 1, 1], [2, 4, 6]), null);
  assert.deepEqual([0.95, 0.85, 0.75, 0.65, 0.55, 0.3].map(kategoriAlpha),
    ['sangat baik', 'baik', 'dapat diterima', 'meragukan', 'lemah', 'tidak dapat diterima']);
});

test('ujiInstrumen: kelompok skala per aspek, CPL per sisi, butir bersyarat tidak ikut, butir seragam ditandai', () => {
  const pq = [
    { id: 'a1', aspek: 'layanan', jenis: 'skala', teks: 'A1' }, { id: 'a2', aspek: 'layanan', jenis: 'skala', teks: 'A2' },
    { id: 'b1', aspek: 'sarana', jenis: 'skala', teks: 'B1' }, { id: 'b2', aspek: 'sarana', jenis: 'skala', teks: 'B2' },
    { id: 'x', aspek: 'sarana', jenis: 'skala', teks: 'X', syarat: { q: 's', nilai: ['ya'] } },
    { id: 'c1', jenis: 'pilihan', cpl: '1', cpl_sisi: 'kuasai', teks: 'C1' }, { id: 'c2', jenis: 'pilihan', cpl: '2', cpl_sisi: 'kuasai', teks: 'C2' },
    { id: 'c3', jenis: 'pilihan', cpl: '1', cpl_sisi: 'penting', teks: 'C3' }];      // satu butir: tidak diuji
  const rows = [
    { jawaban: { a1: 1, a2: 1, b1: 1, b2: 2, c1: '2', c2: '3' } }, { jawaban: { a1: 2, a2: 3, b1: 2, b2: 2, c1: '3', c2: '4' } },
    { jawaban: { a1: 3, a2: 2, b1: 4, b2: 2, c1: '4', c2: '5' } }, { jawaban: { a1: 4, a2: 4 } }];   // baris 4 tidak lengkap
  const u = ujiInstrumen(pq, rows, a => a.toUpperCase());
  assert.deepEqual(u.kelompok.map(g => [g.kunci, g.k, g.n]), [['skala', 4, 3], ['cpl_kuasai', 2, 3]]);
  assert.deepEqual(u.kelompok[0].aspek.map(a => [a.label, a.alpha]), [['LAYANAN', 0.67], ['SARANA', 0]]);   // b2 seragam: ragam total = ragam b1, alpha 0
  assert.equal(u.kelompok[1].alpha, 1);
  assert.equal(u.butir.find(b => b.id === 'b2').status, 'seragam');
  assert.ok(!u.butir.some(b => b.id === 'x'));
});

test('htmlMutuSurvei: respons dengan dan tanpa target', () => {
  const kosong = { kelompok: [], butir: [] };
  assert.match(htmlMutuSurvei({ n: 14, target: 17, aturan: 'dosen aktif' }, kosong), /14 dari 17 responden \(82,35%\)/);
  assert.match(htmlMutuSurvei({ n: 5, target: null, aturan: 'x', catatan: 'data tendik hanya terbaca admin' }, kosong),
    /Target tidak dihitung: data tendik hanya terbaca admin/);
});

test('ambilSemua: halaman 1000 baris, sesudah halaman pertama 4 sekaligus; urutan dan jumlah utuh (2026-12-03)', async () => {
  for (const total of [0, 999, 1000, 4359, 5000, 9001]) {
    const rows = Array.from({ length: total }, (_, i) => i), minta = [];
    const buat = () => ({ range: async (a, b) => { minta.push(a); return { data: rows.slice(a, b + 1), error: null }; } });
    const out = await ambilSemua(buat);
    assert.deepEqual(out, rows, `total ${total}`);
    // 4359 baris: 1 + 4 permintaan (2 gelombang), bukan 5 berurutan.
    if (total === 4359) assert.deepEqual(minta, [0, 1000, 2000, 3000, 4000]);
    if (total === 999) assert.deepEqual(minta, [0]);
  }
  await assert.rejects(ambilSemua(() => ({ range: async () => ({ data: null, error: { message: 'izin ditolak' } }) })), /izin ditolak/);
});
