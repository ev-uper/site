// Bukti modul operasional 193-200 di draf LED (pemilik 2026-11-27).
import test from 'node:test';
import assert from 'node:assert/strict';
import { tabelModul, rentangTS } from '../../site/led-modul.js';
import { tabelPenjelas } from '../../site/led-isi.js';

const TS = 2026;
const modul = {
  masukanRekap: { per_jenis: [{ jenis: 'pengaduan', masuk: 2, selesai: 1, proses: 1, rerata_hari: 3.5 }],
    tindakan: [{ tanggal: '2026-08-01', jenis: 'pengaduan', kategori: 'fasilitas', tindak: 'AC diganti' }] },
  nilaiRekap: { n: 3, rerata: 4.33, per_jenis: [{ jenis: 'surat', n: 3, rerata: 4.33 }] },
  sdm: [{ jenis: 'pelatihan', tahun_target: 2026, status: 'selesai' }, { jenis: 'pelatihan', tahun_target: 2020, status: 'selesai' }],
  ujian: { kelas: [{ id: 1, tahun_akademik: '2025/2026', semester: 'Ganjil', kurikulum: 'K26', kode_mk: 'S1' }],
    ujian: [{ kelas_id: 1, jenis: 'uts', pengawas: ['d'] }], validasi: [{ tahun_akademik: '2025/2026', semester: 'Ganjil', asesmen: 'UTS', status: 'layak', riwayat: [] }] },
  lab: { lab: [{ id: 1, nama: 'Bahan' }], alat: [{ id: 1, laboratorium_id: 1, nama: 'UTM', jumlah: 2, kondisi: 'baik' }],
    perawatan: [{ alat_id: 1, tanggal: '2025-10-01', jenis: 'perawatan' }, { alat_id: 1, tanggal: '2022-01-01', jenis: 'perawatan' }],
    induksi: [{ laboratorium_id: 1, tanggal: '2026-02-01', peserta_nim: ['1', '2'], jumlah_lain: 1 }], pinjam: [] },
  pemangku: { pemangku: [{ id: 1, nama: 'Ir. Rahasia', kategori: 'industri', anggota_forum: true, aktif: true }],
    masukan: [{ tanggal: '2026-03-01', pemangku_id: 1, topik: 'kurikulum', isi: 'Tambah BIM', status: 'diadopsi', tindak_lanjut: 'RPS 41406' },
      { tanggal: '2026-04-01', sumber_kategori: 'alumni', topik: 'vmts', isi: 'Energi', status: 'diadopsi', tindak_lanjut: 'Misi direvisi' },
      { tanggal: '2019-01-01', pemangku_id: 1, topik: 'kurikulum', isi: 'Lama', status: 'baru' }] },
};
const X = { modul };
const judul = no => tabelModul(no, X, TS).map(t => t.judul);
const baris = (no, i = 0) => tabelModul(no, X, TS)[i].baris.slice(1).map(r => r.join('|'));

test('rentang TS-2 s.d. TS = 1 Sep TS-3 s.d. 31 Agu TS', () => {
  assert.deepEqual(rentangTS(2026), { dari: '2023-09-01', sampai: '2026-08-31' });
});

test('butir 2, 12, 58: forum dan masukan pemangku dalam periode, tanpa nama orang', () => {
  assert.deepEqual(judul('2'), ['Anggota forum pemangku kepentingan', 'Masukan pemangku tentang VMTS yang diadopsi']);
  assert.deepEqual(baris('2', 1), ['1|2026-04-01|Alumni|VMTS|Energi|Misi direvisi']);
  assert.deepEqual(baris('12', 0), ['1|2026|Kurikulum|1|1|0|0']);
  assert.deepEqual(baris('58', 0), ['1|Industri|1', '2|Alumni|1']);
  assert.ok(!JSON.stringify(['2', '12', '58'].map(n => tabelModul(n, X, TS))).includes('Ir. Rahasia'));
});

test('butir 4 dan 57: rekap publik pengaduan dan nilai layanan', () => {
  assert.deepEqual(baris('4', 0), ['1|Pengaduan|2|1|1|3,5']);
  assert.deepEqual(baris('4', 1), ['1|2026-08-01|Pengaduan|AC diganti']);
  assert.deepEqual(baris('57', 0), ['1|Surat|3|4,33', '2|Semua layanan|3|4,33']);
});

test('butir 5, 16/55, 38, 39: SDM, validasi soal, lab, induksi dalam periode', () => {
  assert.deepEqual(baris('5', 0), ['1|2026|Pelatihan|1|1|0|100%']);
  assert.deepEqual(baris('16', 0), ['1|Ganjil 2025/2026|1|1 dari 1|0 dari 1|0|1 / 0 dari 1']);
  assert.deepEqual(baris('55', 0), baris('16', 0));
  assert.deepEqual(baris('38', 0), ['1|Bahan|1|2|100%|—|1']);
  assert.deepEqual(baris('39', 0), ['1|Bahan|1|3']);
});

test('butir 4: surat dan SK per tahun akademik; butir 38: asisten dan layanan karier (201-202, pemilik 2026-11-28)', () => {
  const M = { ...modul,
    surat: { jenis: [{ kode: 'sk', nama: 'SK prodi' }], surat: [
      { jenis: 'sk', status: 'disahkan', tanggal: '2026-02-10', kode_verifikasi: 'k1' }, { jenis: 'sk', status: 'arsip', tanggal: '2025-10-01' },
      { jenis: 'sk', status: 'dibatalkan', tanggal: '2026-03-01', kode_verifikasi: 'k2' }, { jenis: 'sk', status: 'draf', tanggal: null },
      { jenis: 'sk', status: 'disahkan', tanggal: '2022-01-01', kode_verifikasi: 'k3' }] },
    rekrutmen: [{ jenis: 'praktikum', tahun_akademik: '2025/2026', kuota: 2, status: 'tutup', sk_surat_id: 5, lamaran: [{ status: 'diterima' }, { status: 'ditolak' }] },
      { jenis: 'praktikum', tahun_akademik: '2025/2026', kuota: 1, status: 'draf', lamaran: [] },
      { jenis: 'mk', tahun_akademik: '2019/2020', kuota: 1, status: 'selesai', lamaran: [{ status: 'diterima' }] }],
    lowongan: [{ jenis: 'kerja', sumber: 'alumni', status: 'tayang', tayang_pada: '2026-09-02T03:00:00Z' }, { jenis: 'kerja', sumber: 'mitra', status: 'tutup', tayang_pada: '2026-03-01T03:00:00Z' },
      { jenis: 'magang', sumber: 'alumni', status: 'ditolak', tayang_pada: null }, { jenis: 'magang', sumber: 'dosen', status: 'tutup', tayang_pada: '2026-04-01T03:00:00Z' }] };
  const X2 = { modul: M };
  const t4 = tabelModul('4', X2, TS);
  assert.deepEqual(t4.map(t => t.judul).slice(-1), ['Surat dan SK program studi']);
  assert.deepEqual(t4.at(-1).baris.slice(1).map(r => r.join('|')), ['1|2025/2026|SK prodi|2|1|1']);
  const t38 = tabelModul('38', X2, TS);
  assert.deepEqual(t38.map(t => t.judul), ['Inventaris dan perawatan alat laboratorium', 'Rekrutmen asisten praktikum dan mata kuliah', 'Layanan karier: lowongan kerja dan magang']);
  assert.deepEqual(t38[1].baris.slice(1).map(r => r.join('|')), ['1|2025/2026|Asisten praktikum|1|2|2|1|1 dari 1']);
  // 2026-09-02 di luar TS 2026 (s.d. 31 Agustus 2026); ditolak tidak dihitung.
  assert.deepEqual(t38[2].baris.slice(1).map(r => r.join('|')), ['1|2025/2026|Kerja|1|1|0|0', '2|2025/2026|Magang|1|0|0|1']);
});

test('tanpa data modul: tidak ada tabel; tabel lama butir 16 tetap ada bersama tabel modul', () => {
  for (const no of ['2', '4', '5', '12', '16', '38', '39', '55', '57', '58']) assert.deepEqual(tabelModul(no, {}, TS), [], no);
  const C = { ts: TS, daftar: { ...X, rekapEval: [{ tahun_akademik: '2025/2026', semester: 'Ganjil', jumlah: 4, ber_edom: 4, rerata_edom: 3.5,
    di_bawah_ambang: 0, bawah_bertindak: 0, rps_terisi: 4, tindak: 0, tindak_selesai: 0 }] } };
  assert.deepEqual(tabelPenjelas('16', C).map(t => t.judul), ['Evaluasi pembelajaran per semester', 'Validasi soal ujian per semester']);
});
