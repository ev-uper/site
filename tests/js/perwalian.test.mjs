// Perwalian (instal-lengkap.sql, pemilik 2026-11-26; site/perwalian.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { bacaCsv, barisMahasiswa, semesterDariNama, urutSemester, teksSm, ipkRendah, rekapWali, lembarWali, tugasPerwalian }
  from '../../site/perwalian.js';
import { tugasSaya } from '../../site/tugas-saya.js';

// Bentuk ekspor SIAKAD (2026-11-26): titik koma, judul berkutip, nama berkutip, angkatan baru tanpa SKS/IPK.
const CSV = 'No;NIM;Nama;Email;"Tahun Masuk";"SKS Total";IPK\r\n'
  + '1;104120072;"ESTER, CONTOH";a@x.id;2020;145;2.25\r\n'
  + '2;104123049;RANIA;r@x.id;2023;138;3.83\r\n'
  + '3;104126041;"ABI ""LUCKY"" PUTRA";l@x.id;2026;;\r\n\r\n';

test('bacaCsv + barisMahasiswa: ekspor SIAKAD titik koma dan kutip', () => {
  const t = bacaCsv(CSV);
  assert.equal(t.length, 4);
  const r = barisMahasiswa(t);
  assert.deepEqual(r.galat, []);
  assert.deepEqual(r.kolom.sort(), ['angkatan', 'email', 'ipk', 'nama', 'nim', 'sks']);
  assert.deepEqual(r.baris[0], { nim: '104120072', nama: 'ESTER, CONTOH', email: 'a@x.id', angkatan: '2020', sks: '145', ipk: '2.25' });
  assert.equal(r.baris[2].nama, 'ABI "LUCKY" PUTRA');
  assert.equal(r.baris[2].sks, '');
  // Koma sebagai pemisah dan kolom wali (bila SIUP menentukan wali).
  const k = barisMahasiswa(bacaCsv('NIM,Nama,Dosen Wali\n104120072,Ester,adi@contoh.ac.id\n'));
  assert.equal(k.baris[0].wali, 'adi@contoh.ac.id');
  assert.match(barisMahasiswa([['a', 'b']]).galat[0], /Kolom NIM/);
});

test('semester dari nama berkas: tahun = awal tahun akademik', () => {
  assert.deepEqual(semesterDariNama('2026_ganjil.csv'), { ts: 2027, sm: 'Ganjil' });
  assert.deepEqual(semesterDariNama('2025_genap.csv'), { ts: 2026, sm: 'Genap' });
  assert.equal(teksSm(semesterDariNama('2021_Ganjil.xlsx')), '2021/2022 Ganjil');
  assert.equal(semesterDariNama('daftar.csv'), null);
  assert.ok(urutSemester({ ts: 2026, sm: 'Genap' }) < urutSemester({ ts: 2027, sm: 'Ganjil' }));
});

test('IPK rendah, rekap per wali, lembar untuk SIUP', () => {
  assert.equal(ipkRendah({ ipk: 1.85, sks_total: 70 }), true);
  assert.equal(ipkRendah({ ipk: 0, sks_total: null }), false);      // mahasiswa baru tanpa nilai
  assert.equal(ipkRendah({ ipk: null }), false);
  const rows = [{ nim: '1', nama: 'A', wali: 'Budi', wali_id: 'b', pertemuan: 2, minimal: 2, ipk: 3, sks_total: 40, angkatan: 2024 },
                { nim: '2', nama: 'B', wali: 'Adi', wali_id: 'a', pertemuan: 0, minimal: 2, ipk: 1.5, sks_total: 40, angkatan: 2024 },
                { nim: '3', nama: 'C', wali: null, wali_id: null, pertemuan: 0, minimal: 2, ipk: null, angkatan: 2026 }];
  assert.deepEqual(rekapWali(rows), [{ wali: 'Adi', jumlah: 1, cukup: 0, belum: 1, ipk_rendah: 1 },
    { wali: 'Budi', jumlah: 1, cukup: 1, belum: 0, ipk_rendah: 0 }, { wali: '(belum ada wali)', jumlah: 1, cukup: 0, belum: 1, ipk_rendah: 0 }]);
  assert.deepEqual(lembarWali(rows, [{ id: 'a', nidn: '0011' }])[2], ['2', 'B', 2024, 'Adi', '0011']);
});

test('Tugas saya perwalian: setelah separuh semester, bila ada yang belum minimal', () => {
  const t = { ts: 2027, semester: 'Ganjil', awal: '2026-09-01', akhir: '2027-03-01', minimal: 2, total: 3,
              belum: [{ nim: '1', nama: 'Ani', n: 0 }, { nim: '2', nama: 'Budi', n: 1 }] };
  assert.equal(tugasPerwalian(t, new Date('2026-10-15T00:00:00Z')), null);   // belum separuh
  const x = tugasPerwalian(t, new Date('2026-12-15T00:00:00Z'));
  assert.equal(x.judul, 'Perwalian: 2 dari 3 mahasiswa belum 2 kali bertemu semester ini');
  assert.equal(x.rinci, 'Ani, Budi');
  assert.equal(tugasPerwalian({ ...t, belum: [] }, new Date('2026-12-15T00:00:00Z')), null);
  const s = tugasSaya({ saya: { id: 'x', nidn: '1', peran: 'dosen', dtps: false }, perwalian: t }, new Date('2026-12-15T00:00:00Z'))
    .filter(y => y.jenis === 'perwalian');
  assert.equal(s.length, 1);
  assert.equal(s[0].href, 'perwalian.html');
});

// 235 (pemilik 2026-12-01): indikator studi untuk dosen wali (butir 44/45).
import { semesterKe, indikatorStudi, SKS_LULUS, SEMESTER_TEPAT } from '../../site/perwalian.js';
test('semester ke: angkatan 2023 di Ganjil 2023/2024 = 1, Genap 2026/2027 = 8, Ganjil 2027/2028 = 9', () => {
  assert.equal(semesterKe(2023, { ts: 2024, sm: 'Ganjil' }), 1);
  assert.equal(semesterKe(2023, { ts: 2024, sm: 'Genap' }), 2);
  assert.equal(semesterKe(2023, { ts: 2027, sm: 'Genap' }), 8);
  assert.equal(semesterKe(2023, { ts: 2028, sm: 'Ganjil' }), 9);
  assert.equal(semesterKe(null, { ts: 2028, sm: 'Ganjil' }), null);
  assert.equal(semesterKe(2030, { ts: 2028, sm: 'Ganjil' }), null);
  assert.equal(SKS_LULUS, 144); assert.equal(SEMESTER_TEPAT, 8);
});
test('indikator studi: lewat 8 semester belum lulus, IPK rendah, lulus', () => {
  const s = { ts: 2028, sm: 'Ganjil' };
  assert.deepEqual(indikatorStudi({ angkatan: 2023, ipk: 3.1, sks_total: 130 }, s).map(x => x.kelas), ['merah']);
  assert.match(indikatorStudi({ angkatan: 2023, ipk: 3.1, sks_total: 130 }, s)[0].teks, /semester ke-9/);
  assert.deepEqual(indikatorStudi({ angkatan: 2025, ipk: 1.8, sks_total: 40 }, s).map(x => x.teks), ['IPK di bawah 2,00']);
  assert.deepEqual(indikatorStudi({ angkatan: 2025, ipk: 3, sks_total: 40 }, s), []);
  assert.deepEqual(indikatorStudi({ angkatan: 2020, ipk: 1.5 }, s, '2027-08-01'), [{ teks: 'lulus', kelas: 'hijau' }]);
});
