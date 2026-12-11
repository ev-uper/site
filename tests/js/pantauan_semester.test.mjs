// Pantauan semester (pemilik 2026-11-29, opsi a: jurnal dibandingkan jadwal kuliah).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pantauanSemester, statusJurnal, statusRps, statusSoal, ringkasPantauan, csvPantauan, teksJurnal, akhirMasa, tugasJurnal }
  from '../../site/pantauan-semester.js';

const TA = '2026/2027', SM = 'Ganjil';
// Masa kuliah 7 Sep - 18 Des 2026 (Senin 7 Sep); libur Senin 12 Okt. Sampai Senin 2 Nov: 9 Senin, 1 libur = 8 pertemuan.
const kalender = [{ semester: 'Ganjil 2026/2027', kategori: 'perkuliahan', mulai: '2026-09-07', selesai: '2026-12-18' },
  { semester: 'Ganjil 2026/2027', kategori: 'ujian', mulai: '2026-10-26', selesai: '2026-10-30' }];
const libur = [{ tanggal: '2026-10-12' }];
const HARI = '2026-11-02';
const jur = (kelas_id, n, mulai = '2026-09-07') => Array.from({ length: n }, (_, i) => ({ kelas_id, pertemuan_ke: i + 1,
  tanggal: new Date(Date.parse(mulai + 'T00:00:00Z') + i * 7 * 864e5).toISOString().slice(0, 10) }));
const kelas = [
  { id: 1, tahun_akademik: TA, semester: SM, kurikulum: 'K26', kode_mk: 'TC101', kelas: 'CV1A', kelas_dosen: [{ dosen_id: 'd1', peran: 'koordinator' }] },
  { id: 2, tahun_akademik: TA, semester: SM, kurikulum: 'K26', kode_mk: 'TC101', kelas: 'CV1B', kelas_dosen: [{ dosen_id: 'd2', peran: 'anggota', urutan: 1 }, { dosen_id: 'd1', peran: 'koordinator' }] },
  { id: 3, tahun_akademik: TA, semester: SM, kurikulum: 'K26', kode_mk: 'TC102', kelas: 'CV3', kelas_dosen: [] },
  { id: 4, tahun_akademik: TA, semester: SM, kurikulum: 'K26', kode_mk: 'TC103', kelas: 'CV5', kelas_dosen: [] },
  { id: 5, tahun_akademik: TA, semester: SM, kurikulum: 'K26', kode_mk: 'TC104', kelas: 'CV7', kelas_dosen: [] },
  { id: 9, tahun_akademik: TA, semester: 'Genap', kurikulum: 'K26', kode_mk: 'TC101', kelas: 'CV2', kelas_dosen: [] },
];
const jadwal = [{ kelas_id: 1, hari: 1, mulai: '07:30', selesai: '09:10' }, { kelas_id: 2, hari: 1, mulai: '09:30', selesai: '11:10' }];
const data = (lain = {}) => ({ ta: TA, sm: SM, hariIni: HARI, kelas, kalender, libur, jadwal, sah: [],
  mk: [{ kurikulum: 'K26', kode: 'TC101', nama: 'Statika' }],
  rps: [{ kurikulum: 'K26', kode_mk: 'TC101', status: 'disahkan', sah: { rps: {} } }, { kurikulum: 'K26', kode_mk: 'TC102', status: 'diajukan', sah: null }],
  rencana: (kur, kode) => (kode === 'TC101' ? 16 : 0),
  jurnal: [...jur(1, 5), ...jur(2, 7), ...jur(3, 3), { kelas_id: 4, pertemuan_ke: 1, tanggal: '2026-10-25' }],
  bap: [{ tahun_akademik: TA, semester: SM, kode_mk: 'tc104', kelas: 'CV7' }],
  nama: id => ({ d1: 'Dosen Satu', d2: 'Dosen Dua' }[id] || '?'), ...lain });

test('opsi a: jurnal dibandingkan tanggal kuliah menurut jadwal (masa kuliah, tanpa libur)', () => {
  const { baris } = pantauanSemester(data());
  const b = Object.fromEntries(baris.map(x => [x.id, x]));
  assert.equal(b[1].jurnal.seharusnya, 8);
  assert.equal(b[1].jurnal.kurang, 3);
  assert.equal(b[1].jurnal.kode, 'tertinggal');
  assert.equal(b[2].jurnal.kode, 'sesuai');      // kurang 1 < toleransi 2
  assert.equal(b[1].jadwalSah, false);
  assert.ok(b[1].perhatian.includes('jurnal tertinggal'));
  assert.ok(!baris.some(x => x.id === 9), 'kelas semester lain tidak ikut');
});

test('opsi b untuk kelas tanpa jadwal: batas 14 hari dari pertemuan terakhir; BAP Portofolio = selesai', () => {
  const b = Object.fromEntries(pantauanSemester(data()).baris.map(x => [x.id, x]));
  assert.equal(b[3].jurnal.dasar, 'batas');
  assert.equal(b[3].jurnal.terakhir, '2026-09-21');
  assert.equal(b[3].jurnal.kode, 'tertinggal');
  assert.equal(b[4].jurnal.kode, 'sesuai');       // 8 hari
  assert.equal(b[5].jurnal.kode, 'selesai');      // BAP diunggah (kode tidak peka huruf)
});

test('statusJurnal: rencana RPS membatasi seharusnya; jurnal lengkap = selesai; belum ada tanggal lewat = belum mulai', () => {
  const tgl = ['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28'];
  assert.equal(statusJurnal({ isi: [], rencana: 2, jadwal: tgl, hariIni: HARI }).seharusnya, 2);
  assert.equal(statusJurnal({ isi: [{}, {}], rencana: 2, jadwal: tgl, hariIni: HARI }).kode, 'selesai');
  assert.equal(statusJurnal({ isi: [], rencana: 16, jadwal: tgl, hariIni: '2026-09-01' }).kode, 'belum_mulai');
  assert.equal(statusJurnal({ isi: [], rencana: 16, jadwal: null, mulai: '2026-09-07', hariIni: '2026-09-10' }).kode, 'sesuai');
  assert.equal(statusJurnal({ isi: [], rencana: 16, jadwal: null, mulai: '2026-09-07', hariIni: '2026-09-30' }).kode, 'tertinggal');
  assert.equal(statusJurnal({ isi: [], jadwal: null, mulai: '2026-12-01', hariIni: HARI }).kode, 'belum_mulai');
});

test('statusRps dan statusSoal', () => {
  assert.equal(statusRps(null).kode, 'belum');
  assert.equal(statusRps({ status: 'disahkan', sah: {} }).ok, true);
  assert.deepEqual([statusRps({ status: 'draf', sah: {} }).kode, statusRps({ status: 'draf', sah: {} }).ok], ['revisi', true]);
  assert.equal(statusRps({ status: 'diajukan', sah: null }).ok, false);
  assert.equal(statusSoal([]).kode, 'belum');
  assert.deepEqual(statusSoal([{ asesmen: 'UTS', status: 'layak' }, { asesmen: 'UAS', status: 'diajukan' }]),
    { kode: 'diajukan', label: '1 layak, 1 diajukan', butir: [{ asesmen: 'UAS', status: 'diajukan' }, { asesmen: 'UTS', status: 'layak' }] });
  assert.equal(statusSoal([{ asesmen: 'UTS', status: 'revisi' }, { asesmen: 'UAS', status: 'diajukan' }]).kode, 'revisi');
});

test('nilai CPL dan refleksi baru jadi perhatian setelah masa kuliah; ujian dekat tanpa soal layak ditandai', () => {
  const cpl = [{ tahun_akademik: TA, semester: SM, kode_mk: 'TC101', kelas: 'CV1A', nilai: true }, { tahun_akademik: TA, semester: SM, kode_mk: 'TC101', kelas: 'CV1B', nilai: false }];
  const ev = [{ tahun_akademik: TA, semester: SM, kode_mk: 'tc101', refleksi: true }];
  const ujian = [{ kelas_id: 2, jenis: 'uas', tanggal: '2026-11-06' }];
  let b = Object.fromEntries(pantauanSemester(data({ cpl, evaluasi: ev, ujian })).baris.map(x => [x.id, x]));
  assert.deepEqual([b[1].nilai, b[2].nilai, b[3].nilai], ['ada', 'belum', 'tidak_disalin']);
  assert.equal(b[1].refleksi, true);
  assert.ok(!b[2].perhatian.some(p => p.includes('nilai CPL')));
  assert.ok(b[2].perhatian.includes('UAS ≤ 7 hari, soal belum layak'));
  const akhir = pantauanSemester(data({ cpl, evaluasi: ev, hariIni: '2026-12-20' }));
  assert.equal(akhir.akhir, '2026-12-18');
  assert.equal(akhir.selesaiMasa, true);
  b = Object.fromEntries(akhir.baris.map(x => [x.id, x]));
  assert.ok(b[2].perhatian.includes('nilai CPL belum diunggah'));
  assert.ok(!b[1].perhatian.includes('nilai CPL belum diunggah'));
  assert.ok(b[3].perhatian.includes('refleksi evaluasi belum diisi'));
});

test('pengajar: koordinator dulu; ringkasan dan CSV', () => {
  const { baris } = pantauanSemester(data());
  assert.deepEqual(baris.find(x => x.id === 2).pengajar.map(p => p.nama), ['Dosen Satu', 'Dosen Dua']);
  const r = ringkasPantauan(baris);
  assert.deepEqual([r.kelas, r.mk, r.rpsSah, r.tertinggal, r.jurnalSelesai], [5, 4, 1, 2, 1]);
  const csv = csvPantauan(baris, TA, SM).split('\n');
  assert.equal(csv.length, 6);
  assert.match(csv[0], /^tahun_akademik;semester;kurikulum;kode_mk/);
  assert.match(csv[1], /^2026\/2027;Ganjil;K26;TC101;Statika;CV1A;Dosen Satu;disahkan;5;16;8;tertinggal;jadwal kuliah;/);
  assert.equal(teksJurnal(baris[0].jurnal), '5 dari 16 · seharusnya 8');
});

test('akhirMasa tanpa Kalender akademik = akhir semester', () => {
  assert.equal(akhirMasa([], '2026/2027', 'Genap'), '2027-08-31');
});

test('tugasJurnal: pengajar per kelas tertinggal; pemantau satu butir ringkas; dosen lain tidak', () => {
  // Tanpa jadwal periode yang disahkan: dosen tidak diingatkan per kelas (tinjauan kode 2026-11-29); pemantau tetap.
  assert.deepEqual(tugasJurnal({ ...data(), saya: { id: 'd1' } }), []);
  const d1 = tugasJurnal({ ...data({ sah: [{ tahun_akademik: TA, semester: SM }] }), saya: { id: 'd1' } });
  assert.deepEqual(d1.map(x => x.judul), ['Jurnal TC101 kelas CV1A tertinggal']);
  assert.equal(d1[0].href, 'jurnal-kuliah.html?kelas=1');
  assert.match(d1[0].rinci, /^Statika, Ganjil 2026\/2027: 5 pertemuan tercatat, menurut jadwal kuliah seharusnya 8\. /);
  assert.deepEqual(tugasJurnal({ ...data({ sah: [{ tahun_akademik: TA, semester: SM }] }), saya: { id: 'd2' } }), []);
  const p = tugasJurnal({ ...data(), saya: { id: 'admin' }, pemantau: true });
  assert.deepEqual(p.map(x => [x.judul, x.href]), [['2 kelas jurnal tertinggal', 'pantauan-semester.html?tampil=perhatian']]);
  assert.match(p[0].rinci, /TC101 CV1A, TC102 CV3/);
  const tanpa = tugasJurnal({ ...data({ sah: [{ tahun_akademik: TA, semester: SM }] }), kelas: kelas.map(k => k.id === 3 ? { ...k, kelas_dosen: [{ dosen_id: 'd3' }] } : k), saya: { id: 'd3' } });
  assert.match(tanpa[0].rinci, /pertemuan terakhir tercatat 21 September 2026/);
  assert.deepEqual(tugasJurnal({ ...data(), saya: null }), []);
});

test('pertemuan batal (213): tanggal batal tidak dihitung, pengganti dihitung; tanpa jadwal, pembatalan = kegiatan terakhir', () => {
  // Kelas 1: seharusnya 8, 5 tercatat. Batal 2 Senin (5 dan 19 Okt), satu pengganti Sabtu 24 Okt -> seharusnya 7, kurang 2.
  let b = Object.fromEntries(pantauanSemester(data({ batal: [{ kelas_id: 1, tanggal: '2026-10-05', pengganti: null },
    { kelas_id: 1, tanggal: '2026-10-19', pengganti: '2026-10-24' }] })).baris.map(x => [x.id, x]));
  assert.deepEqual([b[1].jurnal.seharusnya, b[1].jurnal.kurang, b[1].jurnal.kode, b[1].jurnal.batal], [7, 2, 'tertinggal', 2]);
  // Batal tiga Senin tanpa pengganti -> seharusnya 5 = tercatat.
  b = Object.fromEntries(pantauanSemester(data({ batal: ['2026-10-05', '2026-10-19', '2026-10-26'].map(t => ({ kelas_id: 1, tanggal: t })) }))
    .baris.map(x => [x.id, x]));
  assert.deepEqual([b[1].jurnal.seharusnya, b[1].jurnal.kode], [5, 'sesuai']);
  assert.equal(teksJurnal(b[1].jurnal), '5 dari 16 · seharusnya 5 · 3 batal');
  // Pengganti yang belum lewat belum dihitung.
  b = Object.fromEntries(pantauanSemester(data({ batal: [{ kelas_id: 2, tanggal: '2026-10-26', pengganti: '2026-11-07' }] })).baris.map(x => [x.id, x]));
  assert.equal(b[2].jurnal.seharusnya, 7);
  // Kelas 3 tanpa jadwal: terakhir 21 Sep (tertinggal), pembatalan 28 Okt yang dilaporkan -> 5 hari -> sesuai; pembatalan mendatang tidak.
  assert.equal(statusJurnal({ isi: [{ tanggal: '2026-09-21' }], jadwal: null, hariIni: HARI, batal: [{ tanggal: '2026-10-28' }] }).kode, 'sesuai');
  assert.equal(statusJurnal({ isi: [{ tanggal: '2026-09-21' }], jadwal: null, hariIni: HARI, batal: [{ tanggal: '2026-11-20' }] }).kode, 'tertinggal');
});

test('batal pada hari yang bukan hari kuliah tidak menaikkan target walau ada pengganti (tinjauan kode 2026-11-29)', () => {
  // Kelas 1 Senin; Selasa 13 Okt bukan hari kuliah: tidak dikurangi, penggantinya juga tidak ditambah -> tetap 8.
  const j = statusJurnal({ isi: [], rencana: 16, hariIni: HARI, jadwal: ['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05', '2026-10-19', '2026-10-26', '2026-11-02'],
    batal: [{ tanggal: '2026-10-13', pengganti: '2026-10-17' }] });
  assert.equal(j.seharusnya, 8);
  assert.equal(j.batal, 1);
});
