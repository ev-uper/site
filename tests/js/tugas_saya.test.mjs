// "Tugas saya" di Ruang kerja (owner 2026-11-12).
import test from 'node:test';
import assert from 'node:assert/strict';
import { tugasSaya, tugasNidnSementara } from '../../site/tugas-saya.js';

const KINI = new Date(2026, 10, 12);
const SAYA = { id: 'a', nama: 'Ani', email: 'Ani@x.id', peran: 'dosen', aktif: true, sinta_id: '1', orcid: '', topik_keahlian: ['AIR02'] };
const P = id => [{ dosen_id: id }];
const DATA = {
  saya: SAYA,
  karya: [
    { id: 1, judul: 'Draf A', status: 'draf', dilaporkan_oleh: 'a', karya_penulis: [] },
    { id: 2, judul: 'Ditolak B', status: 'ditolak', catatan: 'DOI salah', karya_penulis: P('a') },
    { id: 3, judul: 'Tanpa bukti C', status: 'terverifikasi', karya_penulis: P('a') },
    { id: 4, judul: 'Bukti terpisah D', status: 'terverifikasi', karya_penulis: P('a') },
    { id: 5, judul: 'Milik orang lain', status: 'ditolak', karya_penulis: P('b') },
  ],
  berBukti: new Set([4]),
  bkd: [{ tahun_akademik: '2025/2026', semester: 'genap', verifikasi: 'ditolak', catatan: 'Lampiran kurang' },
        { tahun_akademik: '2025/2026', semester: 'ganjil', verifikasi: 'terverifikasi' }],
  tindak: [
    { id: 1, rapat_id: 7, keputusan: 'Revisi RPS', tenggat: '2026-11-05', status: 'terbuka', pj_dosen_id: 'a', rapat: { judul: 'Rapat kurikulum', tanggal: '2026-10-01' } },
    { id: 2, rapat_id: 7, keputusan: 'Sudah', tenggat: '2026-11-05', status: 'selesai', pj_dosen_id: 'a', rapat: {} },
    { id: 3, rapat_id: 7, keputusan: 'Orang lain', tenggat: '2026-11-05', status: 'terbuka', pj_dosen_id: 'b', rapat: {} },
  ],
  hibah: [
    { judul: 'Hibah X', status: 'rencana', tenggat_ajuan: '2026-11-20', hibah_tim: [{ dosen_id: 'a', peran: 'ketua' }] },
    { judul: 'Hibah lama', status: 'didanai', tenggat_akhir: '2024-01-01', hibah_tim: [{ dosen_id: 'a' }] },
  ],
  temuan: [{ kode: 'T1', siklus: '2026', uraian: 'SOP belum ada', status: 'proses', tenggat: '2027-01-30', pj_email: 'ani@x.id' },
           { kode: 'T2', uraian: 'Selesai', status: 'ditutup', pj_email: 'ani@x.id' }],
  kelasCpl: [{ id: 10, tahun_akademik: '2025/2026', semester: 'Genap', kode_mk: 'SI101', nama_mk: 'Hidrologi', kelas: 'A' },
             { id: 11, tahun_akademik: '2025/2026', semester: 'Genap', kode_mk: 'SI102', kelas: 'B' }],
  berkasCpl: [{ kelas_id: 11 }],
};

test('collects own tasks from every source, overdue first', () => {
  const t = tugasSaya(DATA, KINI);
  assert.deepEqual(t.map(x => x.jenis), ['rapat', 'hibah', 'ami', 'profil', 'karya', 'karya', 'karya', 'bkd', 'cpl']);
  assert.equal(t[0].tingkat, 'lewat');
  assert.equal(t[0].href, 'rapat.html?id=7');
  assert.match(t[0].rinci, /lewat 7 hari/);
  assert.equal(t[1].tingkat, 'dekat');
  assert.match(t[1].judul, /Kirim proposal: Hibah X/);
  assert.equal(t[2].href, '');                       // admin changes AMI status: no link
  assert.match(t[2].rinci, /Laporkan perkembangannya/);
  assert.equal(t[3].rinci, 'ORCID');
  assert.match(t[4].judul, /1 draf karya/);
  assert.match(t[5].rinci, /Ditolak B \(catatan admin: DOI salah\)/);
  assert.match(t[6].rinci, /^Tanpa bukti C$/);
  assert.match(t[7].rinci, /Lampiran kurang/);
  assert.equal(t[7].href, 'karya.html#bkd');
  assert.match(t[8].judul, /SI101 kelas A/);
  const semua = JSON.stringify(t);
  assert.ok(!semua.includes('Milik orang lain') && !semua.includes('Orang lain') && !semua.includes('Hibah lama') && !semua.includes('Selesai'));
});

test('assessors have no tasks; non-DTPS staff get no profile reminder; nothing pending = empty', () => {
  assert.deepEqual(tugasSaya({ ...DATA, saya: { ...SAYA, peran: 'asesor' } }, KINI), []);
  assert.ok(!tugasSaya({ ...DATA, saya: { ...SAYA, dtps: false } }, KINI).some(x => x.jenis === 'profil'));
  assert.deepEqual(tugasSaya({ saya: { id: 'z', peran: 'dosen', sinta_id: '1' } }, KINI), []);
});

test('sertifikat: diingatkan 90 hari sebelum habis dan setelah kedaluwarsa (pemilik 2026-11-24)', () => {
  const S = { id: 'z', peran: 'dosen', dtps: true, sinta_id: '1', scopus_id: '1', orcid: '1', jabatan: 'lektor', nidn: '1' };
  const kini = new Date(2026, 10, 24);
  const srt = [{ bidang: 'K3 Konstruksi', lembaga: 'BNSP', berlaku_sampai: '2026-12-01' }, { bidang: 'Insinyur', berlaku_sampai: '2026-11-01' },
    { bidang: 'Jauh', berlaku_sampai: '2028-01-01' }, { bidang: 'Tanpa masa berlaku' }];
  const t = tugasSaya({ saya: S, sertifikat: srt }, kini).filter(x => /^Sertifikat/.test(x.judul));
  assert.equal(t.length, 1);
  assert.equal(t[0].judul, 'Sertifikat: 1 sudah kedaluwarsa, 1 segera habis');
  assert.equal(t[0].rinci, 'Insinyur: kedaluwarsa sejak 1 November 2026; K3 Konstruksi, BNSP: berlaku sampai 1 Desember 2026 (7 hari lagi). Perbarui sertifikat dan masa berlakunya di Profil saya.');
  assert.equal(t[0].tingkat, 'lewat');
  assert.deepEqual(tugasSaya({ saya: S, sertifikat: [srt[2], srt[3]] }, kini).filter(x => /^Sertifikat/.test(x.judul)), []);
});

test('NIDN sementara (208): hanya admin, dosen aktif ber-LUAR-, maksimal 5 nama', () => {
  const xs = ['Rudi Hartono', 'Budi Santoso', 'Citra Lestari', 'Dedi Kurnia', 'Eko Prasetyo', 'Fajar Nugroho'].map((nama, i) => ({ nama, nidn: `LUAR-0000000${i}`, aktif: true }))
    .concat([{ nama: 'Gita Sari', nidn: 'LUAR-AAAA1111', aktif: false }, { nama: 'Hadi Wijaya', nidn: '0011223344', aktif: true }]);
  const n = tugasNidnSementara(xs);
  assert.equal(n.judul, 'Lengkapi NIDN/NIDK 6 dosen luar DTPS');
  assert.match(n.rinci, /^Budi Santoso, Citra Lestari, Dedi Kurnia, Eko Prasetyo, Fajar Nugroho, dan 1 lainnya\. /);
  assert.equal(tugasNidnSementara([{ nama: 'Hadi Wijaya', nidn: '0011223344' }]), null);
  assert.match(tugasNidnSementara([{ nama_gelar: 'Rudi Hartono, M.T.', nidn: 'LUAR-1' }]).rinci, /^Rudi Hartono, M\.T\. Ditulis/);
  const admin = tugasSaya({ saya: { id: 'z', peran: 'admin', dtps: false }, dosenSementara: xs }, KINI);
  assert.deepEqual(admin.filter(t => t.jenis === 'dosen').map(t => t.href), ['kelola-dosen.html']);
  assert.deepEqual(tugasSaya({ saya: { id: 'y', peran: 'dosen', sinta_id: '1' }, dosenSementara: xs }, KINI).filter(t => t.jenis === 'dosen'), []);
});

test('jurnal tertinggal (pemilik 2026-11-29): dataJurnal diteruskan ke tugasJurnal dengan saya yang masuk', () => {
  // Kelas Senin sejak 7 Sep 2026; sampai Senin 2 Nov 9 pertemuan; 2 tercatat -> tertinggal.
  const dataJurnal = { ta: '2026/2027', sm: 'Ganjil', hariIni: '2026-11-02', pemantau: false,
    kelas: [{ id: 7, tahun_akademik: '2026/2027', semester: 'Ganjil', kurikulum: 'K26', kode_mk: 'TC201', kelas: 'CV3', kelas_dosen: [{ dosen_id: 'a', peran: 'koordinator' }] }],
    mk: [], jadwal: [{ kelas_id: 7, hari: 1, mulai: '07:30', selesai: '09:10' }], sah: [{ tahun_akademik: '2026/2027', semester: 'Ganjil' }], libur: [],
    kalender: [{ semester: 'Ganjil 2026/2027', kategori: 'perkuliahan', mulai: '2026-09-07', selesai: '2026-12-18' }],
    jurnal: [{ kelas_id: 7, tanggal: '2026-09-07' }, { kelas_id: 7, tanggal: '2026-09-14' }], bap: [] };
  const t = tugasSaya({ saya: { ...SAYA, sinta_id: '1' }, dataJurnal }, KINI).filter(x => x.jenis === 'jurnal');
  assert.deepEqual(t.map(x => [x.judul, x.href]), [['Jurnal TC201 kelas CV3 tertinggal', 'jurnal-kuliah.html?kelas=7']]);
  assert.match(t[0].rinci, /2 pertemuan tercatat, menurut jadwal kuliah seharusnya 9/);
  assert.deepEqual(tugasSaya({ saya: { ...SAYA, id: 'b' }, dataJurnal }, KINI).filter(x => x.jenis === 'jurnal'), []);
});

test('cakupan survei (pemilik 2026-11-29): kelompok tanpa survei pada TS berjalan, mulai 1 Maret, tenggat 31 Agustus', async () => {
  const { tugasCakupanSurvei } = await import('../../site/tugas-saya.js');
  const sv = [{ kelompok: 'dosen', tahun_ts: 2027, dicabut: false }, { kelompok: 'mahasiswa', tahun_ts: 2027, dicabut: true },
    { kelompok: 'tendik', tahun_ts: 2026, dicabut: false }];
  assert.equal(tugasCakupanSurvei(sv, '2026-11-29'), null, 'TS 2026/2027 baru berjalan: belum menagih');
  const x = tugasCakupanSurvei(sv, '2027-03-01');
  assert.equal(x.judul, 'Survei kepuasan TS 2026/2027: 5 kelompok belum disurvei');
  assert.match(x.rinci, /^Mahasiswa, Tenaga kependidikan, Mitra kerja sama, Pengguna lulusan, Alumni \(tracer\)\./);
  assert.equal(x.href, 'kelola-survei.html');
  assert.equal(x.hari, 183);
  assert.equal(tugasCakupanSurvei(sv, '2027-09-02'), null, 'September = TS baru, belum menagih');
  const semua = ['mahasiswa', 'dosen', 'tendik', 'mitra', 'pengguna', 'alumni'].map(k => ({ kelompok: k, tahun_ts: 2027, dicabut: false }));
  assert.equal(tugasCakupanSurvei(semua, '2027-05-01'), null);
  const t = tugasSaya({ saya: { ...SAYA, peran: 'admin' }, cakupanSurvei: { survei: sv, hariIni: '2027-08-25' } }, KINI).find(y => y.jenis === 'survei');
  assert.equal(t.href, 'kelola-survei.html');
  assert.equal(t.tingkat, 'dekat');
});

test('259: form yudisium menunggu saya (penghapusan MK/draft publikasi) dan PDF yang belum tersimpan', () => {
  const formYudisium = [
    { id: 1, nim: '1', nama: 'Ani', form: 'hapus_mk', peran: 'wali', diajukan: '2026-11-10T03:00:00Z' },
    { id: 2, nim: '2', nama: 'Budi', form: 'fpi', peran: null, perlu_pdf: true, diajukan: '2026-11-11T03:00:00Z' },
    { id: 3, nim: '3', nama: 'Cici', form: 'fpi', peran: null, perlu_pdf: false },
  ];
  const t = tugasSaya({ saya: SAYA, formYudisium }, KINI).filter(x => x.jenis === 'yudisium_form');
  assert.equal(t.length, 1);
  assert.equal(t[0].judul, 'Setujui 2 form yudisium');
  assert.equal(t[0].rinci, 'Ani (penghapusan MK), Budi (draft publikasi)');
  assert.equal(t[0].href, 'persetujuan-yudisium.html');
  assert.equal(t[0].hari, 7 - Math.floor((+KINI - Date.parse('2026-11-10T03:00:00Z')) / 864e5));
  assert.deepEqual(tugasSaya({ saya: SAYA, formYudisium: [] }, KINI).filter(x => x.jenis === 'yudisium_form'), []);
});
