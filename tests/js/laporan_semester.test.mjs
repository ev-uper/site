// Laporan akhir semester pembelajaran (pemilik 2026-11-29, "kerjakan nomor 3").
import test from 'node:test';
import assert from 'node:assert/strict';
import { bahanLaporan, isiLaporanSemester, namaBerkasLaporan, isiSimpan, opsiDariIsi, urlVerifikasiLaporan, tugasLaporan, HARI_INGAT_LAPORAN, tanggalWib }
  from '../../site/laporan-semester.js';
import { pantauanSemester } from '../../site/pantauan-semester.js';

const TA = '2026/2027', SM = 'Ganjil';
const kalender = [{ semester: 'Ganjil 2026/2027', kategori: 'perkuliahan', mulai: '2026-09-07', selesai: '2026-12-18' }];
const kelas = [
  { id: 1, tahun_akademik: TA, semester: SM, kurikulum: 'K26', kode_mk: 'TC101', kelas: 'CV1A', kelas_dosen: [{ dosen_id: 'd1', peran: 'koordinator' }] },
  { id: 2, tahun_akademik: TA, semester: SM, kurikulum: 'K26', kode_mk: 'TC102', kelas: 'CV3', kelas_dosen: [{ dosen_id: 'd2', peran: 'koordinator' }] },
];
const nama = id => ({ d1: 'Dosen Satu', d2: 'Dosen Dua' }[id] || '?');
const pantauan = hariIni => pantauanSemester({ ta: TA, sm: SM, hariIni, kelas, kalender, libur: [], sah: [],
  jadwal: [{ kelas_id: 1, hari: 1, mulai: '07:30', selesai: '09:10' }], mk: [{ kurikulum: 'K26', kode: 'TC101', nama: 'Statika <dasar>' }],
  rps: [{ kurikulum: 'K26', kode_mk: 'TC101', status: 'disahkan', sah: { rps: {} } }], rencana: () => 14,
  jurnal: Array.from({ length: 14 }, (_, i) => ({ kelas_id: 1, tanggal: '2026-09-07' })),
  cpl: [{ tahun_akademik: TA, semester: SM, kode_mk: 'TC101', kelas: 'CV1A', nilai: true }],
  evaluasi: [{ tahun_akademik: TA, semester: SM, kode_mk: 'TC101', refleksi: true }], nama });
const evaluasi = [
  { id: 10, tahun_akademik: TA, semester: SM, kode_mk: 'TC101', nama_mk: 'Statika', dosen_id: 'd1', edom: 3.5, rps_sesuai: 'sesuai' },
  { id: 11, tahun_akademik: TA, semester: SM, kode_mk: 'TC102', nama_mk: 'Hidrologi', dosen_id: 'd2', edom: 2.5, rps_sesuai: null },
  { id: 12, tahun_akademik: TA, semester: 'Genap', kode_mk: 'TC102', dosen_id: 'd2', edom: 1 },
];
const ringkasanCpl = { kelas: [
  { term: '2026/2027 Ganjil', course_code: 'tc101', class_name: 'CV1A', cpl: 'CPL1', status: 'TERCAPAI', share: 0.8 },
  { term: '2026/2027 Ganjil', course_code: 'TC102', class_name: 'CV3', cpl: 'CPL2', status: 'BELUM', share: 0.4 },
  { term: '2025/2026 Genap', course_code: 'TC102', class_name: 'CV3', cpl: 'CPL9', status: 'BELUM' }] };
const bahan = (lain = {}) => ({ ta: TA, sm: SM, pantauan: pantauan('2026-12-20'), evaluasi, tindak: [{ evaluasi_id: 11, status: 'proses' }],
  ringkasanCpl, ambang: 3, namaDosen: nama, ...lain });

test('bahanLaporan: evaluasi semester itu saja, alasan tindak lanjut, CPL belum tercapai per MK', () => {
  const b = bahanLaporan(bahan());
  assert.equal(b.evaluasi.length, 2);
  assert.deepEqual(b.evaluasi.map(x => [x.e.kode_mk, x.nama, x.s.tl]), [['TC101', 'Dosen Satu', 'tidak_perlu'], ['TC102', 'Dosen Dua', 'proses']]);
  assert.deepEqual(b.evaluasi[1].s.alasan, ['EDOM 2,50 di bawah 3,00', 'CPL belum tercapai: CPL2 kelas CV3']);
  assert.deepEqual([b.rekap.berEdom, b.rekap.bawah, b.rekap.perlu], [2, 1, 1]);
  assert.deepEqual(b.cplBelum, [{ kode: 'TC102', belum: ['CPL2 kelas CV3'] }]);
  assert.equal(b.cplAda, true);
  // Kelas TC102 tanpa jadwal/RPS/nilai setelah masa kuliah: perlu perhatian; evaluasi TC102 sudah ada tindak lanjut (proses).
  assert.equal(b.tindakLanjut.length, 1);
  assert.match(b.tindakLanjut[0][1], /RPS belum disahkan.*nilai CPL belum diunggah.*refleksi evaluasi belum diisi/);
});

test('bahanLaporan: evaluasi perlu tindak lanjut tanpa rencana masuk daftar tindak lanjut', () => {
  const b = bahanLaporan(bahan({ tindak: [] }));
  assert.deepEqual(b.tindakLanjut.at(-1), ['TC102 Hidrologi (Dosen Dua)', 'evaluasi perlu tindak lanjut: EDOM 2,50 di bawah 3,00; CPL belum tercapai: CPL2 kelas CV3']);
});

test('isiLaporanSemester: bagian, teks di-escape, tanda tangan Kaprodi, laporan sementara', () => {
  const x = isiLaporanSemester({ ...bahan(), prodi: 'Teknik Contoh', institusi: 'Universitas Contoh', tanggal: '2026-12-21',
    kaprodi: { nama: 'Dr. Kaprodi', nip: '123', sebutan: '' } });
  for (const t of ['LAPORAN AKHIR SEMESTER PEMBELAJARAN', 'Semester Ganjil 2026/2027', '1. Ringkasan', '2. Pelaksanaan perkuliahan per kelas',
    '3. Evaluasi pembelajaran', '4. Capaian CPL', '5. Tindak lanjut', 'Ketua Program Studi', 'Dr. Kaprodi', 'NIP 123', '21 Desember 2026',
    'TC101 Statika &lt;dasar&gt;', 'selesai (14 dari 14', 'CPL2 kelas CV3', '3,00 (2 dosen-MK); 1 di bawah ambang 3,00'])
    assert.ok(x.includes(t), t);
  assert.ok(!x.includes('Laporan sementara'));
  const s = isiLaporanSemester({ ...bahan({ pantauan: pantauan('2026-11-02') }), tanggal: '2026-11-02' });
  assert.ok(s.includes('Laporan sementara'));
  assert.ok(s.includes('(……………………………)'), 'tanpa Kaprodi: ruang nama kosong');
});

test('isiLaporanSemester: tanpa ringkasan CPL dan tanpa evaluasi', () => {
  const x = isiLaporanSemester(bahan({ ringkasanCpl: null, evaluasi: [] }));
  assert.ok(x.includes('Ringkasan nilai CPL semester ini belum tersedia'));
  assert.ok(x.includes('Belum ada baris evaluasi pembelajaran semester ini'));
  assert.equal(namaBerkasLaporan('2026/2027', 'Ganjil'), 'Laporan_Akhir_Semester_Ganjil_2026-2027.docx');
});

test('isiSimpan (214): beku dan bisa disusun ulang sama persis; ringkasan CPL dan evaluasi hanya semester itu', () => {
  const o = { ...bahan(), prodi: 'Teknik Contoh', institusi: 'Universitas Contoh', tanggal: '2026-12-21' };
  const isi = JSON.parse(JSON.stringify(isiSimpan(o)));   // lewat JSON seperti jsonb
  assert.equal(isi.evaluasi.length, 2);
  assert.deepEqual(isi.tindak, [{ evaluasi_id: 11, status: 'proses' }]);
  assert.equal(isi.ringkasanCpl.kelas.length, 2, 'baris 2025/2026 dibuang');
  assert.deepEqual(isi.nama, { d1: 'Dosen Satu', d2: 'Dosen Dua' });
  assert.equal(isiLaporanSemester(opsiDariIsi(isi)), isiLaporanSemester(o));
});

test('isiLaporanSemester (214): disahkan = tanggal pengesahan, QR, alamat verifikasi', () => {
  const url = urlVerifikasiLaporan('abc', 'https://x.github.io/cv-site/pantauan-semester.html?sem=1#arsip');
  assert.equal(url, 'https://x.github.io/cv-site/verifikasi-laporan.html?k=abc');
  const x = isiLaporanSemester({ ...bahan(), tanggal: '2026-12-21', sahPada: '2026-12-23', qr: true, url, kaprodi: { nama: 'Dr. K' } });
  assert.ok(x.includes('r:embed="rIdQR"') && x.includes('verifikasi-laporan.html?k=abc') && x.includes('23 Desember 2026'));
  assert.ok(!isiLaporanSemester({ ...bahan(), tanggal: '2026-12-21' }).includes('rIdQR'));
});

test('tugasLaporan (214): setelah masa kuliah; admin simpan, Kaprodi sahkan; berhenti setelah 120 hari; dosen tidak', () => {
  const sm = [{ ta: TA, sm: SM }, { ta: TA, sm: SM }, { ta: '2026/2027', sm: 'Genap' }];
  const d = { semester: sm, kalender, laporan: [], hariIni: '2026-12-20' };
  assert.deepEqual(tugasLaporan({ ...d, admin: false, kaprodi: false }), []);
  const a = tugasLaporan({ ...d, admin: true });
  assert.deepEqual(a.map(x => [x.judul, x.href]), [['Simpan laporan akhir semester Ganjil 2026/2027', 'pantauan-semester.html?sem=2026%2F2027%7CGanjil#arsip']]);
  assert.match(a[0].rinci, /18 Desember 2026/);
  assert.deepEqual(tugasLaporan({ ...d, admin: true, hariIni: '2026-12-18' }), [], 'masa kuliah belum berakhir');
  const diajukan = [{ tahun_akademik: TA, semester: SM, status: 'diajukan' }];
  assert.deepEqual(tugasLaporan({ ...d, admin: true, laporan: diajukan }), [], 'admin: sudah disimpan');
  assert.deepEqual(tugasLaporan({ ...d, kaprodi: true, laporan: diajukan }).map(x => x.judul), ['Sahkan laporan akhir semester Ganjil 2026/2027']);
  assert.deepEqual(tugasLaporan({ ...d, kaprodi: true, laporan: [{ ...diajukan[0], status: 'disahkan' }] }), []);
  const lama = new Date(Date.parse('2026-12-18T00:00:00Z') + (HARI_INGAT_LAPORAN + 1) * 864e5).toISOString().slice(0, 10);
  assert.deepEqual(tugasLaporan({ ...d, admin: true, hariIni: lama }), []);
});

test('tanggalWib: pengesahan 06.30 WIB tetap tanggal hari itu (tinjauan kode 2026-11-29)', () => {
  assert.equal(tanggalWib('2026-12-20T23:30:00+00:00'), '2026-12-21');
  assert.equal(tanggalWib('2026-12-21T10:00:00Z'), '2026-12-21');
  assert.equal(tanggalWib(null), null);
});

test('Bimbingan TA/KP dan nilai layanan di laporan (pemilik 2026-11-29)', async () => {
  const { semesterDari, rekapLayanan } = await import('../../site/laporan-semester.js');
  assert.deepEqual(semesterDari('2026-09-01T00:00:00+07:00'), { ta: '2026/2027', sm: 'Ganjil' });
  assert.deepEqual(semesterDari('2027-02-28T23:00:00+07:00'), { ta: '2026/2027', sm: 'Ganjil' });
  assert.deepEqual(semesterDari('2027-02-28T17:30:00Z'), { ta: '2026/2027', sm: 'Genap' });   // 1 Maret 00.30 WIB
  assert.equal(semesterDari('bukan tanggal'), null);
  const nilai = [{ jenis: 'kp', skor: 5, dinilai: '2026-10-01T03:00:00Z' }, { jenis: 'kp', skor: 4, dinilai: '2026-11-01T03:00:00Z' },
    { jenis: 'surat', skor: 3, dinilai: '2026-10-05T03:00:00Z' }, { jenis: 'kp', skor: 1, dinilai: '2026-04-01T03:00:00Z' }];
  assert.deepEqual(rekapLayanan(nilai, TA, SM).map(x => [x.jenis, x.n, x.rerata]), [['kp', 2, 4.5], ['surat', 1, 3]]);
  const bimbingan = { ta_tahap: { sidang_akhir: { selesai: 2, lulus: 1, lulus_revisi: 1, terjadwal: 1 } }, ta_penetapan: 3, kp_disetujui: 4, kp_selesai: 2,
    dosen: [{ nama: 'Dosen Satu', dtps: true, bimbing: 2, uji: 1, kp_selesai: 1 }] };
  const baru = isiLaporanSemester({ ...bahan(), tanggal: '2026-12-21', bimbingan, layanan: rekapLayanan(nilai, TA, SM) });
  for (const t of ['5. Bimbingan tugas akhir dan kerja praktik', '6. Nilai layanan mahasiswa', '7. Tindak lanjut', 'Sidang akhir', 'Dosen Satu', '4,50'])
    assert.ok(baru.includes(t), t);
  const lama = isiLaporanSemester({ ...bahan(), tanggal: '2026-12-21' });   // laporan yang disimpan sebelum 2026-11-29
  assert.ok(lama.includes('5. Tindak lanjut') && !lama.includes('Nilai layanan mahasiswa'));
  const tanpa = isiLaporanSemester({ ...bahan(), tanggal: '2026-12-21', bimbingan: null, layanan: null });
  assert.ok(tanpa.includes('patch 220') && tanpa.includes('tidak terbaca'));
  const simpan = isiSimpan({ ...bahan(), tanggal: '2026-12-21', bimbingan, layanan: [] });
  assert.deepEqual([simpan.bimbingan.kp_selesai, simpan.layanan], [2, []]);
  assert.ok(isiLaporanSemester({ ...opsiDariIsi(simpan) }).includes('7. Tindak lanjut'));
});
