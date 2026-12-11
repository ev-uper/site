// Impor data laboratorium dari Excel (pemilik 2026-12-04, tahap 3; site/impor-lab.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { bacaBukuLab, rencanaImporLab, jumlahRencana, KOLOM, LEMBAR } from '../../site/impor-lab.js';

const judul = jenis => KOLOM[jenis].map(k => k[1]);
const RINGKAS = 'Melayani praktikum dan pengujian tanah untuk proyek.';

test('reads the three sheets by header, skips empty rows, collects per-row errors', () => {
  const buku = {
    Laboratorium: [
      judul('lab'),
      ['Laboratorium Mekanika Tanah', RINGKAS, 'lab@contoh.ac.id', 'si2203; SI3105, si2203', 2],
      [null, null, null, null, null],
      ['La', 'pendek', null, 'XX999', 'satu'],
    ],
    Layanan: [
      judul('layanan'),
      ['Laboratorium Mekanika Tanah', 'Uji sondir', 'ASTM D3441', 'per titik', 1250000, '3 hari', null, null, 1, 'Ya'],
      ['Laboratorium Mekanika Tanah', 'Uji geser', null, null, 'Rp 350.000', null, null, null, null, 'tidak'],
      ['Laboratorium Mekanika Tanah', 'U', null, null, '12,5', null, null, null, null, 'mungkin'],
    ],
    Alat: [
      ['Daftar alat'],   // baris judul tidak harus baris pertama
      judul('alat'),
      ['Laboratorium Mekanika Tanah', 'Alat sondir', 'Merek X', 2, 'Perlu perbaikan', 'R. 101', 'Ya', new Date(2026, 2, 15), 12, 'Tidak', null],
      ['Laboratorium Mekanika Tanah', 'Oven', null, -1, 'hilang', null, null, 'kemarin', 0, null, null],
    ],
  };
  const h = bacaBukuLab(buku, { mk: ['SI2203', 'SI3105'] });
  assert.deepEqual(h.hilang, []);
  assert.equal(h.kosong, false);
  assert.equal(h.lab.length, 2);
  assert.deepEqual(h.lab[0], { no: 2, galat: [], data: { nama: 'Laboratorium Mekanika Tanah', ringkasan: RINGKAS,
    kontak_layanan: 'lab@contoh.ac.id', mata_kuliah: ['SI2203', 'SI3105'], urutan: 2 } });
  assert.equal(h.lab[1].no, 4);
  assert.deepEqual(h.lab[1].galat, ['Nama laboratorium 3-120 huruf', 'Ringkasan 20-1500 huruf', 'Kode MK tidak dikenal: XX999',
    'Urutan tampil harus bilangan bulat']);

  assert.deepEqual(h.layanan[0].data, { lab: 'Laboratorium Mekanika Tanah', nama: 'Uji sondir', metode: 'ASTM D3441',
    satuan: 'per titik', tarif: 1250000, lama_kerja: '3 hari', urutan: 1, tampil: true });
  assert.deepEqual(h.layanan[1].data, { lab: 'Laboratorium Mekanika Tanah', nama: 'Uji geser', tarif: 350000, tampil: false });
  assert.equal(h.layanan[2].galat.length, 3);   // tarif, Ya/Tidak, nama terlalu pendek
  assert.match(h.layanan[2].galat[0], /^Tarif ditulis angka/);

  assert.equal(h.alat[0].no, 3);
  assert.deepEqual(h.alat[0].data, { lab: 'Laboratorium Mekanika Tanah', nama: 'Alat sondir', merek_tipe: 'Merek X', lokasi: 'R. 101',
    jumlah: 2, kondisi: 'perlu_perbaikan', kalibrasi_perlu: true, boleh_dipinjam: false, kalibrasi_terakhir: '2026-03-15', kalibrasi_bulan: 12 });
  assert.equal(h.alat[1].galat.length, 4);   // jumlah, kondisi, tanggal, interval
});

test('missing required column is reported; absent or empty sheets are fine', () => {
  const h = bacaBukuLab({ Layanan: [['Laboratorium', 'Tarif (rupiah)'], ['Lab A', 1000]], Alat: [] });
  assert.deepEqual(h.hilang, ['Lembar Layanan: kolom "Jenis uji" tidak ada']);
  assert.deepEqual(h.layanan, []);
  // Baris judul tidak ditemukan (kolom wajib pertama tidak ada): semua kolom wajib dilaporkan.
  const h2 = bacaBukuLab({ Layanan: [['Jenis uji', 'Tarif'], ['Uji', 1000]] });
  assert.deepEqual(h2.hilang, ['Lembar Layanan: kolom "Laboratorium" tidak ada', 'Lembar Layanan: kolom "Jenis uji" tidak ada']);
  assert.equal(bacaBukuLab({}).kosong, true);
});

test('header match ignores case, asterisks, and the bracketed unit', () => {
  const h = bacaBukuLab({ layanan: [['LABORATORIUM*', 'jenis uji*', 'Tarif'], ['Lab Beton', 'Uji tekan', '500.000']] });
  assert.deepEqual(h.layanan[0].data, { lab: 'Lab Beton', nama: 'Uji tekan', tarif: 500000 });
  assert.equal(LEMBAR.layanan, 'Layanan');
});

const ADA = {
  lab: [{ id: 1, nama: 'Laboratorium Mekanika Tanah', ringkasan: RINGKAS, kontak_layanan: null, mata_kuliah: [], urutan: 1 },
        { id: 2, nama: 'Laboratorium Beton', ringkasan: RINGKAS, mata_kuliah: [] }],
  layanan: [{ id: 10, laboratorium_id: 1, nama: 'Uji sondir', tarif: 1000000, satuan: 'per titik', tampil: true }],
  alat: [{ id: 20, laboratorium_id: 1, nama: 'Oven', jumlah: 1, kalibrasi_perlu: true, kalibrasi_bulan: 12 }],
};
const baris = (no, data, galat = []) => ({ no, data, galat });

test('plan: existing rows matched by name, blank cells keep old values, new lab only for admin', () => {
  const hasil = {
    lab: [baris(2, { nama: 'laboratorium  mekanika tanah', kontak_layanan: 'lab@contoh.ac.id' }),
          baris(3, { nama: 'Laboratorium Hidrolika', ringkasan: RINGKAS }),
          baris(4, { nama: 'Laboratorium Beton', ringkasan: RINGKAS })],
    layanan: [baris(2, { lab: 'Laboratorium Mekanika Tanah', nama: 'UJI SONDIR', tarif: 1250000 }),
              baris(3, { lab: 'Laboratorium Hidrolika', nama: 'Uji debit' }),
              baris(4, { lab: 'Laboratorium Mekanika Tanah', nama: 'Uji sondir', tarif: 9 }),
              baris(5, { lab: 'Lab Tak Ada', nama: 'Uji x' })],
    alat: [baris(2, { lab: 'Laboratorium Mekanika Tanah', nama: 'Oven', jumlah: 1 }),
           baris(3, { lab: 'Laboratorium Beton', nama: 'Mesin tekan', kalibrasi_perlu: true })],
  };
  const r = rencanaImporLab(hasil, ADA, { admin: true });
  assert.deepEqual(r.lab.ubah, [{ id: 1, nama: 'Laboratorium Mekanika Tanah', isi: { kontak_layanan: 'lab@contoh.ac.id' } }]);
  assert.deepEqual(r.lab.baru, [{ nama: 'Laboratorium Hidrolika', ringkasan: RINGKAS }]);
  assert.deepEqual(r.layanan.ubah, [{ id: 10, nama: 'Uji sondir', lab: 'Laboratorium Mekanika Tanah', isi: { tarif: 1250000 } }]);
  assert.deepEqual(r.layanan.baru, [{ lab: 'Laboratorium Hidrolika', nama: 'Uji debit' }]);
  assert.equal(r.sama, 2);   // lab Beton tanpa perubahan, alat Oven jumlah sama
  assert.deepEqual(r.lewat.map(x => [x.lembar, x.no]), [['Layanan', 4], ['Layanan', 5]]);
  assert.match(r.lewat[0].alasan, /kembar/);
  assert.deepEqual(r.galat.map(x => [x.lembar, x.no, x.galat[0]]), [['Alat', 3, 'Perlu kalibrasi: isi Interval kalibrasi (bulan)']]);
  assert.equal(jumlahRencana(r), 4);
});

test('plan: lab head edits only their own lab; services need admin (269); Kaprodi may edit tools', () => {
  const hasil = {
    lab: [baris(2, { nama: 'Laboratorium Beton', urutan: 5 }), baris(3, { nama: 'Laboratorium Baru', ringkasan: RINGKAS })],
    layanan: [baris(2, { lab: 'Laboratorium Mekanika Tanah', nama: 'Uji geser' }), baris(3, { lab: 'Laboratorium Beton', nama: 'Uji tekan' })],
    alat: [baris(2, { lab: 'Laboratorium Beton', nama: 'Mesin tekan' })],
  };
  const kalab = rencanaImporLab(hasil, ADA, { labSaya: ['1'] });
  assert.equal(jumlahRencana(kalab), 1);
  assert.deepEqual(kalab.layanan.baru, [{ lab: 'Laboratorium Mekanika Tanah', nama: 'Uji geser' }]);
  assert.deepEqual(kalab.lewat.map(x => x.alasan), ['bukan laboratorium yang Anda kelola', 'lab baru hanya bisa dibuat admin',
    'bukan laboratorium yang Anda kelola', 'bukan laboratorium yang Anda kelola']);

  const kaprodi = rencanaImporLab(hasil, ADA, { kaprodi: true });
  assert.deepEqual(kaprodi.alat.baru, [{ lab: 'Laboratorium Beton', nama: 'Mesin tekan' }]);
  assert.equal(kaprodi.layanan.baru.length, 0);

  // Admin bukan dosen (Admin prodi): sejak 269 (pemilik 2026-12-07) boleh lab, alat, dan layanan (tarif), sama dengan admin dosen.
  const adminNonDosen = rencanaImporLab(hasil, ADA, { admin: true });
  assert.deepEqual(adminNonDosen.layanan.baru.map(x => x.nama), ['Uji geser', 'Uji tekan']);
  assert.deepEqual(adminNonDosen.lewat, []);
  assert.equal(adminNonDosen.lab.ubah.length + adminNonDosen.lab.baru.length, 2);
});

test('rows with errors go to galat and are never saved', () => {
  const r = rencanaImporLab({ lab: [baris(2, { nama: 'Lab' }, ['Nama laboratorium 3-120 huruf'])], layanan: [], alat: [] }, ADA, { admin: true });
  assert.equal(jumlahRencana(r), 0);
  assert.deepEqual(r.galat, [{ lembar: 'Laboratorium', no: 2, nama: 'Lab', galat: ['Nama laboratorium 3-120 huruf'] }]);
  const tanpaRingkas = rencanaImporLab({ lab: [baris(2, { nama: 'Laboratorium Baru' })] }, ADA, { admin: true });
  assert.deepEqual(tanpaRingkas.galat[0].galat, ['Ringkasan wajib untuk lab baru']);
});

test('267: Klien and Sertifikat sheets are read and checked per row', () => {
  const h = bacaBukuLab({
    Klien: [judul('klien'),
      ['Laboratorium Beton', 'PT Contoh Karya', 'Uji kuat tekan beton gedung', 2025, 'Ya', 'kontrak 12/2025'],
      ['Laboratorium Beton', 'Dinas PU', 'Uji tanah', 'dua ribu', 'mungkin', null],
      ['Laboratorium Beton', 'X', 'Uji', 1980, null, null]],
    Sertifikat: [judul('sertifikat'),
      ['Laboratorium Beton', 'Akreditasi SNI ISO/IEC 17025:2017', 'KAN', 'LP-123-IDN', 'Uji beton', new Date(2028, 4, 31), 'https://contoh.id/lp', 'Ya'],
      ['Laboratorium Beton', 'Sertifikat lain', null, null, null, 'kemarin', 'http://tidak-aman', null]],
  });
  assert.deepEqual(h.hilang, []);
  assert.equal(h.kosong, false);
  assert.deepEqual(h.klien[0].data, { lab: 'Laboratorium Beton', instansi: 'PT Contoh Karya', pekerjaan: 'Uji kuat tekan beton gedung',
    tahun: 2025, boleh_tampil: true, keterangan: 'kontrak 12/2025' });
  assert.deepEqual(h.klien[1].galat, ['Tahun harus bilangan bulat 1990-2100', 'Boleh tampil di situs "mungkin": isi Ya atau Tidak']);
  assert.deepEqual(h.klien[2].galat, ['Instansi/klien 2-200 huruf', 'Tahun harus bilangan bulat 1990-2100']);
  assert.deepEqual(h.sertifikat[0].data, { lab: 'Laboratorium Beton', nama: 'Akreditasi SNI ISO/IEC 17025:2017', penerbit: 'KAN',
    nomor: 'LP-123-IDN', ruang_lingkup: 'Uji beton', berlaku_sampai: '2028-05-31', tautan: 'https://contoh.id/lp', tampil: true });
  assert.equal(h.sertifikat[1].galat.length, 1);   // tanggal salah; tautan diperiksa hanya bila tak ada galat lain
  assert.match(h.sertifikat[1].galat[0], /bukan tanggal/);
  const t = bacaBukuLab({ Sertifikat: [judul('sertifikat'), ['Laboratorium Beton', 'Sertifikat lain', null, null, null, null, 'http://x.id', null]] });
  assert.match(t.sertifikat[0].galat[0], /^Tautan harus alamat https/);
});

test('267: plan matches clients on institution + work + year, certificates on name; rights as services', () => {
  const ada = { ...ADA,
    klien: [{ id: 30, laboratorium_id: 2, instansi: 'PT Contoh Karya', pekerjaan: 'Uji tekan', tahun: 2025, boleh_tampil: false }],
    sertifikat: [{ id: 40, laboratorium_id: 2, nama: 'Akreditasi KAN', nomor: 'LP-1', tampil: true }] };
  const hasil = {
    klien: [baris(2, { lab: 'Laboratorium Beton', instansi: 'pt contoh  karya', pekerjaan: 'UJI TEKAN', tahun: 2025, boleh_tampil: true }),
            baris(3, { lab: 'Laboratorium Beton', instansi: 'PT Contoh Karya', pekerjaan: 'Uji tekan', tahun: 2026 }),
            baris(4, { lab: 'Laboratorium Mekanika Tanah', instansi: 'Dinas PU', pekerjaan: 'Sondir', tahun: 2024 })],
    sertifikat: [baris(2, { lab: 'Laboratorium Beton', nama: 'akreditasi kan', nomor: 'LP-1' }),
                 baris(3, { lab: 'Laboratorium Beton', nama: 'Sertifikat ISO 9001', berlaku_sampai: '2027-01-31' })],
  };
  const r = rencanaImporLab(hasil, ada, { labSaya: ['2'] });   // kepala Lab Beton
  assert.deepEqual(r.klien.ubah, [{ id: 30, nama: 'PT Contoh Karya: Uji tekan (2025)', lab: 'Laboratorium Beton', isi: { boleh_tampil: true } }]);
  assert.deepEqual(r.klien.baru, [{ lab: 'Laboratorium Beton', instansi: 'PT Contoh Karya', pekerjaan: 'Uji tekan', tahun: 2026 }]);
  assert.deepEqual(r.lewat.map(x => [x.lembar, x.nama, x.alasan]),
    [['Klien', 'Dinas PU: Sondir (2024)', 'bukan laboratorium yang Anda kelola']]);
  assert.deepEqual(r.sertifikat.ubah, []);   // nomor sama -> tanpa perubahan
  assert.deepEqual(r.sertifikat.baru, [{ lab: 'Laboratorium Beton', nama: 'Sertifikat ISO 9001', berlaku_sampai: '2027-01-31' }]);
  assert.equal(r.sama, 1);
  assert.equal(jumlahRencana(r), 3);
  // Admin bukan dosen (Admin prodi): sejak 269 boleh mengubah klien/sertifikat, sama dengan admin lain.
  const adm = rencanaImporLab(hasil, ada, { admin: true });
  assert.equal(jumlahRencana(adm), 4);   // 3 milik kepala Lab Beton + klien Dinas PU (Lab Mekanika Tanah)
  assert.equal(adm.lewat.length, 0);
  // Tanpa hak admin dan bukan kepala lab: semua dilewati.
  assert.equal(jumlahRencana(rencanaImporLab(hasil, ada, {})), 0);
});
