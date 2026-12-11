// Laporan kinerja tahunan (owner 2026-11-11; expanded + public version 2026-11-27): one block model -> Word XML and HTML.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isiLaporan, susunLaporan, htmlDariBlok, tsDari, pilihanTS, pilihanTahun } from '../../site/laporan-tahunan.js';
import { lengkapiCPL } from '../../site/survei-kepuasan.js';

const D = { prodi: 'Teknik Contoh', institusi: 'Universitas Contoh', dtps: { jumlah: 10, doktor: 7 },
  publikasi: [{ tahun_ts: 2026, judul: 'A & B', indeksasi: 'scopus_q1', sdgs: [6], penulis: [{ nama: 'Adi' }] }],
  kegiatan: [{ tahun_ts: 2026, judul: 'PkM desa', kategori: 'pkm', sdgs: [11], penulis: [] }], luaran_dosen: [],
  prestasi: [{ kegiatan: 'Lomba Jembatan', penyelenggara: 'ITB', tingkat: 'nasional', capaian: 'Juara 1', tahun: 2026, bulan: 5, mahasiswa: ['Budi'] },
    { kegiatan: 'Lomba Lain', tingkat: 'nasional', tahun: 2026, bulan: 10, mahasiswa: ['Cici'] }],        // TS 2027
  kabar: [{ judul: 'Kuliah tamu', tanggal: '2025-11-16', jenis: 'kuliah_tamu', tempat: 'Auditorium' },
    { judul: 'Survei lapangan', tanggal: '2026-09-02', jenis: 'kunjungan' }],                             // TS 2027
  tracer: [{ tahun_lulus: 2025, lulusan: 66, terlacak: 36, waktu_tunggu_bulan: 3.48, wt_kurang_3: 12, wt_3_18: 15, wt_lebih_18: 0 }],
  akreditasi: { ta: [{ tahun_ts: 2026, mahasiswa_aktif: 205 }], kohort: [{ tahun_masuk: 2025, masuk: 53, lulus: 0 },
    { tahun_masuk: 2021, masuk: 60, lulus: 40, lulus_3_5_sd_4_5: 30, lulus_4_5_sd_5_5: 8, lulus_5_5_sd_6_5: 2 }],
    kepuasan: [{ tahun_ts: 2026, aspek: 'etika', sangat_baik: 55.56, baik: 44.44, cukup: 0, kurang: 0 }] } };
// Rekap terbit (130): pertanyaan tanpa kunci cpl/cpl_sisi.
const survei = [{ tahun_ts: 2026, kelompok: 'mitra', judul: 'Survei mitra 2026', n: 4,
  pertanyaan: [{ id: 'q1', aspek: 'kerja_sama', teks: 'Manfaat', jenis: 'skala' },
    { id: 'cpl_01_p', aspek: 'cpl_penting', teks: 'CPL-01: Merancang', jenis: 'pilihan' },
    { id: 'cpl_01_k', aspek: 'cpl_kuasai', teks: 'CPL-01: Merancang', jenis: 'pilihan' }],
  hitung: { q1: [0, 2, 1, 1] }, opsi: { cpl_01_p: { 5: 4 }, cpl_01_k: { 3: 2, 4: 2 } } }];
const ADMIN = { D, ts: 2026, NA: 300, status: 'Baik', survei,
  iku: [{ jenis: 'iku', nama: 'Publikasi per DTPS', tahun_ts: 2026, arah: 'minimal', target: 1, sumber: 'publikasi_per_dtps' }],
  langkah: [{ no: '38', n: 1, label: 'Daftar alat', pihak: 'Prodi', naik: 8 }],
  temuan: [{ tahun_ts: 2026, uraian: 'Survei mitra rendah', kategori: 'peluang', pj_nama: 'GKM', tenggat: '2026-08-01', status: 'selesai' }] };

test('admin: all sections, escaping, automatic IKU and SDGs', () => {
  const x = isiLaporan(ADMIN);
  for (const j of ['1. Ringkasan kinerja', '2. Mahasiswa dan lulusan', '3. Prestasi mahasiswa', '4. Kepuasan pemangku kepentingan',
    '5. Kesenjangan capaian pembelajaran lulusan', '6. Capaian IKU dan IKT', '7. Kontribusi pada SDGs', '8. Kegiatan program studi',
    '9. Publikasi', '10. Penelitian dan pengabdian', '11. Kesiapan akreditasi', '12. Catatan dan tindak lanjut']) assert.ok(x.includes(j), j);
  assert.ok(x.includes('A &amp; B') && !x.includes('A & B'));          // XML-escaped
  assert.ok(x.includes('Publikasi per DTPS (otomatis)') && x.includes('>0,1<'));   // 1 publication / 10 DTPS
  assert.ok(x.includes('2 dari 2 karya TS 2025/2026 terkait SDGs'));
  assert.ok(x.includes('Clean Water and Sanitation'));
  assert.ok(x.includes('Survei mitra rendah') && x.includes('1 selesai'));
});

test('new sections: students, tracer, prestasi and kabar by TS, satisfaction, CPL gap from a published snapshot', () => {
  const b = susunLaporan(ADMIN), rows = b.filter(x => x.tabel).flatMap(x => x.tabel).map(r => r.join('|'));
  assert.ok(rows.includes('Mahasiswa aktif|205|'));
  assert.ok(rows.some(r => r.startsWith('Mahasiswa baru|53|angkatan 2025')));
  assert.ok(rows.includes('2021|60|40|30|8|2'));
  assert.ok(rows.includes('Terlacak|36 (54,55%)'));
  assert.ok(rows.some(r => r.startsWith('Lomba Jembatan — ITB|Nasional|Juara 1|Budi')));
  assert.ok(!rows.some(r => r.includes('Lomba Lain')));               // Oktober 2026 = TS 2026/2027
  assert.ok(rows.some(r => r.startsWith('16 Nov 2025|Kuliah tamu|Kuliah tamu')) && !rows.some(r => r.includes('Survei lapangan')));
  assert.ok(rows.includes('Mitra kerja sama|Survei mitra 2026|4|2,75|50%'));
  assert.ok(rows.includes('CPL-01|Mitra kerja sama|5|3,5|1,5|ya'));
  assert.ok(rows.includes('Etika|55,56%|44,44%|0%|0%'));
  assert.ok(b.some(x => x.p && /Mitra kerja sama, .*% puas 50/.test(x.p)));     // aspect under threshold
});

test('public version: no IKU, accreditation estimate, or internal findings', () => {
  const b = susunLaporan(ADMIN, { publik: true }), judul = b.filter(x => x.h === 1).map(x => x.t);
  assert.deepEqual(judul, ['1. Ringkasan kinerja', '2. Mahasiswa dan lulusan', '3. Prestasi mahasiswa', '4. Kepuasan pemangku kepentingan',
    '5. Kesenjangan capaian pembelajaran lulusan (CPL)', '6. Kontribusi pada SDGs', '7. Kegiatan program studi', '8. Publikasi',
    '9. Penelitian dan pengabdian kepada masyarakat']);
  const s = JSON.stringify(b);
  assert.ok(!s.includes('Publikasi per DTPS') && !s.includes('Survei mitra rendah') && !s.includes('nilai akreditasi'));
  const h = htmlDariBlok(b);
  assert.ok(h.includes('<h2>1. Ringkasan kinerja</h2>') && h.includes('A &amp; B') && !h.includes('LAPORAN KINERJA'));
});

test('IKU not readable (non-admin) -> note instead of table', () => {
  assert.ok(isiLaporan({ D, ts: 2026, iku: null }).includes('hanya terbaca oleh admin'));
});

test('helpers: tsDari, pilihanTS, lengkapiCPL', () => {
  assert.equal(tsDari(2026, 8), 2026); assert.equal(tsDari(2026, 9), 2027); assert.equal(tsDari(2026, null), 2026);
  const ops = pilihanTS({ publikasi: [{ tahun_ts: 2027 }] }, new Date('2026-11-27T03:00:00Z'));
  assert.deepEqual(ops.map(o => o.ts), [2027, 2026, 2025, 2024, 2023]);
  assert.equal(ops[0].label, '2026/2027 (berjalan)');
  const q = lengkapiCPL([{ id: 'x', aspek: 'cpl_kuasai', teks: 'CPL-S2: Etika' }, { id: 'y', aspek: 'etika', teks: 'CPL-1: x' }]);
  assert.deepEqual([q[0].cpl, q[0].cpl_sisi, q[1].cpl], ['S2', 'kuasai', undefined]);
});

test('calendar year: items by calendar year, per-TS data labelled with the TS ending that year', () => {
  const b = susunLaporan({ ...ADMIN, ts: 2026 }, { publik: true, kalender: true });
  const rows = b.filter(x => x.tabel).flatMap(x => x.tabel).map(r => r.join('|'));
  assert.equal(b[0].sampul[2], 'Tahun 2026 (1 Januari – 31 Desember)');
  assert.ok(rows.includes('Aspek|Tahun 2026|Keterangan') && rows.includes('Mahasiswa aktif|205|TS 2025/2026'));
  assert.ok(rows.some(r => r.includes('Lomba Jembatan')) && rows.some(r => r.includes('Lomba Lain')));      // Mei dan Okt 2026
  assert.ok(rows.some(r => r.includes('Survei lapangan')) && !rows.some(r => r.includes('Kuliah tamu')));   // kabar 2026-09-02 saja
  assert.ok(b.some(x => x.h === 2 && x.t === 'Kepuasan pengguna lulusan (Tabel 6.g.2), TS 2025/2026'));
  assert.ok(b.some(x => x.p && x.p.startsWith('2 prestasi pada tahun 2026')));
  assert.deepEqual(pilihanTahun({ publikasi: [{ tahun: 2026 }] }, new Date('2026-11-27T03:00:00Z')).map(o => o.label),
    ['2026 (berjalan)', '2025', '2024', '2023', '2022']);
});

test('EDOM (admin only): academic year = Ganjil + Genap TS; calendar year = Genap TS + Ganjil TS+1', () => {
  const _edom = [{ tahun_akademik: '2025/2026', semester: 'Ganjil', jumlah: 40, ber_edom: 38, rerata_edom: 3.41, di_bawah_ambang: 2, bawah_bertindak: 1, rps_terisi: 30 },
    { tahun_akademik: '2025/2026', semester: 'Genap', jumlah: 42, ber_edom: 40, rerata_edom: 3.5, di_bawah_ambang: 1, bawah_bertindak: 1, rps_terisi: 35 },
    { tahun_akademik: '2026/2027', semester: 'Ganjil', jumlah: 45, ber_edom: 0, rerata_edom: null, di_bawah_ambang: 0, bawah_bertindak: 0, rps_terisi: 0 }];
  const C = { ...ADMIN, D: { ...D, _edom } };
  const sem = b => b.filter(x => x.tabel && x.tabel[0][0] === 'Semester').flatMap(x => x.tabel.slice(1).map(r => r[0]));
  assert.deepEqual(sem(susunLaporan(C)), ['Ganjil 2025/2026', 'Genap 2025/2026']);
  assert.deepEqual(sem(susunLaporan(C, { kalender: true })), ['Genap 2025/2026', 'Ganjil 2026/2027']);
  assert.ok(susunLaporan(C).some(x => x.tabel && x.tabel.some(r => r.join('|') === 'Ganjil 2025/2026|38|3,41|2|1|30 dari 40')));
  assert.ok(!JSON.stringify(susunLaporan(C, { publik: true })).includes('EDOM'));
});

test('Ujian dan validasi soal (195, admin only): periode sama dengan EDOM, tanpa nama dosen', () => {
  const r = (ta, sm, mk, uts, uas) => ({ tahun_akademik: ta, semester: sm, mk, kelas: mk + 2, terjadwal: { uts: mk, uas: mk + 1 },
    layak: { uts, uas }, menunggu: 1, revisi: 0, pernahRevisi: 2, tugasAwas: 12, pengawas: 6, bebanAwas: new Map([['d1', 2]]) });
  const _ujian = [r('2025/2026', 'Ganjil', 20, 18, 15), r('2025/2026', 'Genap', 22, 20, 0), r('2026/2027', 'Ganjil', 21, 5, 0)];
  const C = { ...ADMIN, D: { ...D, _ujian } };
  const baris = (b, judul) => b.filter(x => x.tabel && x.tabel[0][1] === 'MK ditawarkan').flatMap(x => x.tabel.slice(1).map(y => y.join('|')));
  assert.deepEqual(baris(susunLaporan(C)), ['Ganjil 2025/2026|20|18 dari 20|15 dari 20|2|20 / 21 dari 22|12 (6 dosen)',
    'Genap 2025/2026|22|20 dari 22|0 dari 22|2|22 / 23 dari 24|12 (6 dosen)']);
  assert.deepEqual(baris(susunLaporan(C, { kalender: true })).map(x => x.split('|')[0]), ['Genap 2025/2026', 'Ganjil 2026/2027']);
  assert.ok(!JSON.stringify(susunLaporan(C, { publik: true })).includes('validasi soal'));
  assert.ok(!JSON.stringify(susunLaporan(C)).includes('d1'));
});

test('Pengembangan dosen dan tendik (198, admin only): target tahun laporan per jenis, tanpa nama', () => {
  const _sdm = [{ jenis: 'pelatihan', tahun_target: 2026, status: 'selesai' }, { jenis: 'pelatihan', tahun_target: 2026, status: 'rencana' },
    { jenis: 'studi_lanjut', tahun_target: 2026, status: 'berjalan' }, { jenis: 'sertifikasi', tahun_target: 2025, status: 'selesai' }];
  const C = { ...ADMIN, D: { ...D, _sdm } };
  const t = susunLaporan(C).find(x => x.tabel && x.tabel[0][0] === 'Jenis' && x.tabel[0][1] === 'Target');
  assert.deepEqual(t.tabel.slice(1).map(r => r.join('|')), ['Studi lanjut|1|0|1|0|0%', 'Pelatihan|2|1|0|0|50%']);
  assert.ok(!JSON.stringify(susunLaporan(C, { publik: true })).includes('Pengembangan dosen'));
});

test('Laboratorium (199, admin only): rekap per lab tahun laporan', () => {
  const _lab = { lab: [{ id: 1, nama: 'Bahan' }], alat: [{ id: 1, laboratorium_id: 1, nama: 'UTM', jumlah: 2, kondisi: 'baik' }],
    perawatan: [{ alat_id: 1, tanggal: '2026-03-01', jenis: 'perawatan' }, { alat_id: 1, tanggal: '2025-03-01', jenis: 'perawatan' }],
    induksi: [{ laboratorium_id: 1, tanggal: '2026-09-05', peserta_nim: ['1', '2'], jumlah_lain: 0 }], pinjam: [] };
  const C = { ...ADMIN, D: { ...D, _lab } };
  const t = susunLaporan(C).find(x => x.tabel && x.tabel[0][0] === 'Laboratorium');
  assert.deepEqual(t.tabel[1], ['Bahan', '1', '2', '100%', '–', '1', '1', '2']);
  assert.ok(!JSON.stringify(susunLaporan(C, { publik: true })).includes('induksi K3'));
});

test('Surat/SK (201) dan karier/asisten (202), admin only: tahun laporan, tanpa nama pelamar', () => {
  const _surat = { jenis: [{ kode: 'sk', nama: 'SK prodi' }], surat: [{ jenis: 'sk', status: 'disahkan', tanggal: '2026-02-01' },
    { jenis: 'sk', status: 'arsip', tanggal: '2026-01-05' }, { jenis: 'sk', status: 'dibatalkan', tanggal: '2026-03-01' },
    { jenis: 'sk', status: 'draf', tanggal: null }, { jenis: 'sk', status: 'disahkan', tanggal: '2025-12-31' }] };
  const _karier = { lowongan: [{ jenis: 'kerja', sumber: 'alumni', status: 'tayang', tayang_pada: '2026-05-01T00:00:00Z' },
      { jenis: 'kerja', sumber: 'mitra', status: 'ditolak', tayang_pada: '2026-05-01T00:00:00Z' }, { jenis: 'magang', sumber: 'mitra', status: 'tutup', tayang_pada: '2025-05-01T00:00:00Z' }],
    rekrutmen: [{ judul: 'Praktikum Bahan', jenis: 'praktikum', tahun_akademik: '2025/2026', semester: 'Genap', kuota: 2, status: 'tutup', buka: '2026-01-10',
      sk_surat_id: 3, lamaran: [{ status: 'diterima' }, { status: 'ditolak' }] }, { judul: 'Draf', jenis: 'mk', status: 'draf', buka: '2026-02-01', lamaran: [] }] };
  const C = { ...ADMIN, D: { ...D, _surat, _karier } };
  const b = susunLaporan(C);
  assert.deepEqual(b.find(x => x.tabel && x.tabel[0][0] === 'Jenis' && x.tabel[0][2] === 'Bertanda tangan elektronik (QR)').tabel.slice(1), [['SK prodi', '2', '1', '1']]);
  assert.deepEqual(b.find(x => x.tabel && x.tabel[0][0] === 'Lowongan').tabel.slice(1), [['Kerja', '1', '0', '1', '0']]);
  assert.deepEqual(b.find(x => x.tabel && x.tabel[0][0] === 'Rekrutmen').tabel.slice(1), [['Asisten praktikum: Praktikum Bahan', 'Genap 2025/2026', '2', '2', '1', 'ada']]);
  const pub = JSON.stringify(susunLaporan(C, { publik: true }));
  assert.ok(!pub.includes('Surat dan SK program studi') && !pub.includes('rekrutmen asisten'));
});

test('Masukan pemangku (200, admin only): tahun laporan, sumber per kategori, tanpa nama orang', () => {
  const _pemangku = { pemangku: [{ id: 1, nama: 'Ir. Rahasia', kategori: 'industri', anggota_forum: true, aktif: true }],
    masukan: [{ tanggal: '2026-04-01', pemangku_id: 1, topik: 'kurikulum', isi: 'Tambah BIM', status: 'diadopsi', tindak_lanjut: 'RPS 41406' },
      { tanggal: '2026-06-01', sumber_kategori: 'alumni', topik: 'kurikulum', isi: 'Magang', status: 'baru' },
      { tanggal: '2025-06-01', pemangku_id: 1, topik: 'cpl', isi: 'Lama', status: 'baru' }] };
  const C = { ...ADMIN, D: { ...D, _pemangku } };
  const b = susunLaporan(C), j = JSON.stringify(b);
  const t = b.find(x => x.tabel && x.tabel[0][0] === 'Topik' && x.tabel[0][1] === 'Masuk');
  assert.deepEqual(t.tabel.slice(1), [['Kurikulum', '2', '1', '0', '1']]);
  assert.ok(j.includes('Industri 1') && j.includes('Alumni 1') && j.includes('RPS 41406'));
  assert.ok(!j.includes('Ir. Rahasia'));
  assert.ok(!JSON.stringify(susunLaporan(C, { publik: true })).includes('Masukan pemangku kepentingan'));
});
