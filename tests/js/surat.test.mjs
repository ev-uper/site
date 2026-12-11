// Surat dan SK prodi (201, pemilik 2026-11-28): nomor dari pola, Word umum ber-QR, tugas, rekap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatNomor, galatPola, nomorBerikut, isiSurat, tugasSurat, rekapSurat, hariIniWIB, namaBerkasSurat, urlVerifikasi, barisLampiran, ringkasRincian } from '../../site/surat.js';

test('formatNomor sama dengan surat_format_nomor (uji SQL: 007/TS-UPER/XI/2026)', () => {
  assert.equal(formatNomor('{urut}/{kode}/{bulan_romawi}/{tahun}', 7, 3, 'TS-UPER', '2026-11-28'), '007/TS-UPER/XI/2026');
  assert.equal(formatNomor('{kode}-{urut}/{bulan}.{tahun}', 1234, 3, 'SK', '2027-01-05'), 'SK-1234/01.2027');
  assert.equal(formatNomor('{urut}', 5, 1, null, '2026-03-01'), '5');
});

test('galatPola: wajib {urut}, penanda asing ditolak', () => {
  assert.equal(galatPola('{urut}/{kode}/{bulan_romawi}/{tahun}'), null);
  assert.match(galatPola('{kode}/{tahun}'), /\{urut\}/);
  assert.match(galatPola('{urut}/{prodi}'), /\{prodi\}/);
  assert.match(galatPola(''), /kosong/);
});

test('nomorBerikut melanjutkan nomor urut terakhir; kode kosong ditandai', () => {
  const j = { pola: '{urut}/{kode}/{bulan_romawi}/{tahun}', lebar_urut: 3, kode_nomor: 'TS' };
  assert.equal(nomorBerikut(j, 45, '2026-11-28'), '046/TS/XI/2026');
  assert.match(nomorBerikut({ ...j, kode_nomor: null }, 0, '2026-11-28'), /^001\/\[kode belum diatur\]\/XI\/2026$/);
  assert.equal(hariIniWIB(new Date('2026-12-31T18:00:00Z')), '2027-01-01');
});

test('isiSurat: surat biasa, konsep tanpa nomor, QR hanya bila disertakan', () => {
  const S = { jenis: 'surat_tugas', nomor: '046/TS/XI/2026', tanggal: '2026-11-28', perihal: 'Tugas narasumber', tujuan: 'Yth. Panitia\nSeminar',
    isi: 'Paragraf satu\nParagraf dua', dosen: [{ nama: 'Dr. A', nidn: '1' }], penandatangan: { jabatan: 'kaprodi', nama: 'Ir. K', nip: '123', sebutan: null } };
  const x = isiSurat(S, { prodi: 'Program Studi Teknik Contoh', institusi: 'Universitas Pertamina', qr: true, url: 'https://contoh/verifikasi-surat.html?k=1' });
  for (const t of ['UNIVERSITAS PERTAMINA', 'Nomor: 046/TS/XI/2026', 'Perihal: Tugas narasumber', 'Yth. Panitia', 'Paragraf dua', 'Dr. A',
    '28 November 2026', 'Ketua Program Studi', 'Ir. K', 'NIP 123', 'r:embed="rIdQR"', 'verifikasi-surat.html?k=1']) assert.ok(x.includes(t), t);
  assert.ok(!x.includes('\t'));
  const k = isiSurat({ ...S, nomor: null, tanggal: null, penandatangan: null }, { konsep: true, penandatangan: { jabatan: 'kaprodi' } });
  assert.ok(k.includes('KONSEP') && !k.includes('rIdQR') && !k.includes('Periksa keaslian'));
});

test('isiSurat SK: judul keputusan, nomor, tentang, Dekan', () => {
  const x = isiSurat({ jenis: 'sk', nomor: '001/SK/XI/2026', tanggal: '2026-11-28', perihal: 'Pembimbing TA', isi: 'Menimbang: ...',
    penandatangan: { jabatan: 'dekan', nama: 'Prof. D', sebutan: 'Pjs. Dekan Fakultas Perencanaan Infrastruktur' } }, {});
  for (const t of ['KEPUTUSAN', 'PJS. DEKAN FAKULTAS PERENCANAAN INFRASTRUKTUR', 'NOMOR 001/SK/XI/2026', 'TENTANG', 'PEMBIMBING TA',
    'Ditetapkan pada tanggal 28 November 2026', 'Prof. D']) assert.ok(x.includes(t), t);
});

test('tugasSurat: penanda tangan sesuai jenis; penyusun untuk yang dikembalikan', () => {
  const xs = [{ id: 1, status: 'diajukan', perihal: 'SK A', jenis: 'sk', penandatangan: 'dekan', surat_jenis: { nama: 'SK prodi', penandatangan: 'dekan' } },
    { id: 2, status: 'diajukan', perihal: 'Surat B', jenis: 'surat_keluar', penandatangan: 'kaprodi', surat_jenis: { nama: 'Surat keluar', penandatangan: 'kaprodi' } },
    { id: 3, status: 'dikembalikan', perihal: 'Surat C', jenis: 'surat_keluar', catatan: 'Lengkapi', surat_jenis: { penandatangan: 'kaprodi' } }];
  assert.deepEqual(tugasSurat(xs, { tanda: { dekan: true } }).map(t => t.judul), ['Tanda tangani: SK A']);
  assert.deepEqual(tugasSurat(xs, { tanda: { kaprodi: true }, kelola: true }).map(t => t.judul), ['Tanda tangani: Surat B', 'Perbaiki surat: Surat C']);
  assert.deepEqual(tugasSurat(xs, {}), []);
});

test('rekapSurat: terbit = disahkan + arsip; draf tidak dihitung', () => {
  const r = rekapSurat([{ status: 'disahkan', jenis: 'sk', tanggal: '2026-02-01' }, { status: 'arsip', jenis: 'sk', tanggal: '2026-03-01' },
    { status: 'dibatalkan', jenis: 'sk', tanggal: '2026-04-01' }, { status: 'draf', jenis: 'sk' }, { status: 'disahkan', jenis: 'surat_tugas', tanggal: '2025-05-01' }],
    [{ kode: 'sk', nama: 'SK prodi' }]);
  assert.deepEqual(r.map(x => [x.tahun, x.nama, x.terbit, x.batal]), [[2026, 'SK prodi', 2, 1], [2025, 'surat_tugas', 1, 0]]);
});

test('SK sebagai berkas dosen: skDosen, tautanSister, saringSk, tahunAkademikSurat (pemilik 2026-11-28)', async () => {
  const { skDosen, tautanSister, saringSk, tahunAkademikSurat } = await import('../../site/surat.js');
  const xs = [{ id: 1, dosen_ids: ['a', 'b'], status: 'disahkan', tanggal: '2026-02-01', nomor: '001/SK', perihal: 'Pembimbing TA', jenis: 'sk', kode_verifikasi: 'k1' },
    { id: 2, dosen_ids: ['a'], status: 'arsip', tanggal: '2026-10-01', nomor: '12/F', perihal: 'Pengajaran Ganjil', jenis: 'sk', arsip_url: 'https://drive/x' },
    { id: 3, dosen_ids: ['a'], status: 'draf', tanggal: null }, { id: 4, dosen_ids: ['b'], status: 'disahkan', tanggal: '2026-03-01' },
    { id: 5, dosen_ids: ['a'], status: 'dibatalkan', tanggal: '2026-04-01', kode_verifikasi: 'k5' }, { id: 6, dosen_ids: ['a'], status: 'arsip', tanggal: '2025-01-01' }];
  assert.deepEqual(skDosen(xs, 'a').map(s => s.id), [2, 1, 6]);
  assert.deepEqual(skDosen(xs, 'a', { batal: true }).map(s => s.id), [2, 5, 1, 6]);
  const dasar = 'https://x.github.io/cv-site/karya.html#bkd';
  assert.equal(tautanSister(xs[1], dasar), 'https://drive/x');
  assert.equal(tautanSister(xs[0], dasar), 'https://x.github.io/cv-site/verifikasi-surat.html?k=k1');
  assert.equal(tautanSister(xs[4], dasar), null);
  assert.equal(tautanSister(xs[5], dasar), null);
  assert.equal(tahunAkademikSurat('2026-09-01'), '2026/2027');
  assert.equal(tahunAkademikSurat('2026-08-31'), '2025/2026');
  assert.deepEqual(saringSk(skDosen(xs, 'a'), { ta: '2025/2026' }).map(s => s.id), [1]);
  assert.deepEqual(saringSk(skDosen(xs, 'a'), { cari: 'ganjil' }).map(s => s.id), [2]);
});

test('skKategori dan htmlDaftarSk (203): SK pengajaran semester berjalan, pembimbing/penguji TA', async () => {
  const { skKategori, htmlDaftarSk } = await import('../../site/surat.js');
  const xs = [{ id: 1, dosen_ids: ['a'], status: 'arsip', tanggal: '2026-08-20', nomor: '9/F', perihal: 'Pengajaran <Ganjil>', kategori: 'pengajaran',
      tahun_akademik: '2026/2027', semester: 'Ganjil', arsip_url: 'https://drive/sk9' },
    { id: 2, dosen_ids: ['a'], status: 'disahkan', tanggal: '2026-02-01', kategori: 'pengajaran', tahun_akademik: '2025/2026', semester: 'Genap', kode_verifikasi: 'k2' },
    { id: 3, dosen_ids: ['a'], status: 'disahkan', tanggal: '2026-03-01', kategori: 'pembimbing_ta', kode_verifikasi: 'k3' },
    { id: 4, dosen_ids: ['a'], status: 'disahkan', tanggal: '2026-04-01', kategori: 'penguji_ta', kode_verifikasi: 'k4' },
    { id: 5, dosen_ids: ['b'], status: 'disahkan', tanggal: '2026-04-01', kategori: 'pembimbing_ta' },
    { id: 6, dosen_ids: ['a'], status: 'draf', kategori: 'pengajaran', tahun_akademik: '2026/2027', semester: 'Ganjil' }];
  assert.deepEqual(skKategori(xs, 'a', ['pengajaran'], { ta: '2026/2027', semester: 'Ganjil' }).map(s => s.id), [1]);
  assert.deepEqual(skKategori(xs, 'a', ['pembimbing_ta', 'penguji_ta']).map(s => s.id), [4, 3]);
  const h = htmlDaftarSk(skKategori(xs, 'a', ['pengajaran']), 'https://x/cv-site/mk-saya.html');
  assert.ok(h.includes('data-salin-sk="https://drive/sk9"') && h.includes('verifikasi-surat.html?k=k2') && h.includes('Pengajaran &lt;Ganjil&gt;'));
  assert.ok(h.includes('Ganjil 2026/2027'));
});

test('nama berkas dan alamat verifikasi', () => {
  assert.equal(namaBerkasSurat({ jenis: 'sk', nomor: '001/SK/XI/2026', perihal: 'Pembimbing TA' }), 'SK_001-SK-XI-2026_Pembimbing_TA.docx');
  assert.equal(urlVerifikasi('abc', 'https://x.github.io/cv-site/surat.html?y=1#agenda'), 'https://x.github.io/cv-site/verifikasi-surat.html?k=abc');
});

test('lampiran tabel SK (209): nama sekali per dosen, halaman lampiran menggantikan daftar nama', () => {
  const rincian = [{ dosen_id: 'b', nama: 'Ani, M.T.', nidn: '', status: 'DTT', kode_mk: '41302', mk: 'Fisika Dasar 1', kelas: 'A', sks: 3, ket: 'Team teaching' },
    { dosen_id: 'b', nama: 'Ani, M.T.', nidn: '', status: 'DTT', kode_mk: '41302', mk: 'Fisika Dasar 1', kelas: 'B', sks: 3, ket: '' },
    { dosen_id: 'a', nama: 'Zainal', nidn: '001', status: 'DTPS', kode_mk: '41302', mk: 'Fisika Dasar 1', kelas: 'A', sks: 3, ket: 'Team teaching' }];
  assert.deepEqual(barisLampiran(rincian), [['No', 'Nama dosen', 'NIDN/NIDK', 'Status', 'Mata kuliah', 'Kelas', 'sks', 'Keterangan'],
    ['1', 'Ani, M.T.', '', 'DTT', '41302 Fisika Dasar 1', 'A', '3', 'Team teaching'], ['', '', '', '', '41302 Fisika Dasar 1', 'B', '3', ''],
    ['2', 'Zainal', '001', 'DTPS', '41302 Fisika Dasar 1', 'A', '3', 'Team teaching']]);
  assert.deepEqual(ringkasRincian(rincian), { dosen: 2, kelas: 2 });
  const S = { jenis: 'sk', nomor: '7/SK/XI/2026', tanggal: '2026-11-28', perihal: 'Dosen Pengampu Mata Kuliah', isi: 'Menetapkan: ...',
    dosen: [{ nama: 'Ani, M.T.', nidn: '' }], rincian, penandatangan: { jabatan: 'dekan', nama: 'Prof. D', sebutan: 'Dekan' } };
  const x = isiSurat(S, {});
  for (const t of ['w:type="page"', 'LAMPIRAN', 'KEPUTUSAN DEKAN', 'NOMOR 7/SK/XI/2026', 'TENTANG DOSEN PENGAMPU MATA KULIAH', 'Nama dosen', 'Jumlah: 2 dosen, 2 kelas.'])
    assert.ok(x.includes(t), t);
  assert.ok(!x.includes('Lampiran: daftar nama'));
  assert.ok(isiSurat({ ...S, rincian: null }, {}).includes('Lampiran: daftar nama'));
});

test('SK per kelas dan saringan kategori/semester (pemilik 2026-11-29)', async () => {
  const { skKelas, saringSk } = await import('../../site/surat.js');
  const xs = [
    { id: 1, nomor: '01/SK', kategori: 'pengajaran', semester: 'Ganjil', tanggal: '2026-09-01', jenis: 'sk', perihal: 'SK mengajar',
      rincian: [{ dosen_id: 'd1', kode_mk: 'SI101', kelas: 'a' }, { dosen_id: 'd2', kode_mk: 'SI102', kelas: 'B' }] },
    { id: 2, nomor: '02/SK', kategori: 'pembimbing_ta', semester: 'Genap', tanggal: '2027-02-01', jenis: 'sk', perihal: 'SK pembimbing' },
  ];
  assert.deepEqual(skKelas(xs, 'd1', 'si101', 'A ').map(s => s.id), [1]);
  assert.deepEqual(skKelas(xs, 'd1', 'SI102', 'B'), []);           // kelas itu milik dosen lain
  assert.deepEqual(skKelas(xs, 'd2', 'SI102', 'b').map(s => s.id), [1]);
  assert.deepEqual(saringSk(xs, { kategori: 'pembimbing_ta' }).map(s => s.id), [2]);
  assert.deepEqual(saringSk(xs, { semester: 'Ganjil' }).map(s => s.id), [1]);
  assert.equal(saringSk(xs).length, 2);
});

test('Cari SK lintas dosen (pemilik 2026-11-29, patch 219)', async () => {
  const { cariSkSemua } = await import('../../site/surat.js');
  const xs = [
    { id: 1, jenis: 'sk', status: 'arsip', nomor: '01/SK', tanggal: '2026-09-01', perihal: 'SK mengajar', kategori: 'pengajaran', semester: 'Ganjil', tahun_akademik: '2026/2027', dosen_ids: ['d1'] },
    { id: 2, jenis: 'sk', status: 'disahkan', nomor: '02/SK', tanggal: '2027-02-01', perihal: 'SK pembimbing', kategori: 'pembimbing_ta', semester: 'Genap', tahun_akademik: '2026/2027', dosen_ids: ['d2'] },
    { id: 3, jenis: 'sk', status: 'draf', nomor: null, perihal: 'SK draf', dosen_ids: ['d1'] },
    { id: 4, jenis: 'surat_tugas', status: 'arsip', nomor: '03/ST', tanggal: '2026-10-01', perihal: 'Surat tugas', dosen_ids: ['d1'] }];
  const jenis = new Set(['sk']), nama = id => ({ d1: 'Adi Contoh', d2: 'Budi Contoh' }[id] || '');
  assert.deepEqual(cariSkSemua(xs, jenis, {}, nama).map(s => s.id), [2, 1]);   // terbaru dulu; draf dan surat lain tidak
  assert.deepEqual(cariSkSemua(xs, jenis, { cari: 'budi' }, nama).map(s => s.id), [2]);
  assert.deepEqual(cariSkSemua(xs, jenis, { kategori: 'pengajaran' }, nama).map(s => s.id), [1]);
  assert.deepEqual(cariSkSemua(xs, jenis, { semester: 'Genap', ta: '2026/2027' }, nama).map(s => s.id), [2]);
});
