// Inventaris dan K3 laboratorium (199, pemilik 2026-11-27).
import test from 'node:test';
import assert from 'node:assert/strict';
import { kalibrasiBerikut, statusKalibrasi, sudahInduksi, rekapLab, tugasLab, csvAlat,
  rupiah, bacaTarif, periksaLayanan, bolehLayanan, bolehDataLab, periksaPermintaan, periksaTanggapan, csvPermintaan } from '../../site/lab.js';

const kini = new Date('2026-11-27T03:00:00Z');
const A = (id, lab, o = {}) => ({ id, laboratorium_id: lab, nama: 'Alat ' + id, jumlah: 1, kondisi: 'baik', kalibrasi_perlu: false, ...o });

test('kalibrasi berikut: tambah bulan, akhir bulan dijaga; status lewat/segera/tepat/belum', () => {
  assert.equal(kalibrasiBerikut(A(1, 1, { kalibrasi_perlu: true, kalibrasi_terakhir: '2025-12-15', kalibrasi_bulan: 12 })), '2026-12-15');
  assert.equal(kalibrasiBerikut(A(1, 1, { kalibrasi_perlu: true, kalibrasi_terakhir: '2026-01-31', kalibrasi_bulan: 1 })), '2026-02-28');
  assert.equal(statusKalibrasi(A(1, 1, { kalibrasi_perlu: true, kalibrasi_terakhir: '2025-12-15', kalibrasi_bulan: 12 }), kini), 'segera');
  assert.equal(statusKalibrasi(A(1, 1, { kalibrasi_perlu: true, kalibrasi_terakhir: '2025-06-01', kalibrasi_bulan: 12 }), kini), 'lewat');
  assert.equal(statusKalibrasi(A(1, 1, { kalibrasi_perlu: true, kalibrasi_terakhir: '2026-10-01', kalibrasi_bulan: 12 }), kini), 'tepat');
  assert.equal(statusKalibrasi(A(1, 1, { kalibrasi_perlu: true }), kini), 'belum');
  assert.equal(statusKalibrasi(A(1, 1), kini), '');
});

test('sudah induksi: NIM di sesi lab yang sama saja', () => {
  const ind = [{ laboratorium_id: 1, peserta_nim: ['105219001'] }];
  assert.ok(sudahInduksi('105219001', 1, ind));
  assert.ok(!sudahInduksi('105219001', 2, ind));
  assert.ok(!sudahInduksi('', 1, ind));
});

test('rekap per lab: unit baik, kalibrasi, riwayat dan induksi dalam rentang', () => {
  const lab = [{ id: 1, nama: 'Bahan' }, { id: 2, nama: 'Hidrolika' }];
  const alat = [A(1, 1, { jumlah: 3 }), A(2, 1, { jumlah: 1, kondisi: 'rusak', kalibrasi_perlu: true, kalibrasi_terakhir: '2025-01-01', kalibrasi_bulan: 12 }),
    A(3, 2, { kalibrasi_perlu: true, kalibrasi_terakhir: '2026-10-01', kalibrasi_bulan: 12 })];
  const perawatan = [{ alat_id: 2, tanggal: '2026-03-01', jenis: 'perbaikan' }, { alat_id: 3, tanggal: '2026-10-01', jenis: 'kalibrasi' }, { alat_id: 1, tanggal: '2025-01-01', jenis: 'perawatan' }];
  const induksi = [{ laboratorium_id: 1, tanggal: '2026-09-05', peserta_nim: ['1', '2'], jumlah_lain: 3 }, { laboratorium_id: 1, tanggal: '2026-09-12', peserta_nim: ['2', '3'] }];
  const r = rekapLab({ lab, alat, perawatan, induksi }, { dari: '2026-01-01', sampai: '2026-12-31' }, kini);
  assert.deepEqual(r.map(x => [x.nama, x.jenisAlat, x.unit, x.unitBaik, x.persenBaik, x.perluKalibrasi, x.kalibrasiTepat, x.kalibrasiLewat, x.perawatan, x.sesiInduksi, x.pesertaInduksi]),
    [['Bahan', 2, 4, 3, 75, 1, 0, 1, 1, 2, 6], ['Hidrolika', 1, 1, 1, 100, 1, 1, 0, 1, 0, 0]]);
});

test('tugas lab: kalibrasi, alat rusak, pinjaman telat; hanya lab saya', () => {
  const lab = [{ id: 1, nama: 'Bahan' }, { id: 2, nama: 'Hidrolika' }];
  const alat = [A(1, 1, { kalibrasi_perlu: true, kalibrasi_terakhir: '2025-12-15', kalibrasi_bulan: 12 }), A(2, 1, { kondisi: 'rusak' }), A(3, 2, { kondisi: 'rusak' })];
  const pinjam = [{ alat_id: 1, peminjam: 'Ani', tanggal_pinjam: '2026-11-10', rencana_kembali: '2026-11-20' }, { alat_id: 3, peminjam: 'Budi', tanggal_pinjam: '2026-11-10', rencana_kembali: '2026-11-20' }];
  const t = tugasLab({ alat, pinjam, lab, labSaya: [1] }, kini);
  assert.deepEqual(t.map(x => x.judul), ['Kalibrasi alat: 1 segera jatuh tempo', 'Alat perlu perbaikan atau rusak: 1', 'Pinjaman alat lewat tanggal kembali: 1']);
  assert.equal(t[0].hari, 18);
  assert.equal(t[2].hari, -7);
  assert.equal(tugasLab({ alat, pinjam, lab }, kini)[1].judul, 'Alat perlu perbaikan atau rusak: 2');
});

test('CSV inventaris urut lab dan nama, dengan status kalibrasi', () => {
  const c = csvAlat([A(2, 2, { nama: 'Flume' }), A(1, 1, { nama: 'UTM', kalibrasi_perlu: true, kalibrasi_terakhir: '2026-10-01', kalibrasi_bulan: 12 })],
    [{ id: 1, nama: 'Bahan' }, { id: 2, nama: 'Hidrolika' }], kini);
  const b = c.slice(1).split('\r\n');
  assert.equal(b[1], '"Bahan";"UTM";"";"1";"Baik";"";"2026-10-01";"2027-10-01";"tepat"');
  assert.equal(b[2], '"Hidrolika";"Flume";"";"1";"Baik";"";"";"";""');
});

// Peminjaman daring (204, pemilik 2026-11-28: cukup persetujuan kepala lab).
test('sisaUnit, pinjamTerjadi, tugas pengajuan dan telat hanya status dipinjam', async () => {
  const { sisaUnit, pinjamTerjadi } = await import('../../site/lab.js');
  const alat = { id: 1, laboratorium_id: 7, nama: 'TS', jumlah: 3, kondisi: 'baik' };
  const P = [{ id: 1, alat_id: 1, status: 'disetujui', jumlah: 1, tanggal_pinjam: '2026-12-01', rencana_kembali: '2026-12-05' },
    { id: 2, alat_id: 1, status: 'dipinjam', jumlah: 1, tanggal_pinjam: '2026-11-20', rencana_kembali: '2026-12-02' },
    { id: 3, alat_id: 1, status: 'diajukan', jumlah: 2, tanggal_pinjam: '2026-12-03', rencana_kembali: '2026-12-04' },
    { id: 4, alat_id: 1, status: 'kembali', jumlah: 1, tanggal_pinjam: '2026-12-01', kembali_pada: '2026-12-01' },
    { id: 5, alat_id: 1, jumlah: 1, tanggal_pinjam: '2026-12-02', rencana_kembali: '2026-12-02' }];   // baris lama tanpa status = dipinjam
  assert.equal(sisaUnit(alat, P, '2026-12-02'), 0);
  assert.equal(sisaUnit(alat, P, '2026-12-03', '2026-12-04'), 2);
  assert.equal(sisaUnit(alat, P, '2026-12-03', '2026-12-04', 1), 3);
  assert.deepEqual(P.map(pinjamTerjadi), [false, true, false, true, true]);
  const kini = new Date('2026-12-04T03:00:00Z');
  const t = tugasLab({ alat: [alat], pinjam: [{ ...P[1], peminjam: 'A' }, { ...P[2], peminjam: 'B' }, { ...P[0], rencana_kembali: '2026-12-01', peminjam: 'C' }],
    lab: [{ id: 7, nama: 'Lab' }] }, kini).map(x => x.judul);
  assert.deepEqual(t, ['Pinjaman alat lewat tanggal kembali: 1', 'Pengajuan pinjam alat menunggu: 1']);
  const r = rekapLab({ lab: [{ id: 7, nama: 'Lab' }], alat: [alat], pinjam: P })[0];
  assert.equal(r.pinjam, 3);
});

// Layanan pengujian dan tarif (243, pemilik 2026-12-02).
test('rupiah: titik pemisah ribuan, sama dengan halaman_publik.rupiah', () => {
  assert.equal(rupiah(1250000), 'Rp 1.250.000');
  assert.equal(rupiah(500), 'Rp 500');
  assert.equal(rupiah(0), 'Rp 0');
});

test('bacaTarif: kosong = null, angka dengan/tanpa titik dan "Rp", tolak desimal dan koma', () => {
  assert.deepEqual(bacaTarif(''), { tarif: null });
  assert.deepEqual(bacaTarif('  '), { tarif: null });
  assert.deepEqual(bacaTarif('350000'), { tarif: 350000 });
  assert.deepEqual(bacaTarif('350.000'), { tarif: 350000 });
  assert.deepEqual(bacaTarif('Rp 1.250.000'), { tarif: 1250000 });
  assert.deepEqual(bacaTarif('rp.75000'), { tarif: 75000 });
  for (const t of ['350,000', '350.00', '35.0000', '-5', 'gratis', '1.000.000.000.000']) assert.ok(bacaTarif(t).galat, t);
});

test('periksaLayanan: batas sama dengan check tabel lab_layanan', () => {
  assert.equal(periksaLayanan({ nama: 'Uji sondir', tarif: null }), '');
  assert.equal(periksaLayanan({ nama: 'Uji sondir', tarif: 0 }), '');
  assert.match(periksaLayanan({ nama: ' x ' }), /minimal 2/);
  assert.match(periksaLayanan({ nama: 'a'.repeat(201) }), /200/);
  assert.match(periksaLayanan({ nama: 'Uji', satuan: 's'.repeat(61) }), /Satuan/);
  assert.match(periksaLayanan({ nama: 'Uji', lama_kerja: 'l'.repeat(61) }), /Lama/);
  assert.match(periksaLayanan({ nama: 'Uji', syarat_contoh: 's'.repeat(501) }), /Syarat/);
  assert.match(periksaLayanan({ nama: 'Uji', keterangan: 'k'.repeat(501) }), /Keterangan/);
  assert.match(periksaLayanan({ nama: 'Uji', tarif: 1.5 }), /Tarif/);
});

test('bolehDataLab (269): semua admin semua lab, kepala lab hanya lab miliknya, lainnya tidak', () => {
  assert.equal(bolehDataLab({ admin: true }, 7), true);       // Pengelola prodi dan Admin prodi
  assert.equal(bolehDataLab({ labSaya: [2, '3'] }, 3), true);
  assert.equal(bolehDataLab({ labSaya: [2] }, 3), false);
  assert.equal(bolehDataLab({}, 3), false);                    // dosen biasa
  assert.equal(bolehDataLab({ admin: true }, null), false);
});

test('bolehLayanan (permintaan uji, 244): admin dosen semua lab, kepala lab hanya lab miliknya, lainnya tidak', () => {
  assert.equal(bolehLayanan({ adminDosen: true }, 7), true);
  assert.equal(bolehLayanan({ labSaya: [2, '3'] }, 3), true);
  assert.equal(bolehLayanan({ labSaya: [2] }, 3), false);
  assert.equal(bolehLayanan({}, 3), false);                  // admin non-dosen / dosen biasa
  assert.equal(bolehLayanan({ adminDosen: true }, null), false);
});

// Permintaan pengujian dari publik (244, pemilik 2026-12-02).
test('periksaPermintaan: sama dengan pemeriksaan ajukan_permintaan_uji', () => {
  const sah = { lab: '1', nama: 'Ani', email: 'ani@contoh.co.id', rincian: 'Uji kuat tekan 6 silinder' };
  assert.equal(periksaPermintaan(sah, '2026-12-03'), '');
  assert.equal(periksaPermintaan({ ...sah, telepon: '+62 812-3456 789', jumlah: '6', tanggal: '2026-12-03' }, '2026-12-03'), '');
  assert.match(periksaPermintaan({ ...sah, lab: '' }), /laboratorium/);
  assert.match(periksaPermintaan({ ...sah, nama: 'A' }), /nama/);
  assert.match(periksaPermintaan({ ...sah, email: 'ani@contoh' }), /email/);
  assert.match(periksaPermintaan({ ...sah, telepon: 'telp kantor' }), /telepon/);
  assert.match(periksaPermintaan({ ...sah, jumlah: '1.5' }), /Jumlah/);
  assert.match(periksaPermintaan({ ...sah, rincian: 'uji' }), /minimal 10/);
  assert.match(periksaPermintaan({ ...sah, rincian: 'x'.repeat(2001) }), /2000/);
  assert.match(periksaPermintaan({ ...sah, tanggal: '2026-12-02' }, '2026-12-03'), /sebelum hari ini/);
});

test('periksaTanggapan: ditolak wajib alasan, status dikenal', () => {
  assert.equal(periksaTanggapan('diproses', ''), '');
  assert.equal(periksaTanggapan('ditolak', 'Alat sedang dikalibrasi'), '');
  assert.match(periksaTanggapan('ditolak', ' ok '), /alasan/);
  assert.match(periksaTanggapan('hilang', ''), /Status/);
  assert.match(periksaTanggapan('selesai', 'c'.repeat(1001)), /1000/);
});

test('csvPermintaan: BOM, titik koma, nama lab dan label status', () => {
  const csv = csvPermintaan([{ kode: 'K1', diajukan_pada: '2026-12-03T02:00:00Z', laboratorium_id: 1, layanan_nama: 'Uji "A"', nama: 'Ani',
    email: 'a@b.co', status: 'selesai', selesai_pada: '2026-12-10T01:00:00Z' }], [{ id: 1, nama: 'Lab Beton' }]);
  assert.ok(csv.startsWith('﻿"Kode";'));
  const baris = csv.split('\r\n')[1];
  assert.equal(baris, '"K1";"2026-12-03";"Lab Beton";"Uji ""A""";"Ani";"";"a@b.co";"";"";"";"Selesai";"";"2026-12-10"');
});

test('tugasLab: permintaan baru milik lab sendiri, menuju halaman kelola permintaan', () => {
  const lab = [{ id: 1, nama: 'Lab Beton' }, { id: 2, nama: 'Lab Air' }];
  const permintaan = [{ laboratorium_id: 1, layanan_nama: 'Uji tekan', nama: 'Ani', instansi: 'CV A', status: 'baru' },
    { laboratorium_id: 2, layanan_nama: 'Uji debit', nama: 'Budi', status: 'baru' },
    { laboratorium_id: 1, layanan_nama: 'Uji slump', nama: 'Cici', status: 'diproses' }];
  const t = tugasLab({ lab, permintaan, labSaya: [1] }).find(x => x.href === 'kelola-permintaan-uji.html');
  assert.equal(t.judul, 'Permintaan pengujian baru: 1');
  assert.match(t.rinci, /Uji tekan \(Lab Beton\) dari Ani, CV A/);
  assert.equal(tugasLab({ lab, permintaan, labSaya: null }).find(x => x.href)?.judul, 'Permintaan pengujian baru: 2');
  assert.equal(tugasLab({ lab, permintaan: [], labSaya: [1] }).length, 0);
});

test('267: periksaKlien dan periksaSertifikat sama dengan check tabel', async () => {
  const { periksaKlien, periksaSertifikat } = await import('../../site/lab.js');
  assert.equal(periksaKlien({ instansi: 'PT A', pekerjaan: 'Uji tekan', tahun: 2025 }), '');
  assert.match(periksaKlien({ instansi: 'A', pekerjaan: 'Uji', tahun: 2025 }), /instansi/);
  assert.match(periksaKlien({ instansi: 'PT A', pekerjaan: 'Uji', tahun: 1989 }), /Tahun/);
  assert.match(periksaKlien({ instansi: 'PT A', pekerjaan: 'x'.repeat(301), tahun: 2025 }), /300/);
  assert.equal(periksaSertifikat({ nama: 'Akreditasi KAN', berlaku_sampai: '2027-05-31', tautan: 'https://kan.or.id/x' }), '');
  assert.match(periksaSertifikat({ nama: 'Akreditasi KAN', tautan: 'http://kan.or.id' }), /https/);
  assert.match(periksaSertifikat({ nama: 'Akreditasi KAN', berlaku_sampai: '31/05/2027' }), /tanggal/);
  assert.match(periksaSertifikat({ nama: 'K' }), /minimal 2/);
});
