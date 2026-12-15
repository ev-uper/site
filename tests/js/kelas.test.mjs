// Penyusunan kelas (instal-lengkap.sql, pemilik 2026-11-21).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkDitawarkan, kelasBerikut, usulanKelasAwal, csvKelas, bacaCsvKelas, rekapBeban, csvBeban } from '../../site/kelas.js';

const MK = [
  { kurikulum: 'K26', kode: '41315', nama: 'Mekanika Tanah 1', sks: 2, semester: 4, sifat: 'wajib', pengampu: ['0011'] },
  { kurikulum: 'K26', kode: '41301', nama: 'Geologi Dasar', sks: 2, semester: 3, sifat: 'wajib', pengampu: ['0011', '0012'] },
  { kurikulum: 'K26', kode: '41406', nama: 'Rekayasa Fondasi Lanjut', sks: 3, semester: null, sifat: 'pilihan', pengampu: [] },
  { kurikulum: 'K26', kode: '41399', nama: 'Tidak aktif', sks: 2, semester: 1, sifat: 'wajib', aktif: false },
  { kurikulum: 'K21', kode: '41301', nama: 'Struktur Baja I', sks: 3, semester: 5, sifat: 'wajib', pengampu: ['0012'] },
];
const DOSEN = [{ id: 'a', nidn: '0011', email: 'ani@u.id', nama: 'Ani' }, { id: 'b', nidn: '0012', email: 'budi@u.id', nama: 'Budi' },
               { id: 'c', nidn: null, email: 'luar@u.id', nama: 'Cici' }];

test('MK ditawarkan: paritas semester per kurikulum, pilihan selalu ikut, yang tidak aktif tidak', () => {
  assert.deepEqual(mkDitawarkan(MK, 'K26', 'Ganjil').map(m => [m.kode, m.pilihan]), [['41301', false], ['41406', true]]);
  assert.deepEqual(mkDitawarkan(MK, 'K26', 'Genap').map(m => m.kode), ['41315', '41406']);
  assert.deepEqual(mkDitawarkan(MK, 'K21', 'Ganjil').map(m => m.kode), ['41301']);
});

test('kelasBerikut dan usulan kelas A dari pengampu MK', () => {
  assert.equal(kelasBerikut([]), 'A');
  assert.equal(kelasBerikut(['A', 'b']), 'C');
  assert.equal(kelasBerikut('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')), 'A2');
  const u = usulanKelasAwal(mkDitawarkan(MK, 'K26', 'Ganjil'), [], DOSEN);
  assert.deepEqual(u.baris, [{ kurikulum: 'K26', kode_mk: '41301', kelas: 'A',
    dosen: [{ dosen_id: 'a', peran: 'koordinator' }, { dosen_id: 'b', peran: 'anggota' }] }]);
  assert.deepEqual(u.tanpaPengampu, ['41406']);
  assert.deepEqual(usulanKelasAwal(mkDitawarkan(MK, 'K26', 'Ganjil'), [{ kurikulum: 'K26', kode_mk: '41301' }], DOSEN).baris, []);
});

test('CSV ekspor lalu impor ulang: team teaching, koordinator dulu, kurikulum ikut', () => {
  const kelas = [{ id: 1, tahun_akademik: '2026/2027', semester: 'Ganjil', kurikulum: 'K26', kode_mk: '41301', kelas: 'A', kapasitas: 40, angkatan: '2025', catatan: 'Lab; ruang besar' },
                 { id: 2, tahun_akademik: '2026/2027', semester: 'Ganjil', kurikulum: 'K21', kode_mk: '41301', kelas: 'A', kapasitas: null }];
  const kd = [{ kelas_id: 1, dosen_id: 'b', peran: 'anggota', urutan: 0, pertemuan: 7 }, { kelas_id: 1, dosen_id: 'a', peran: 'koordinator', urutan: 1, pertemuan: 7 },
              { kelas_id: 1, dosen_id: 'c', peran: 'anggota', urutan: 2 }, { kelas_id: 2, dosen_id: 'b', peran: 'koordinator', urutan: 0 }];
  const csv = csvKelas(kelas, kd, MK, DOSEN), b = csv.split('\r\n');
  assert.equal(b.length, 3);
  assert.equal(b[1], '2026/2027;Ganjil;K21;41301;Struktur Baja I;3;5;wajib;A;;;0012;;Budi;;');
  assert.equal(b[2], '2026/2027;Ganjil;K26;41301;Geologi Dasar;2;3;wajib;A;40;2025;0011;0012|luar@u.id;Ani|Budi|Cici;7|7|;Lab, ruang besar');
  const r = bacaCsvKelas(csv, { mk: MK });
  assert.deepEqual(r.galat, []);
  assert.deepEqual(r.baris[1], { kurikulum: 'K26', kode_mk: '41301', kelas: 'A', kapasitas: 40, angkatan: '2025', catatan: 'Lab, ruang besar',
    dosen: ['0011', '0012', 'luar@u.id'] });
});

test('CSV impor sederhana: kolom dosen, kurikulum bawaan, galat per baris', () => {
  const csv = 'kode_mk;kelas;dosen;kapasitas\n41301;A;0011|0012;45\n41301;B;budi@u.id;\n99999;A;0011;\n41301;A;0012;\n41301;X Y Z 12345;0011;\n41301;C;;\n41301;D;0011;900\n';
  const r = bacaCsvKelas(csv, { mk: MK, kurikulumBawaan: 'K26' });
  assert.deepEqual(r.baris.map(x => [x.kelas, x.dosen.join('|'), x.kapasitas]), [['A', '0011|0012', 45], ['B', 'budi@u.id', null]]);
  assert.equal(r.galat.length, 5);
  assert.match(r.galat[0], /99999 tidak ada di K26/);
  assert.match(r.galat[1], /ganda/);
  assert.match(bacaCsvKelas('kode;nama\n1;2', { mk: MK }).galat[0], /wajib ada/);
  assert.match(bacaCsvKelas('kode_mk;kelas;dosen\n41301;A;0011', { mk: MK }).galat[0], /kurikulum kosong/);
});

test('rekap beban: sks dibagi menurut pertemuan (semua mengisi) atau rata; bimbingan per TS; dosen tanpa beban tetap tampil', () => {
  const kelas = [{ id: 1, kurikulum: 'K26', kode_mk: '41301', kelas: 'A' }, { id: 2, kurikulum: 'K26', kode_mk: '41301', kelas: 'B' },
                 { id: 3, kurikulum: 'K21', kode_mk: '41301', kelas: 'A' }, { id: 4, kurikulum: 'K26', kode_mk: '41315', kelas: 'A' }];
  const kd = [{ kelas_id: 1, dosen_id: 'a', peran: 'koordinator', pertemuan: 10 }, { kelas_id: 1, dosen_id: 'b', peran: 'anggota', pertemuan: 4 },
              { kelas_id: 2, dosen_id: 'a', peran: 'koordinator', pertemuan: 7 }, { kelas_id: 2, dosen_id: 'b', peran: 'anggota' },
              { kelas_id: 3, dosen_id: 'b', peran: 'koordinator' }];                       // kelas 4 belum berdosen: tidak dihitung
  const dosen = [...DOSEN.map(d => ({ ...d, peran: 'dosen' })), { id: 'x', nama: 'Staf', peran: 'admin' }];
  const r = rekapBeban({ kelas, kd, mk: MK, dosen, bimbingan: [{ dosen_id: 'c', nama: 'Cici', kp: 3, ta: 2, uji: 4, lomba: 1 }] });
  const per = Object.fromEntries(r.baris.map(b => [b.nama, b]));
  // a: kelas 1 = 2 sks x 10/14, kelas 2 = 2 sks x 1/2 (b tanpa pertemuan -> rata) = 1,43 + 1 = 2,43.
  assert.equal(per.Ani.sks, 2.43);
  assert.deepEqual([per.Ani.kelas, per.Ani.sks_penuh, per.Ani.tim, per.Ani.mk], [2, 4, 2, ['41301']]);
  // b: 2 x 4/14 + 2 x 1/2 + K21 41301 (3 sks) = 0,57 + 1 + 3 = 4,57.
  assert.equal(per.Budi.sks, 4.57);
  assert.deepEqual([per.Cici.sks, per.Cici.kp, per.Cici.ta, per.Cici.uji, per.Cici.lomba], [0, 3, 2, 4, 1]);
  assert.equal(per.Staf, undefined);                                                 // admin tanpa beban tidak tampil
  assert.deepEqual(r.baris.map(b => b.nama), ['Budi', 'Ani', 'Cici']);
  assert.deepEqual(r.ringkas, { n: 3, rata: 2.33, min: 0, max: 4.57 });
  const csv = csvBeban(r, { ta: '2026/2027', semester: 'Ganjil', ts: 2027 }).split('\r\n');
  assert.equal(csv[0], 'tahun_akademik;semester;dosen;kelas;mk;sks_mengajar;sks_penuh;kelas_team_teaching;kp_ts2027;ta_ts2027;menguji_ts2027;lomba_ts2027');
  assert.equal(csv[1], '2026/2027;Ganjil;Budi;3;41301;4,57;7;2;0;0;0;0');
});

// Pemilik 2026-11-28: koordinator prodi MK universitas/fakultas tidak wajib mengajar; pengajar dari Penyusunan kelas.
test('usulan kelas MKU tanpa dosen walau koordinatornya tercatat di pengampu; mkDiampu tanpa MK luar prodi', async () => {
  const { mkDiampu } = await import('../../site/cv-dosen.js');
  const D2 = [{ id: 'p', nidn: '0101' }, { id: 'q', nidn: '0202' }];
  const mk = [{ kurikulum: 'K26', kode: '01207', nama: 'Bahasa Inggris 1', unit_penyelenggara: 'universitas', pengampu: ['0101'], koordinator_nidn: '0101' },
    { kurikulum: 'K26', kode: '41301', nama: 'Kalkulus 1', unit_penyelenggara: 'fakultas', pengampu: ['0101'], koordinator_nidn: '0101' },
    { kurikulum: 'K26', kode: '41406', nama: 'Manajemen Konstruksi', unit_penyelenggara: 'prodi', pengampu: ['0101', '0202'], koordinator_nidn: '0101' }];
  const u = usulanKelasAwal(mk, [], D2);
  assert.deepEqual(u.baris.map(b => [b.kode_mk, b.dosen.map(d => d.dosen_id)]), [['01207', []], ['41301', []], ['41406', ['p', 'q']]]);
  assert.deepEqual(mkDiampu({ nidn: '0101' }, mk).map(m => m.kode), ['41406']);
});

// 208 (pemilik 2026-11-28): dosen luar DTPS ditulis manual; draf SK pengajaran dari Penyusunan kelas.
test('golongan dosen untuk pilihan kelas dan penanda', async () => {
  const { golonganDosen, tandaGolongan, kelompokPilihan, nidnSementara } = await import('../../site/kelas.js');
  const ds = [{ id: 1, dtps: true, kategori: 'tetap' }, { id: 2, kategori: 'tetap' }, { id: 3, kategori: 'tidak_tetap' }, { id: 4, kategori: 'industri' },
    { id: 5 }, { id: 6, tugas_belajar: 'S3 di ITB' }];
  assert.deepEqual(ds.map(golonganDosen), ['dtps', 'dt', 'dtt', 'industri', 'lain', 'dtps']);
  assert.deepEqual(ds.map(tandaGolongan), ['', 'DT', 'DTT', 'Industri', '', '']);
  assert.deepEqual(kelompokPilihan(ds).map(([l, xs]) => [l, xs.map(d => d.id)]),
    [['DTPS', [1, 6]], ['Dosen tetap prodi lain (DT)', [2]], ['Dosen tidak tetap (DTT)', [3]], ['Dosen industri/praktisi', [4]], ['Lainnya', [5]]]);
  assert.deepEqual(kelompokPilihan([{ id: 1, dtps: true }]).map(([l]) => l), ['DTPS']);
  assert.equal(nidnSementara('LUAR-AB12CD34'), true);
  assert.equal(nidnSementara('0412345678'), false);
});

test('cek isian dosen luar: wajib, NIDN ganda, nama mirip tanpa gelar', async () => {
  const { cekDosenLuar, intiNama } = await import('../../site/kelas.js');
  const ada = [{ id: 1, nidn: '0011', nama: 'Rudi Hartono', nama_gelar: 'Ir. Rudi Hartono, S.T., M.Eng., Ph.D., IPM' }];
  assert.equal(intiNama('Dr. Ir. Rudi  Hartono, S.T.'), 'rudi hartono');
  assert.equal(intiNama('Prof'), 'prof');
  assert.match(cekDosenLuar({ nama: 'ab', kelompok: 'dtt' }, ada).galat, /nama/);
  assert.match(cekDosenLuar({ nama: 'Budi Santoso', kelompok: 'dtps' }, ada).galat, /kelompok/);
  assert.match(cekDosenLuar({ nama: 'Budi Santoso', kelompok: 'dtt', nidn: '12 3' }, ada).galat, /NIDN/);
  assert.match(cekDosenLuar({ nama: 'Budi Santoso', kelompok: 'dtt', pendidikan: 'S1' }, ada).galat, /S2 atau S3/);
  assert.match(cekDosenLuar({ nama: 'Budi Santoso', kelompok: 'dt', nidn: '0011' }, ada).galat, /sudah terdaftar atas nama Ir. Rudi/);
  assert.deepEqual(cekDosenLuar({ nama: '  Budi   Santoso, M.T. ', kelompok: 'industri', nidn: '' }, ada),
    { isi: { nama: 'Budi Santoso, M.T.', kelompok: 'industri', nidn: null, pendidikan: null }, mirip: [] });
  assert.deepEqual(cekDosenLuar({ nama: 'Dr. Rudi Hartono', kelompok: 'dt' }, ada).mirip, ['Ir. Rudi Hartono, S.T., M.Eng., Ph.D., IPM']);
});

test('draf SK pengajaran: per dosen, team teaching, dosen luar, kelas tanpa dosen', async () => {
  const { drafSkPengajaran } = await import('../../site/kelas.js');
  const mk = [{ kurikulum: 'K26', kode: '41302', nama: 'Fisika Dasar 1', sks: 3 }, { kurikulum: 'K26', kode: '01207', nama: 'Bahasa Inggris 1', sks: 2 }];
  const kelas = [{ id: 1, kurikulum: 'K26', kode_mk: '41302', kelas: 'A' }, { id: 2, kurikulum: 'K26', kode_mk: '01207', kelas: 'A' },
    { id: 3, kurikulum: 'K26', kode_mk: '41302', kelas: 'B' }];
  const kd = [{ kelas_id: 1, dosen_id: 'a', peran: 'koordinator', pertemuan: 8 }, { kelas_id: 1, dosen_id: 'b', peran: 'anggota', pertemuan: 8 },
    { kelas_id: 3, dosen_id: 'b', peran: 'koordinator' }];
  const dosen = [{ id: 'a', nama: 'Zainal', nidn: '001', dtps: true, kategori: 'tetap' }, { id: 'b', nama: 'Ani', nama_gelar: 'Ani, M.T.', nidn: 'LUAR-1A2B3C4D', kategori: 'tidak_tetap' }];
  const d = drafSkPengajaran({ ta: '2026/2027', semester: 'Ganjil', kelas, kd, mk, dosen });
  assert.equal(d.jenis, 'sk'); assert.equal(d.kategori, 'pengajaran');
  assert.equal(d.perihal, 'Dosen Pengampu Mata Kuliah Semester Ganjil Tahun Akademik 2026/2027');
  assert.deepEqual(d.dosen_ids, ['b', 'a']);
  assert.deepEqual([d.nDosen, d.nKelas, d.tanpaDosen], [2, 2, ['01207 A']]);
  assert.match(d.isi, /sebagaimana tercantum dalam Lampiran Keputusan ini/);
  assert.deepEqual(d.rincian, [
    { dosen_id: 'b', nama: 'Ani, M.T.', nidn: '', status: 'DTT', kode_mk: '41302', mk: 'Fisika Dasar 1', kelas: 'A', sks: 3, ket: 'Team teaching, 8 pertemuan' },
    { dosen_id: 'b', nama: 'Ani, M.T.', nidn: '', status: 'DTT', kode_mk: '41302', mk: 'Fisika Dasar 1', kelas: 'B', sks: 3, ket: '' },
    { dosen_id: 'a', nama: 'Zainal', nidn: '001', status: 'DTPS', kode_mk: '41302', mk: 'Fisika Dasar 1', kelas: 'A', sks: 3,
      ket: 'Team teaching, koordinator kelas, 8 pertemuan' }]);
});

test('rekap DTPS/DT/DTT per semester: golongan, sks porsi, dihitung sama dengan hitungTS', async () => {
  const { rekapGolonganTA, csvGolongan } = await import('../../site/kelas.js');
  const mk = [{ kurikulum: 'K26', kode: '41302', nama: 'Fisika Dasar 1', sks: 3 }, { kurikulum: 'K26', kode: '01207', nama: 'Bahasa Inggris 1', sks: 2 }];
  const kelas = [{ id: 1, semester: 'Ganjil', kurikulum: 'K26', kode_mk: '41302', kelas: 'A' }, { id: 2, semester: 'Ganjil', kurikulum: 'K26', kode_mk: '01207', kelas: 'A' },
    { id: 3, semester: 'Genap', kurikulum: 'K26', kode_mk: '41302', kelas: 'B' }, { id: 4, semester: 'Genap', kurikulum: 'K26', kode_mk: '01207', kelas: 'B' }];
  const kd = [{ kelas_id: 1, dosen_id: 'a', peran: 'koordinator', pertemuan: 10 }, { kelas_id: 1, dosen_id: 'c', peran: 'anggota', pertemuan: 5 },
    { kelas_id: 2, dosen_id: 'b' }, { kelas_id: 3, dosen_id: 'a' }, { kelas_id: 3, dosen_id: 't' }];
  const dosen = [{ id: 'a', nama: 'Zainal', nidn: '001', dtps: true, kategori: 'tetap', peran: 'dosen' },
    { id: 'b', nama: 'Budi Santoso', nidn: '002', dtps: false, kategori: 'tetap', peran: 'dosen' },
    { id: 'c', nama: 'Rudi Hartono', nidn: 'LUAR-1A2B3C4D', kategori: 'tidak_tetap', peran: 'dosen' },
    { id: 't', nama: 'Tono', nidn: '004', dtps: true, kategori: 'tetap', peran: 'dosen', tugas_belajar: 'S3', tugas_belajar_mulai: '2026-01-01' },
    { id: 'x', nama: 'Tidak Mengajar', nidn: '005', dtps: true, kategori: 'tetap', peran: 'dosen' }];
  // Tanpa centang manual non-DTPS tidak dihitung (pemilik 2026-12-16); dengan centang: DT dan DTT.
  assert.deepEqual(rekapGolonganTA({ ta: '2026/2027', kelas, kd, mk, dosen }).baris.map(b => b.dihitung), ['DTPS', '', '', '']);
  const manual = ['b', 'c'].map(dosen_id => ({ dosen_id, tahun_akademik: '2026/2027' }));
  const r = rekapGolonganTA({ ta: '2026/2027', kelas, kd, mk, dosen, manual });
  assert.deepEqual(r.baris.map(b => [b.nama, b.kelompok, b.dihitung]), [['Zainal', 'dtps', 'DTPS'], ['Budi Santoso', 'dt', 'DT'], ['Tono', 'tb', ''], ['Rudi Hartono', 'dtt', 'DTT']]);
  const z = r.baris[0];
  assert.deepEqual([z.Ganjil, z.Genap], [{ kelas: 1, sks: 2 }, { kelas: 1, sks: 1.5 }]);
  assert.equal(r.baris[3].nidn, ''); assert.equal(r.baris[3].nidn_sementara, true);
  assert.deepEqual(r.golongan.map(g => [g.kelompok, g.Ganjil.dosen, g.Genap.dosen, g.dosen]), [['dtps', 1, 1, 1], ['dt', 1, 0, 1], ['tb', 0, 1, 1], ['dtt', 1, 0, 1]]);
  assert.deepEqual([r.hitung.ndtps, r.hitung.ndt, r.hitung.ndtt, r.hitung.porsi_dtt, r.tanpaKelas], [1, 2, 1, 33.3, 1]);
  const c = csvGolongan(r, '2026/2027').split('\r\n');
  assert.equal(c[0], 'tahun_akademik;dosen;nidn;golongan;dihitung_ts;alasan;kelas_ganjil;sks_ganjil;kelas_genap;sks_genap');
  assert.match(c[4], /^2026\/2027;Rudi Hartono;sementara;Dosen tidak tetap \(DTT\);DTT;;1;1;;$/);
});

test('nama kelas berformat (pemilik 2026-11-28): CV1, CV1A/CV1B, pengecualian CV7 tetap, tanpa kode = A/B', async () => {
  const { usulNamaKelas, rapikanNamaKelas, usulanKelasAwal } = await import('../../site/kelas.js');
  assert.deepEqual(usulNamaKelas([], { kode: 'CV', semester: 1 }), { nama: 'CV1', ganti: [] });
  assert.deepEqual(usulNamaKelas([{ id: 1, kelas: 'CV1' }], { kode: 'CV', semester: 1 }), { nama: 'CV1B', ganti: [{ id: 1, dari: 'CV1', ke: 'CV1A' }] });
  assert.deepEqual(usulNamaKelas([{ id: 1, kelas: 'CV1A' }, { id: 2, kelas: 'CV1B' }], { kode: 'CV', semester: 1 }), { nama: 'CV1C', ganti: [] });
  assert.deepEqual(usulNamaKelas([{ id: 1, kelas: 'CV7' }], { kode: 'CV', semester: 1 }), { nama: 'CV7B', ganti: [{ id: 1, dari: 'CV7', ke: 'CV7A' }] });
  assert.deepEqual(usulNamaKelas([{ id: 1, kelas: 'A' }], { kode: '', semester: 1 }), { nama: 'B', ganti: [] });
  const mk = [{ kurikulum: 'K26', kode: 'S1', semester: 3 }, { kurikulum: 'K26', kode: 'LD', semester: 1 }, { kurikulum: 'K26', kode: 'P', semester: null },
    { kurikulum: 'K26', kode: 'T', semester: 5 }];
  const kelas = [{ id: 1, kurikulum: 'K26', kode_mk: 'S1', kelas: 'B' }, { id: 2, kurikulum: 'K26', kode_mk: 'S1', kelas: 'A' },
    { id: 3, kurikulum: 'K26', kode_mk: 'LD', kelas: 'CV7' }, { id: 4, kurikulum: 'K26', kode_mk: 'P', kelas: 'A' }, { id: 5, kurikulum: 'K26', kode_mk: 'T', kelas: 'CV5A' }];
  assert.deepEqual(rapikanNamaKelas(kelas, mk, 'CV'), { ubah: [{ id: 2, kode_mk: 'S1', dari: 'A', ke: 'CV3A' }, { id: 1, kode_mk: 'S1', dari: 'B', ke: 'CV3B' },
    { id: 5, kode_mk: 'T', dari: 'CV5A', ke: 'CV5' }], manual: ['P A'] });
  assert.deepEqual(rapikanNamaKelas(kelas, mk, ''), { ubah: [], manual: [] });
  const u = usulanKelasAwal([{ kurikulum: 'K26', kode: 'S1', semester: 3, pengampu: ['01'] }], [], [{ id: 'a', nidn: '01' }], { kode: 'CV' });
  assert.equal(u.baris[0].kelas, 'CV3');
});
