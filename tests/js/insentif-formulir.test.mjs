// 264: Formulir Pengajuan Insentif Publikasi Dosen (site/insentif-formulir.js), lampiran memo ke Dekan (pemilik 2026-12-04).
import test from 'node:test';
import assert from 'node:assert/strict';
import { tebakFormulir, kurangFormulir, isiFormulir, namaBerkasFormulir, tanggalFormulir, JENIS_FORMULIR, modelFormulir } from '../../site/insentif-formulir.js';
import { tugasInsentif } from '../../site/insentif.js';

const polos = xml => xml.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

test('guess from the publication: Scopus quartile, Sinta pair, books; unknown stays empty', () => {
  assert.deepEqual(tebakFormulir({ jenis: 'jurnal', indeksasi: 'scopus_q2' }), { jenis: 'jurnal_int', kuartil: 'Q2', sintaPilihan: ['1', '2', '3', '4', '5', '6'] });
  assert.deepEqual(tebakFormulir({ jenis: 'jurnal', indeksasi: 'sinta_1_2' }), { jenis: 'jurnal_nas', kuartil: '', sintaPilihan: ['1', '2'] });
  assert.equal(tebakFormulir({ jenis: 'prosiding', indeksasi: 'wos' }).jenis, 'prosiding_int');
  assert.equal(tebakFormulir({ jenis: 'prosiding', indeksasi: 'wos' }).kuartil, '');
  assert.equal(tebakFormulir({ jenis: 'bab_buku' }).jenis, 'bab_buku');
  assert.equal(tebakFormulir({ jenis: 'jurnal', indeksasi: 'tidak_terindeks' }).jenis, '');   // jurnal UPer atau lainnya: dipilih dosen
  assert.equal(Object.keys(JENIS_FORMULIR).length, 6);
});

test('missing items: by type, grant yes/no, programme of students from outside the programme', () => {
  assert.deepEqual(kurangFormulir({}), ['jenis publikasi']);
  assert.deepEqual(kurangFormulir({ jenis: 'jurnal_nas' }), ['peringkat Sinta', 'luaran hibah penelitian (ya/tidak)']);
  assert.deepEqual(kurangFormulir({ jenis: 'jurnal_int', kuartil: 'Q1', hibah: true }), ['nama hibah penelitian']);
  assert.deepEqual(kurangFormulir({ jenis: 'bab_buku', hibah: false }), ['nama buku', 'ISBN', 'penerbit']);
  const mhs = [{ nim: '1', nama: 'A', sipil: true }, { nim: '2', nama: 'B', sipil: false }];
  assert.deepEqual(kurangFormulir({ jenis: 'jurnal_uper', hibah: false }, mhs), ['program studi penulis mahasiswa']);
  assert.deepEqual(kurangFormulir({ jenis: 'jurnal_uper', hibah: false, prodi_mahasiswa: { 2: 'Teknik Lingkungan' } }, mhs), []);
});

test('Word body: ticked type and Sinta, journal details, corresponding author, students, grant, place and date', () => {
  const t = polos(isiFormulir({ dosen: { nama: 'Dr. Adi', nip: '990001' }, prodi: 'Teknik Contoh', institusi: 'Universitas Contoh', kota: 'Jakarta',
    tanggal: '4 Desember 2026', korespondensi: true,
    karya: { judul: 'Debit banjir', nama_terbitan: 'Jurnal Air', volume: '9', nomor: '1', halaman: '10-20', doi: '10.1/abc' },
    mahasiswa: [{ nim: '104122001', nama: 'Ani', sipil: true }, { nim: '105122002', nama: 'Budi', sipil: false }],
    f: { jenis: 'jurnal_nas', sinta: '2', issn: '1234-5678', institusi_penerbit: 'Univ X', hibah: true, nama_hibah: 'Skema FPR',
         prodi_mahasiswa: { 105122002: 'Teknik Lingkungan' } } }));
  assert.match(t, /FORMULIR PENGAJUAN INSENTIF PUBLIKASI DOSEN/);
  assert.match(t, /☒ Jurnal Nasional Terakreditasi DIKTI/);
  assert.match(t, /☐ Sinta 1 ☒ Sinta 2 ☐ Sinta 3/);
  assert.match(t, /☐ Jurnal Internasional Terindeks SCOPUS/);
  assert.match(t, /Nama Jurnal: Jurnal Air ISSN: 1234-5678 Volume: 9, No\. 1 Halaman: 10-20 URL: https:\/\/doi\.org\/10\.1\/abc Institusi yang menerbitkan: Univ X/);
  assert.match(t, /☒ Dosen Universitas Contoh menjadi corresponding author/);
  assert.match(t, /☒ Terdapat mahasiswa Universitas Contoh/);
  assert.match(t, /1\. Nama Mahasiswa: Ani Program Studi: Teknik Contoh NIM: 104122001/);
  assert.match(t, /2\. Nama Mahasiswa: Budi Program Studi: Teknik Lingkungan NIM: 105122002/);
  assert.match(t, /☐ Tidak terdapat nama mahasiswa/);
  assert.match(t, /☒ Publikasi merupakan luaran .* Nama Hibah Penelitian: Skema FPR ☐ Publikasi bukan/);
  assert.match(t, /Jakarta, 4 Desember 2026 Pengaju \( Dr\. Adi \)/);
  // Buku: rincian buku terisi, rincian jurnal kosong; tanpa mahasiswa: "tidak terdapat" dicentang.
  const b = polos(isiFormulir({ dosen: { nama: 'X' }, karya: { judul: 'Buku', nama_terbitan: 'Harus kosong' }, mahasiswa: [],
    f: { jenis: 'buku', isbn: '978-1', penerbit: 'Penerbit P', jumlah_halaman: '200', hibah: false } }));
  assert.match(b, /☒ Buku Referensi \/ Monograf ISBN: 978-1 Penerbit: Penerbit P Jumlah Halaman: 200/);
  assert.match(b, /Nama Jurnal: ISSN:/);
  assert.match(b, /☐ Terdapat mahasiswa/); assert.match(b, /☒ Tidak terdapat/); assert.match(b, /☒ Publikasi bukan/);
  assert.match(b, /☐ Dosen Universitas menjadi corresponding author/);   // bukan penulis korespondensi; institusi kosong -> "Universitas"
});

test('file name and WIB date', () => {
  assert.equal(namaBerkasFormulir('Dr. Adi, S.T.', 'Debit banjir: studi kasus'), 'Formulir_Insentif_Dr_Adi_S_T_Debit_banjir_studi_kasus.docx');
  assert.equal(tanggalFormulir(new Date('2026-12-04T20:00:00Z')), '5 Desember 2026');
});

test('Tugas saya: incomplete form reminds the claimant (only when the form column exists)', () => {
  const karya = new Map([['k1', { judul: 'A' }], ['k2', { judul: 'B' }]]);
  const t = tugasInsentif({ saya: { id: 'd' }, karya, bukti: new Map([['k1', [{ jenis: 'naskah' }, { jenis: 'indeksasi' }, { jenis: 'loa' }, { jenis: 'pernyataan' }]]]),
    klaim: [{ karya_id: 'k1', pengklaim_id: 'd', status: 'siap', formulir: { jenis: 'jurnal_int' } },
            { karya_id: 'k2', pengklaim_id: 'd', status: 'siap' }] });   // tanpa kolom formulir (patch 264 belum): tidak diingatkan
  assert.deepEqual(t.map(x => x.judul), ['Insentif publikasi: formulir 1 klaim belum lengkap']);
  assert.match(t[0].rinci, /A \(kurang: kuartil \(Q1–Q4\), luaran hibah penelitian \(ya\/tidak\)\)/);
});

test('266 form model shared by Word and PDF: rows, ticked boxes, choices, signer', () => {
  const m = modelFormulir({ dosen: { nama: 'Adi', nip: '990001' }, prodi: 'Teknik Contoh', institusi: 'Universitas Pertamina', kota: 'Jakarta',
    tanggal: '4 Desember 2026', karya: { judul: 'Debit banjir', nama_terbitan: 'J. Air' }, korespondensi: false, mahasiswa: [],
    f: { jenis: 'jurnal_nas', sinta: '2', hibah: false } });
  assert.deepEqual(m.baris.map(r => r.label), ['Nama Dosen', 'NIP', 'Program Studi', 'Judul Publikasi', 'Jenis Publikasi',
    'Peran Authorship Dosen', 'Keterlibatan Mahasiswa dalam Publikasi', 'Luaran Kegiatan Penelitian']);
  const jenis = m.baris[4].isi;
  assert.deepEqual(jenis.filter(x => 'kotak' in x && x.kotak).map(x => x.t), ['Jurnal Nasional Terakreditasi DIKTI']);
  assert.deepEqual(jenis.find(x => x.pilihan && x.pilihan[0][0] === 'Sinta 1').pilihan.filter(p => p[1]), [['Sinta 2', true]]);
  assert.equal(m.baris[5].isi[0].kotak, false);   // co-author: corresponding author tidak dicentang
  assert.ok(jenis.some(x => x.t === 'Nama Jurnal: J. Air' && x.ind === 1));
  assert.deepEqual([m.tempat, m.pengaju, m.catatan.length], ['Jakarta, 4 Desember 2026', 'Adi', 2]);
});
