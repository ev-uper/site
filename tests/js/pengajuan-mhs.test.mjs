// Pengajuan mahasiswa KP/lomba (pemilik 2026-11-17; site/pengajuan-mhs.js, tugas-saya.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
// Kecocokan dengan teks patch bernomor: hanya di repo sumber (repo prodi hanya punya instal-lengkap.sql hasil pg_dump,
// formatnya lain). Penanda repo sumber: tools/make_package.py (tidak ikut templat).
const SUMBER = existsSync(new URL('../../tools/make_package.py', import.meta.url));
const HANYA_SUMBER = { skip: !SUMBER && 'hanya di repo sumber (patch bernomor)' };
import { JENIS, LABEL_BERKAS, jalur, bolehUbah, bacaAnggota, teksAnggota, periksaIsian, judulPengajuan } from '../../site/pengajuan-mhs.js';
import { tugasSaya } from '../../site/tugas-saya.js';
import { BERKAS_YUDISIUM_BAWAAN, kelengkapanYudisium, labelBerkas, labelStatus, jalurTahap, rekapPengajuan,
         lembarPengajuan, JENIS_KEGIATAN } from '../../site/pengajuan-mhs.js';
import { bolehPengajuan } from '../../site/koordinator.js';

const keadaan = (s, r) => jalur(s, r).map(t => `${t.kunci}:${t.keadaan}`);

test('jalur proses mengikuti status', () => {
  assert.deepEqual(keadaan('draf'), ['draf:kini', 'pembimbing:nanti', 'admin:nanti', 'disetujui:nanti']);
  assert.deepEqual(keadaan('pembimbing'), ['draf:selesai', 'pembimbing:kini', 'admin:nanti', 'disetujui:nanti']);
  assert.deepEqual(keadaan('admin'), ['draf:selesai', 'pembimbing:selesai', 'admin:kini', 'disetujui:nanti']);
  assert.deepEqual(keadaan('disetujui'), ['draf:selesai', 'pembimbing:selesai', 'admin:selesai', 'disetujui:selesai']);
  assert.deepEqual(keadaan('ditolak').at(-1), 'ditolak:tolak');
  const r = [{ status: 'pembimbing', oleh: 'mahasiswa', waktu: '2026-11-01' },
             { status: 'dikembalikan', oleh: 'Pembimbing Satu', catatan: 'Lengkapi surat', waktu: '2026-11-02' }];
  const j = jalur('dikembalikan', r);
  assert.equal(j[0].keadaan, 'kembali');
  assert.equal(j[0].catatan, 'Lengkapi surat');
  assert.equal(j[0].oleh, 'Pembimbing Satu');
  // Tahap pembimbing selesai: waktu dan pemeriksa diambil dari perpindahan ke tahap admin.
  const a = jalur('admin', [...r, { status: 'pembimbing', oleh: 'mahasiswa', waktu: '2026-11-03' },
                            { status: 'admin', oleh: 'Pembimbing Satu', waktu: '2026-11-04' }]);
  assert.equal(a[1].oleh, 'Pembimbing Satu');
  assert.equal(a[1].waktu, '2026-11-04');
  // Catatan unggah surat pengantar (status sama) tidak menggantikan siapa yang memutuskan.
  const b = jalur('admin', [{ status: 'pembimbing', oleh: 'mahasiswa', waktu: '2026-11-03' },
    { status: 'admin', oleh: 'Pembimbing Satu', waktu: '2026-11-04' },
    { status: 'admin', oleh: 'Admin Prodi', catatan: 'Mengunggah surat pengantar', waktu: '2026-11-05' }]);
  assert.equal(b[1].oleh, 'Pembimbing Satu');
  assert.equal(b[1].catatan, '');
  assert.ok(bolehUbah('draf') && bolehUbah('dikembalikan') && !bolehUbah('pembimbing') && !bolehUbah('disetujui'));
});

test('laporan selesai KP: label, jalur per tahap, pemeriksaan isian', async () => {
  const { labelStatus, jalurTahap, periksaSelesai } = await import('../../site/pengajuan-mhs.js');
  // 107: tidak ada "KP berjalan"; label mengikuti jawaban instansi atas surat pengantar.
  assert.equal(labelStatus({ jenis: 'kp', tahap: 'pengajuan', status: 'disetujui' }), 'Surat pengantar terbit; menunggu jawaban instansi');
  assert.equal(labelStatus({ jenis: 'kp', tahap: 'pengajuan', status: 'disetujui', data: { jawaban_instansi: 'diterima' } }),
    'Diterima instansi; KP dilaksanakan (pelaporan selesai belum dikirim)');
  assert.equal(labelStatus({ jenis: 'kp', tahap: 'pengajuan', status: 'ditolak', data: { jawaban_instansi: 'ditolak' } }), 'Ditolak instansi; pengajuan ditutup');
  assert.equal(labelStatus({ jenis: 'kp', tahap: 'pengajuan', status: 'ditolak' }), 'Ditolak');
  assert.equal(labelStatus({ jenis: 'kp', tahap: 'pengajuan', status: 'admin' }), 'Diperiksa koordinator KP/admin');
  // Jalur pengajuan KP: dikirim langsung ke koordinator (draf -> admin -> disetujui).
  assert.deepEqual(jalurTahap({ jenis: 'kp', status: 'admin', riwayat: [] }, 'pengajuan').map(t => [t.label, t.keadaan]), [
    ['Isi pengajuan dan unggah surat', 'selesai'], ['Dikirim ke koordinator KP', 'selesai'],
    ['Diperiksa koordinator KP; pembimbing ditetapkan', 'kini'], ['Surat pengantar terbit', 'nanti']]);
  assert.equal(labelStatus({ jenis: 'kp', tahap: 'selesai', status: 'disetujui' }), 'KP selesai');
  assert.equal(labelStatus({ jenis: 'lomba', status: 'disetujui' }), 'Disahkan; tercatat sebagai prestasi');   // 108
  const riwayat = [{ status: 'draf', waktu: '1' }, { status: 'pembimbing', waktu: '2' }, { status: 'admin', oleh: 'P', waktu: '3' },
    { status: 'disetujui', oleh: 'A', waktu: '4' }, { status: 'pembimbing', tahap: 'selesai', waktu: '5' },
    { status: 'admin', tahap: 'selesai', oleh: 'P', waktu: '6' }];
  const p = { jenis: 'kp', tahap: 'selesai', status: 'admin', riwayat };
  assert.deepEqual(jalurTahap(p, 'pengajuan').map(t => t.keadaan), ['selesai', 'selesai', 'selesai', 'selesai']);
  const s = jalurTahap(p, 'selesai');
  assert.deepEqual(s.map(t => t.label), ['Isi laporan selesai', 'Diperiksa dosen pembimbing', 'Diperiksa koordinator KP/admin', 'KP selesai']);
  assert.deepEqual(s.map(t => t.keadaan), ['selesai', 'selesai', 'kini', 'nanti']);
  assert.equal(s[1].oleh, 'P');
  // KP disetujui, laporan belum dikirim: jalur selesai di langkah pertama.
  assert.deepEqual(jalurTahap({ ...p, tahap: 'pengajuan', status: 'disetujui', riwayat: riwayat.slice(0, 4) }, 'selesai').map(t => t.keadaan),
                   ['kini', 'nanti', 'nanti', 'nanti']);
  assert.deepEqual(periksaSelesai({ tanggal_mulai: '2027-02-01', tanggal_selesai: '2027-01-01', pembimbing_lapangan: 'B', ringkasan: 'pendek' }),
                   ['Tanggal selesai tidak boleh sebelum tanggal mulai.', 'Tulis ringkasan kegiatan (minimal 30 huruf).']);
});

test('anggota tim dari teks dan kembali', () => {
  const xs = bacaAnggota('104123011 - Cici\n104123012 Dodi\n\nEko Luar\n12 - bukan nim');
  assert.deepEqual(xs, [{ nim: '104123011', nama: 'Cici' }, { nim: '104123012', nama: 'Dodi' }, { nim: '', nama: 'Eko Luar' },
                        { nim: '', nama: '12 - bukan nim' }]);
  assert.equal(teksAnggota(xs.slice(0, 3)), '104123011 - Cici\n104123012 - Dodi\nEko Luar');
  assert.equal(bacaAnggota(Array(15).fill('A').join('\n')).length, 10);
});

test('pemeriksaan isian sebelum dikirim', () => {
  assert.deepEqual(periksaIsian('kp', { nim: '104123002', nama: 'Ani', pembimbing: 'x', data: { instansi: 'PT A' } }), []);
  assert.equal(periksaIsian('kp', { nim: '12', nama: 'A', pembimbing: '', data: {} }).length, 4);
  const g = periksaIsian('lomba', { nama: 'Budi', pembimbing: 'x', data: { nama_kegiatan: 'L', tingkat: 'nasional', bidang: '', tanggal: '2026-1-2' } });
  assert.deepEqual(g, ['Pilih bidang lomba.', 'Isi tanggal lomba.']);   // tanpa nim (perbaikan): nim tidak diperiksa
  assert.equal(judulPengajuan({ jenis: 'kp', data: { instansi: 'PT A' } }), 'PT A');
  assert.equal(judulPengajuan({ jenis: 'lomba', data: {} }), 'Lomba');
});

test('jenis berkas sama dengan Apps Script dan patch 90', HANYA_SUMBER, () => {
  const gs = readFileSync(new URL('../../apps-script/Code.gs', import.meta.url), 'utf8');
  // Jenis berkas bertambah di patch berikutnya (93 surat, 94 TA): baca semua patch pengajuan.
  const sql = ['90-patch-pengajuan-mahasiswa', '91-patch-laporan-selesai-kp', '93-patch-pengajuan-surat', '94-patch-jadwal-ta', '96-patch-luaran-mahasiswa',
               '144-patch-kabar-mahasiswa', '231-patch-cuti-undur-diri', '253-patch-formulir-pindai-qr']
    .map(f => readFileSync(new URL(`../../supabase/${f}.sql`, import.meta.url), 'utf8')).join(' ');
  for (const [j, x] of Object.entries(JENIS)) {
    if (j === 'yudisium') continue;   // 122: kode yud_* dari tabel yudisium_berkas; diuji di bawah
    assert.match(gs, new RegExp(`${j}: \\[${x.berkas.map(b => `'${b}'`).join(',\\s*')}\\]`), j);
    for (const b of x.berkas) { assert.ok(sql.includes(`'${b}'`), b); assert.ok(LABEL_BERKAS[b], b); }
    // surat: tanpa berkas wajib; 231 cuti: mhs_kirim memeriksa "jenis = 'dokumen_pendukung'" (pembungkus, bukan wajib :=).
    if (x.wajib) assert.ok(sql.includes(`wajib := '${x.wajib}'`) || sql.includes(`jenis = '${x.wajib}'`), x.wajib);
  }
});

test('berkas yudisium (122, 258, 260): daftar bawaan = isi tabel terakhir (258 + Bukti Lunas SPP 260); Apps Script menerima kode yud_*; kelengkapan', HANYA_SUMBER, () => {
  const sql = ['instal-lengkap.sql', 'instal-lengkap.sql']
    .map(f => readFileSync(new URL('../../supabase/' + f, import.meta.url), 'utf8')).join('\n');
  const gs = readFileSync(new URL('../../apps-script/Code.gs', import.meta.url), 'utf8');
  const benih = [...sql.matchAll(/\('(yud_[a-z0-9_]+)', '([^']+)', (true|false), (\d+), '[^']*'\)/g)]
    .map(m => ({ kode: m[1], label: m[2], wajib: m[3] === 'true', urut: +m[4] })).sort((a, b) => a.urut - b.urut)
    .map(({ kode, label, wajib }) => ({ kode, label, wajib }));
  assert.deepEqual(BERKAS_YUDISIUM_BAWAAN.map(({ kode, label, wajib }) => ({ kode, label, wajib })), benih);
  assert.equal(benih.filter(b => b.wajib).length, 15);
  assert.match(gs, /MHS_BERKAS_YUDISIUM = \/\^yud_\[a-z0-9_\]\{2,40\}\$\//);
  assert.ok(JENIS.yudisium.tanpaPembimbing);
  const k = kelengkapanYudisium(BERKAS_YUDISIUM_BAWAAN, [{ jenis: 'yud_transkrip' }, { jenis: 'yud_transkrip' }, { jenis: 'yud_bukti_tambahan' }]);
  assert.equal(k.wajib, 15); assert.equal(k.ada, 1); assert.equal(k.kurang.length, 14); assert.ok(!k.kurang.includes('Transkrip Nilai'));
  assert.equal(k.butir.find(b => b.kode === 'yud_transkrip').berkas.length, 2);
  assert.equal(labelBerkas('yud_pem'), 'PEM'); assert.equal(labelBerkas('laporan_kp'), 'Laporan KP');
  const p = { jenis: 'yudisium', status: 'admin', data: {} };
  assert.equal(labelStatus(p), 'Diperiksa admin prodi'); assert.equal(judulPengajuan(p), 'Berkas yudisium');
  assert.deepEqual(periksaIsian('yudisium', { nim: '104122040', nama: 'Ani', pembimbing: '', data: {} }), []);
  assert.equal(jalurTahap(p, 'pengajuan')[2].label, 'Diperiksa admin prodi per berkas');   // 257
  const r = rekapPengajuan([p, { ...p, status: 'disetujui' }, { ...p, status: 'draf' }]);
  assert.deepEqual(r.yudisium, { semua: 2, diperiksa: 1, disahkan: 1, dikembalikan: 0 });
  const L = lembarPengajuan([{ ...p, nim: '1', nama: 'Ani', pengajuan_berkas: [{ jenis: 'yud_pem', nama: 'pem.pdf', url: 'https://drive.google.com/x' }] }]);
  assert.equal(L.Yudisium[1][4], '1/15'); assert.equal(L.Berkas[1][3], 'PEM');
});

test('Tugas saya: pengajuan menunggu pembimbing atau admin', () => {
  const kini = new Date('2026-11-17T10:00:00Z');
  const ps = [
    { nama: 'Ani', jenis: 'kp', status: 'pembimbing', pembimbing_id: 'd1', diperbarui: '2026-11-15T10:00:00Z' },
    { nama: 'Budi', jenis: 'lomba', status: 'admin', pembimbing_id: 'd1', diperbarui: '2026-11-01T10:00:00Z' },
    { nama: 'Cici', jenis: 'kp', status: 'pembimbing', pembimbing_id: 'd2', diperbarui: '2026-11-16T10:00:00Z' }];
  const cari = t => t.find(x => x.jenis === 'pengajuan_mhs');
  const dosen = cari(tugasSaya({ saya: { id: 'd1', peran: 'dosen', dtps: false }, pengajuanMhs: ps }, kini));
  assert.equal(dosen.judul, 'Periksa 1 pengajuan mahasiswa');
  assert.equal(dosen.rinci, 'Ani (KP)');
  assert.equal(dosen.hari, 5);
  const admin = cari(tugasSaya({ saya: { id: 'd9', peran: 'admin', dtps: false }, pengajuanMhs: ps }, kini));
  assert.equal(admin.rinci, 'Budi (lomba)');
  assert.equal(admin.tingkat, 'lewat');                // 16 hari sejak berubah
  assert.equal(cari(tugasSaya({ saya: { id: 'd3', peran: 'dosen', dtps: false }, pengajuanMhs: ps }, kini)), undefined);
  // Pemilik 2026-11-26: TA dan surat tidak lagi tertulis "lomba".
  const lain = [{ nama: 'Zaki', jenis: 'ta', status: 'admin', diperbarui: '2026-11-16T10:00:00Z' },
                { nama: 'Yuni', jenis: 'surat', status: 'admin', diperbarui: '2026-11-16T10:00:00Z' }];
  assert.equal(cari(tugasSaya({ saya: { id: 'd9', peran: 'admin', dtps: false }, pengajuanMhs: lain }, kini)).rinci, 'Zaki (TA), Yuni (surat)');
});

test('rekap KP/lomba: waktu, keadaan, per instansi, lembar Excel', async () => {
  const { waktuPengajuan, keadaanKP, rekapPengajuan, lembarPengajuan } = await import('../../site/pengajuan-mhs.js');
  const xs = [
    { jenis: 'kp', nim: '1', nama: 'A', status: 'disetujui', tahap: 'selesai', data: { instansi: 'PT Satu', rencana_mulai: '2026-08-01' },
      data_selesai: { tanggal_mulai: '2026-09-02', pembimbing_lapangan: 'Ir. B' }, pengajuan_berkas: [{ jenis: 'laporan_kp', nama: 'l.pdf', url: 'https://d/1' }],
      dosen: { nama: 'Dosen P' } },
    { jenis: 'kp', nim: '2', nama: 'B', status: 'disetujui', tahap: 'pengajuan', data: { instansi: ' pt  satu ', rencana_mulai: '2026-10-01' } },
    { jenis: 'kp', nim: '3', nama: 'C', status: 'pembimbing', tahap: 'pengajuan', data: { instansi: 'PT Dua' }, dibuat: '2026-11-17T00:00:00Z' },
    { jenis: 'kp', nim: '4', nama: 'D', status: 'draf', data: { instansi: 'PT Tiga' } },
    { jenis: 'lomba', nim: '5', nama: 'E', status: 'disetujui', data: { nama_kegiatan: 'L', tingkat: 'nasional', tanggal: '2026-05-03' } },
  ];
  assert.deepEqual(waktuPengajuan(xs[0]), { tahun: 2026, bulan: 9 });      // tanggal mulai menang atas rencana
  assert.deepEqual(waktuPengajuan(xs[2]), { tahun: 2026, bulan: 11 });     // tanpa tanggal: dibuat
  assert.deepEqual(xs.map(keadaanKP), ['selesai', 'berjalan', 'proses', 'draf', 'berjalan']);
  const r = rekapPengajuan(xs);
  assert.deepEqual(r.kp, { semua: 3, selesai: 1, berjalan: 1, proses: 1 });
  assert.deepEqual(r.instansi, [{ instansi: 'PT Satu', mahasiswa: 2, selesai: 1, berjalan: 1 }, { instansi: 'PT Dua', mahasiswa: 1, selesai: 0, berjalan: 0 }]);
  assert.equal(r.lomba.disetujui, 1); assert.equal(r.lomba.tingkat.nasional, 1);
  const L = lembarPengajuan(xs, p => p.nim === '1' ? '2026/2027' : '');
  assert.equal(L.KP.length, 4);                                            // draf tidak ikut
  assert.deepEqual(L.KP[1].slice(0, 12), [1, '1', 'A', 'Kerja Praktik (KP)', 'PT Satu', 'Dosen P', '2026-09-02', '', 'Ir. B', '2026/2027', 'KP selesai', 1]);   // 99: kolom Program
  assert.equal(L.Lomba[1][5], 'Nasional');
  assert.deepEqual(L.Berkas[1], ['1', 'A', 'KP', 'Laporan KP', 'l.pdf', { t: 'https://d/1', l: 'https://d/1' }]);
  assert.equal(L['Instansi KP'].length, 3);
});

test('permohonan surat: tanpa pembimbing, isian per jenis, jalur sendiri', async () => {
  const m = await import('../../site/pengajuan-mhs.js');
  assert.deepEqual(m.periksaIsian('surat', { nim: '104123099', nama: 'Rina', data: { jenis_surat: 'rekomendasi', keperluan: 'Beasiswa', tujuan_surat: 'Panitia beasiswa' } }), []);
  // Pemilik 2026-12-01: surat aktif kuliah bukan layanan prodi (pilihan dihapus; data lama tetap berlabel).
  assert.ok(!m.JENIS_SURAT.some(x => x[0] === 'aktif_kuliah'));
  assert.deepEqual(m.periksaIsian('surat', { nim: '104123099', nama: 'Rina', data: { jenis_surat: 'aktif_kuliah', keperluan: 'Beasiswa' } }),
    ['Surat keterangan aktif kuliah tidak diterbitkan prodi.']);
  assert.equal(m.judulPengajuan({ jenis: 'surat', data: { jenis_surat: 'aktif_kuliah' } }), 'Surat keterangan aktif kuliah');
  assert.deepEqual(m.periksaIsian('surat', { nama: 'Rina', data: { jenis_surat: 'izin_penelitian', keperluan: 'TA' } }),
    ['Tulis keperluan surat.', 'Tulis tujuan surat (kepada siapa).', 'Tulis judul penelitian.']);
  assert.equal(m.judulPengajuan({ jenis: 'surat', data: { jenis_surat: 'rekomendasi' } }), 'Surat rekomendasi');
  assert.equal(m.labelStatus({ jenis: 'surat', status: 'disetujui' }), 'Surat terbit');
  const j = m.jalurTahap({ jenis: 'surat', status: 'admin', riwayat: [{ status: 'draf', waktu: '1' }, { status: 'admin', oleh: 'mahasiswa', waktu: '2' }] });
  assert.deepEqual(j.map(t => `${t.label}:${t.keadaan}`), ['Isi permohonan:selesai', 'Dikirim ke prodi:selesai', 'Diproses admin prodi:kini', 'Surat terbit:nanti']);
});

test('seminar/sidang TA: isian, label, jalur', async () => {
  const m = await import('../../site/pengajuan-mhs.js');
  assert.deepEqual(m.periksaIsian('ta', { nim: '104123077', nama: 'Tono', pembimbing: 'a', data: { tahap_ta: 'sidang_akhir', judul: 'Banjir' } }), []);
  assert.deepEqual(m.periksaIsian('ta', { nama: 'Tono', pembimbing: 'a', data: { judul: 'B', pembimbing_2: 'a' } }),
    ['Pilih tahap TA.', 'Tulis judul TA.', 'Pembimbing 2 harus berbeda dari pembimbing 1.']);
  assert.equal(m.labelStatus({ jenis: 'ta', status: 'admin' }), 'Layak maju; menunggu penguji dari Koordinator TA');   // 249
  assert.equal(m.judulPengajuan({ jenis: 'ta', data: {} }), 'Tugas Akhir');
  assert.deepEqual(m.jalurTahap({ jenis: 'ta', status: 'disetujui', riwayat: [] }).map(t => t.label).at(-1), 'Terjadwal');
});

test('publikasi/luaran mahasiswa: isian dan judul', async () => {
  const m = await import('../../site/pengajuan-mhs.js');
  assert.deepEqual(m.periksaIsian('luaran', { nama: 'Lia', pembimbing: 'x', data: { kategori: 'luaran', judul: 'Aplikasi', tahun: '2026', jenis_luaran: 'hak_cipta' } }), []);
  assert.deepEqual(m.periksaIsian('luaran', { nama: 'Lia', pembimbing: 'x', data: { kategori: 'publikasi', judul: 'Artikel', tahun: '26' } }),
    ['Isi tahun terbit/terdaftar.', 'Pilih jenis publikasi.']);
  assert.equal(m.judulPengajuan({ jenis: 'luaran', data: { judul: 'Simulasi banjir' } }), 'Simulasi banjir');
  assert.ok(m.LABEL_BERKAS.bukti_luaran);
});

test('laporan lomba satu persetujuan (108): label dan jalur', async () => {
  const { labelStatus, jalurTahap } = await import('../../site/pengajuan-mhs.js');
  assert.equal(labelStatus({ jenis: 'lomba', status: 'pembimbing' }), 'Diperiksa dosen pembimbing atau pembina kemahasiswaan');
  assert.equal(labelStatus({ jenis: 'lomba', status: 'disetujui' }), 'Disahkan; tercatat sebagai prestasi');
  assert.deepEqual(jalurTahap({ jenis: 'lomba', status: 'disetujui', riwayat: [] }).map(t => [t.label, t.keadaan]), [
    ['Isi laporan dan unggah bukti', 'selesai'], ['Diperiksa dosen pembimbing atau pembina kemahasiswaan', 'selesai'],
    ['Disahkan (satu persetujuan)', 'selesai'], ['Tercatat sebagai prestasi', 'selesai']]);
});

test('pembimbing TA menurut kelompok keahlian (110): label, saring, urutan koordinator', async () => {
  const m = await import('../../site/pengajuan-mhs.js');
  const aju = { jenis: 'ta', status: 'admin', data: { tahap_ta: 'penetapan_pembimbing' } };
  assert.equal(m.penetapanTA(aju), true);
  assert.equal(m.labelStatus(aju), 'Diperiksa koordinator TA');
  assert.equal(m.labelStatus({ ...aju, status: 'disetujui' }), 'Pembimbing TA ditetapkan');
  assert.equal(m.labelStatus({ jenis: 'ta', status: 'admin', data: { tahap_ta: 'seminar_proposal' } }), 'Layak maju; menunggu penguji dari Koordinator TA');
  assert.equal(m.labelStatus({ jenis: 'ta', status: 'admin', data: { tahap_ta: 'seminar_proposal' }, ta_penguji: ['1', '2'] }),
    'Layak maju; menunggu jadwal dari admin prodi');
  assert.equal(m.labelStatus({ jenis: 'ta', status: 'admin', data: { tahap_ta: 'sidang_akhir' }, penguji_siap: true }),
    'Layak maju; menunggu jadwal dari admin prodi');   // halaman mahasiswa (mhs_lihat)
  assert.equal(m.jalurTahap({ ...aju, riwayat: [] }).map(t => t.label).at(-1), 'Pembimbing TA ditetapkan');
  assert.deepEqual(m.periksaIsian('ta', { nama: 'Ani', pembimbing: 'a', data: { tahap_ta: 'penetapan_pembimbing', judul: '' } }),
    ['Pilih kelompok keahlian topik TA.', 'Pilih kurikulum Anda (K21 atau K26).', 'Tulis judul awal TA.']);   // 196: kurikulum wajib
  const dosen = [{ id: 'a', nama: 'A', kk: 'AIR', kk_cocok: ['AIR', 'GEO'] }, { id: 'g', nama: 'G', kk: 'GEO', kk_cocok: ['AIR', 'GEO', 'STR', 'TRN'] },
                 { id: 'x', nama: 'X', kk: null, kk_cocok: [] }];
  assert.deepEqual(m.pembimbingCocok(dosen, 'TRN').map(d => d.id), ['g']);
  assert.deepEqual(m.pembimbingCocok(dosen, '').map(d => d.id), []);
  const dekat = [{ kk_a: 'GEO', kk_b: 'STR' }, { kk_a: 'MRK', kk_b: 'STR' }, { kk_a: 'AIR', kk_b: 'GEO' }, { kk_a: 'GEO', kk_b: 'TRN' }];
  assert.equal(m.kkCocok('STR', 'GEO', dekat), true);
  assert.equal(m.kkCocok('AIR', 'TRN', dekat), false);
  assert.equal(m.kkCocok('MRK', 'MRK', []), true);
  const xs = m.pilihanPembimbingTA([{ dosen_id: 'a', nama: 'Ani', kk: 'AIR', kuota: 2, beban: 2 }, { dosen_id: 'b', nama: 'Budi', kk: 'GEO', kuota: null, beban: 1 },
    { dosen_id: 'c', nama: 'Cici', kk: null, kuota: 3, beban: 0 }], 'TRN', dekat);
  assert.deepEqual(xs.map(r => [r.nama, r.cocok, r.teks]), [['Budi', true, 'Budi — GEO — 1'], ['Ani', false, 'Ani — AIR — 2/2 (kuota penuh) (di luar KK)'],
    ['Cici', false, 'Cici — KK belum diisi — 0/3 (di luar KK)']]);
});

test('kabar kegiatan (144): pendamping opsional, satu persetujuan, jenis kegiatan = kabar_kegiatan', () => {
  const ok = { judul: 'Kuliah tamu gempa', tanggal: '2026-11-10', ringkasan: 'Kuliah tamu tentang rekayasa gempa untuk mahasiswa.' };
  assert.deepEqual(periksaIsian('kabar', { nim: '104122050', nama: 'Ani', pembimbing: null, data: ok }), []);   // tanpa pendamping
  assert.deepEqual(periksaIsian('kabar', { nama: 'Ani', pembimbing: null, data: { judul: 'K', tanggal: '', ringkasan: 'pendek', tautan: 'ftp://x' } }),
    ['Tulis judul kegiatan.', 'Isi tanggal kegiatan.', 'Tulis ringkasan kegiatan (20–1200 huruf).', 'Tautan harus diawali https://']);
  assert.deepEqual(periksaIsian('kabar', { nama: 'Ani', data: { ...ok, ringkasan: 'x'.repeat(1201) } }), ['Tulis ringkasan kegiatan (20–1200 huruf).']);
  assert.equal(judulPengajuan({ jenis: 'kabar', data: {} }), 'Kabar kegiatan');
  assert.equal(judulPengajuan({ jenis: 'kabar', data: { judul: 'Kunjungan' } }), 'Kunjungan');
  assert.equal(labelStatus({ jenis: 'kabar', status: 'pembimbing', pembimbing_id: null }), 'Diperiksa pembina kemahasiswaan/admin');
  assert.equal(labelStatus({ jenis: 'kabar', status: 'pembimbing', pembimbing_id: 'd1' }), 'Diperiksa dosen pendamping atau pembina kemahasiswaan');
  assert.equal(labelStatus({ jenis: 'kabar', status: 'disetujui' }), 'Disahkan; terbit di situs prodi');
  assert.equal(jalurTahap({ jenis: 'kabar', status: 'disetujui', riwayat: [] }, 'pengajuan')[3].label, 'Terbit di situs prodi');
  assert.equal(JENIS.kabar.wajib, 'foto');
  // Nilai sama dengan kabar_kegiatan.jenis (patch 81) dan mhs_rapikan (144); 'penelitian' (92) khusus kabar dosen.
  const sql81 = readFileSync(new URL('../../supabase/instal-lengkap.sql', import.meta.url), 'utf8');
  const sql144 = readFileSync(new URL('../../supabase/instal-lengkap.sql', import.meta.url), 'utf8');
  for (const [k] of JENIS_KEGIATAN) { assert.ok(sql81.includes(`'${k}'`), k); assert.ok(sql144.includes(`'${k}'`), k); }
  assert.equal(JENIS_KEGIATAN.length, 8);
  assert.ok(bolehPengajuan({ peran: 'dosen', koordinator: ['pembina_kemahasiswaan'] }, 'kabar'));
  assert.ok(!bolehPengajuan({ peran: 'dosen', koordinator: ['koordinator_kp'] }, 'kabar'));
});

test('Tugas saya: kabar tanpa pendamping menunggu pembina kemahasiswaan/admin', () => {
  const kini = new Date('2026-11-21T10:00:00Z');
  const ps = [{ nama: 'Dewi', jenis: 'kabar', status: 'pembimbing', pembimbing_id: null, diperbarui: '2026-11-20T10:00:00Z' },
              { nama: 'Eka', jenis: 'kabar', status: 'pembimbing', pembimbing_id: 'd1', diperbarui: '2026-11-20T10:00:00Z' }];
  const cari = t => t.find(x => x.jenis === 'pengajuan_mhs');
  const pmb = cari(tugasSaya({ saya: { id: 'd5', peran: 'dosen', dtps: false, koordinator: ['pembina_kemahasiswaan'] }, pengajuanMhs: ps }, kini));
  assert.equal(pmb.rinci, 'Dewi (kabar kegiatan)');
  assert.equal(cari(tugasSaya({ saya: { id: 'd1', peran: 'dosen', dtps: false }, pengajuanMhs: ps }, kini)).rinci, 'Eka (kabar kegiatan)');
  assert.equal(cari(tugasSaya({ saya: { id: 'd3', peran: 'dosen', dtps: false }, pengajuanMhs: ps }, kini)), undefined);
});

test('161: pembatalan pengajuan (pemilik 2026-11-24)', async () => {
  const m = await import('../../site/pengajuan-mhs.js');
  // Mahasiswa: hanya selama di tangannya (draf/dikembalikan) pada tahap pengajuan.
  assert.equal(m.bolehBatalMhs({ status: 'draf' }), true);
  assert.equal(m.bolehBatalMhs({ status: 'dikembalikan', tahap: 'pengajuan' }), true);
  assert.equal(m.bolehBatalMhs({ status: 'admin' }), false);
  assert.equal(m.bolehBatalMhs({ status: 'dikembalikan', tahap: 'selesai' }), false);
  // Prodi: belum diputuskan akhir; KP yang surat pengantarnya terbit masih boleh.
  assert.equal(m.bolehBatalProdi({ jenis: 'kp', status: 'pembimbing' }), true);
  assert.equal(m.bolehBatalProdi({ jenis: 'kp', status: 'disetujui', tahap: 'pengajuan' }), true);
  assert.equal(m.bolehBatalProdi({ jenis: 'kp', status: 'disetujui', tahap: 'selesai' }), false);
  assert.equal(m.bolehBatalProdi({ jenis: 'lomba', status: 'disetujui' }), false);
  assert.equal(m.bolehBatalProdi({ jenis: 'kp', status: 'dibatalkan' }), false);
  // Tampilan dan rekap.
  assert.equal(m.LABEL_STATUS.dibatalkan, 'Dibatalkan');
  const j = m.jalur('dibatalkan', [{ status: 'draf', waktu: '2026-11-01' }, { status: 'dibatalkan', waktu: '2026-11-02', oleh: 'mahasiswa', catatan: 'x' }]);
  assert.deepEqual(j.map(x => [x.label, x.keadaan, x.catatan]), [['Dibatalkan', 'batal', 'x']]);
  assert.equal(m.keadaanKP({ status: 'dibatalkan' }), 'dibatalkan');
  const r = m.rekapPengajuan([{ jenis: 'kp', status: 'dibatalkan', data: { instansi: 'PT A' } }, { jenis: 'kp', status: 'admin', data: { instansi: 'PT B' } }]);
  assert.deepEqual(r.instansi.map(x => x.instansi), ['PT B']);
});

test('semester TA (180): Ganjil Sep-Feb, Genap Mar-Agu, waktu dibaca WIB, geser dan teks', async () => {
  const m = await import('../../site/pengajuan-mhs.js');
  assert.deepEqual(m.semesterTA('2026-09-01'), { ts: 2027, sm: 'Ganjil' });
  assert.deepEqual(m.semesterTA('2027-02-28'), { ts: 2027, sm: 'Ganjil' });
  assert.deepEqual(m.semesterTA('2027-03-01'), { ts: 2027, sm: 'Genap' });
  assert.deepEqual(m.semesterTA('2027-02-28T18:00:00Z'), { ts: 2027, sm: 'Genap' });   // 1 Maret 01:00 WIB
  assert.equal(m.semesterTA(''), null);
  assert.deepEqual(m.geserSemester({ ts: 2027, sm: 'Ganjil' }, -1), { ts: 2026, sm: 'Genap' });
  assert.deepEqual(m.geserSemester({ ts: 2027, sm: 'Genap' }, 1), { ts: 2028, sm: 'Ganjil' });
  assert.equal(m.teksSemester({ ts: 2027, sm: 'Genap' }), '2026/2027 Genap');
  const [x] = m.pilihanPembimbingTA([{ dosen_id: 'a', nama: 'Ani', kk: 'AIR', kuota: 5, beban: 5, dibimbing: 2 }], 'AIR', []);
  assert.equal(x.teks, 'Ani — AIR — 5/5 (kuota penuh) · 2 masih dibimbing');
});

// 182 (pemilik 2026-11-26): panel Kemajuan TA dari mhs_kemajuan_ta.
test('kemajuanTA: langkah, keadaan, dan tahap yang tidak tercatat', async () => {
  const { kemajuanTA } = await import('../../site/pengajuan-mhs.js');
  const ringkas = k => kemajuanTA(k).map(x => `${x.kode}:${x.keadaan}`);
  const sy = (tp, n, min = 4) => ({ tahap: tp, minimal: min, terhitung: n, cukup: n >= min });
  const semuaSy = [sy('seminar_proposal', 0), sy('seminar_kemajuan', 0), sy('sidang_akhir', 0)];
  assert.deepEqual(kemajuanTA(null), []);
  // Awal: belum mengajukan pembimbing.
  const awal = kemajuanTA({ pengajuan: [], jadwal: [], syarat: semuaSy });
  assert.deepEqual(awal.map(x => `${x.kode}:${x.keadaan}`), ['pembimbing:kini', 'bimbingan:nanti', 'seminar_proposal:nanti',
    'seminar_kemajuan:nanti', 'sidang_akhir:nanti', 'revisi:nanti', 'siup:nanti']);
  assert.equal(awal[0].ket, 'Ajukan pembimbing TA');
  // Pembimbing ditetapkan, bimbingan 2 dari 4: langkah sekarang = bimbingan untuk seminar proposal.
  const pen = { id: 5, jenis: 'ta', tahap_ta: 'penetapan_pembimbing', status: 'disetujui', dibuat: '2026-09-01', diperbarui: '2026-09-03T03:00:00Z' };
  const b = kemajuanTA({ pengajuan: [pen], jadwal: [], syarat: [sy('seminar_proposal', 2), ...semuaSy.slice(1)] });
  assert.deepEqual(b.slice(0, 3).map(x => `${x.kode}:${x.keadaan}`), ['pembimbing:selesai', 'bimbingan:kini', 'seminar_proposal:nanti']);
  assert.equal(b[1].label, 'Bimbingan untuk seminar proposal');
  assert.equal(b[1].ket, '2 dari 4 terkonfirmasi');
  assert.equal(b[0].id, 5);
  // Pendaftaran seminar proposal dikembalikan.
  const sp = { id: 6, jenis: 'ta', tahap_ta: 'seminar_proposal', status: 'dikembalikan', dibuat: '2026-10-01' };
  const k = kemajuanTA({ pengajuan: [pen, sp], jadwal: [], syarat: [sy('seminar_proposal', 4), ...semuaSy.slice(1)] });
  assert.deepEqual(k.slice(1, 3).map(x => `${x.kode}:${x.keadaan}`), ['bimbingan:selesai', 'seminar_proposal:kembali']);
  assert.equal(k[2].ket, 'Dikembalikan untuk diperbaiki');
  // Tahap lama tanpa catatan situs, sidang akhir lulus dengan revisi yang belum selesai.
  const j = { tahap: 'sidang_akhir', tanggal: '2026-12-03', status: 'selesai', hasil: 'lulus_revisi', batas_revisi: '2026-12-17' };
  const r = kemajuanTA({ pengajuan: [], jadwal: [j], syarat: semuaSy });
  assert.deepEqual(ringkas({ pengajuan: [], jadwal: [j], syarat: semuaSy }), ['pembimbing:selesai', 'seminar_proposal:selesai',
    'seminar_kemajuan:selesai', 'sidang_akhir:selesai', 'bimbingan:selesai', 'revisi:kini', 'siup:nanti']);
  assert.equal(r[1].ket, 'tidak tercatat di situs');
  assert.match(r.find(x => x.kode === 'revisi').ket, /^Batas 17 Des 2026$/);
  // Revisi selesai dan nilai diunggah: semua selesai.
  const s = kemajuanTA({ pengajuan: [], jadwal: [{ ...j, revisi_selesai: '2026-12-10', siup_diunggah: '2026-12-12T02:00:00Z' }], syarat: semuaSy });
  assert.ok(s.every(x => x.keadaan === 'selesai'));
  // Mengulang lalu mendaftar lagi: keterangan dari pengajuan baru.
  const ul = kemajuanTA({ pengajuan: [pen, { id: 7, jenis: 'ta', tahap_ta: 'seminar_proposal', status: 'pembimbing', dibuat: '2026-11-20' }],
    jadwal: [{ tahap: 'seminar_proposal', tanggal: '2026-11-10', status: 'selesai', hasil: 'mengulang' }], syarat: [sy('seminar_proposal', 4), ...semuaSy.slice(1)] });
  assert.equal(ul.find(x => x.kode === 'seminar_proposal').ket, 'Diperiksa pembimbing 1');
});

test('kemajuanTA: sudah mendaftar sidang akhir = tahap sebelumnya dan syarat bimbingan dianggap lewat', async () => {
  const { kemajuanTA } = await import('../../site/pengajuan-mhs.js');
  const sy = t => ({ tahap: t, minimal: 4, terhitung: 3, cukup: false });
  const xs = kemajuanTA({ pengajuan: [{ id: 6, jenis: 'ta', tahap_ta: 'sidang_akhir', status: 'admin', dibuat: '2026-11-26' }], jadwal: [],
    syarat: ['seminar_proposal', 'seminar_kemajuan', 'sidang_akhir'].map(sy) });
  assert.deepEqual(xs.map(x => `${x.kode}:${x.keadaan}`), ['pembimbing:selesai', 'seminar_proposal:selesai', 'seminar_kemajuan:selesai',
    'bimbingan:selesai', 'sidang_akhir:kini', 'revisi:nanti', 'siup:nanti']);
  assert.equal(xs[4].id, 6);
});

// 183 (pemilik 2026-11-26): peringatan dini TA dan butir Tugas saya.
test('peringatan dini TA: teks sinyal, tahap, dan butir Tugas saya', async () => {
  const { teksPeringatanTA, TAHAP_PERINGATAN } = await import('../../site/pengajuan-mhs.js');
  const r = { nim: '1', nama: 'Ani', tahap: 'seminar_kemajuan', sinyal: ['bimbingan_berhenti', 'tahap_lama', 'revisi_lewat'],
    hari_bimbingan: 75, hari_tahap: 200, batas_revisi: '2026-11-20', ambang_bimbingan: 60, ambang_tahap: 180 };
  assert.deepEqual(teksPeringatanTA(r), ['75 hari tanpa catatan bimbingan (ambang 60)', '200 hari sejak tahap terakhir (ambang 180)',
    'Revisi lewat batas 20 Nov 2026']);
  assert.equal(TAHAP_PERINGATAN[r.tahap], 'Menuju seminar kemajuan');
  assert.deepEqual(teksPeringatanTA(null), []);
  const t = tugasSaya({ saya: { id: 'x', nidn: '001', peran: 'dosen', dtps: false }, peringatanTa: [r, { ...r, nama: 'Budi' }] })
    .filter(x => x.jenis === 'peringatan_ta');
  assert.equal(t.length, 1);
  assert.equal(t[0].judul, 'Peringatan dini TA: 2 mahasiswa perlu disapa');
  assert.equal(t[0].rinci, 'Ani, Budi');
  assert.equal(t[0].href, 'rekap-ta.html#peringatan-dini');
});

// 185 (pemilik 2026-11-26): cek kemiripan sidang akhir, seminar ulang setelah ganti pembimbing 1/judul.
test('cek kemiripan: angka, perlu diperiksa, teks', async () => {
  const { persenKemiripan, perluCekKemiripan, teksKemiripan, BATAS_KEMIRIPAN } = await import('../../site/pengajuan-mhs.js');
  assert.equal(BATAS_KEMIRIPAN, 25);
  assert.equal(persenKemiripan('12,5'), 12.5);
  assert.equal(persenKemiripan(' 0 '), 0);
  assert.equal(persenKemiripan('100'), 100);
  for (const x of ['101', 'dua', '', '1.234', '-3', null]) assert.equal(persenKemiripan(x), null, String(x));
  const p = { jenis: 'ta', status: 'pembimbing', data: { tahap_ta: 'sidang_akhir', kemiripan_persen: '12.5' } };
  assert.equal(perluCekKemiripan(p), true);
  assert.equal(perluCekKemiripan({ ...p, status: 'admin' }), true);
  assert.equal(perluCekKemiripan({ ...p, status: 'draf' }), false);
  assert.equal(perluCekKemiripan({ ...p, data: { ...p.data, tahap_ta: 'seminar_proposal' } }), false);
  assert.equal(perluCekKemiripan({ ...p, data: { ...p.data, kemiripan_cek: { persen: 12.5 } } }), false);
  assert.equal(teksKemiripan(p.data), '12.5 % menurut mahasiswa · belum diperiksa (batas 25 %)');
  assert.equal(teksKemiripan({ ...p.data, kemiripan_cek: { persen: 12, batas: 20, oleh: 'Adi', waktu: '2026-11-26T03:00:00Z' } }),
    '12.5 % menurut mahasiswa · diperiksa 12 % oleh Adi, 26 Nov 2026 (batas 20 %)');
  assert.equal(teksKemiripan({}), 'belum diisi mahasiswa · belum diperiksa (batas 25 %)');
  assert.deepEqual(periksaIsian('ta', { nim: '1', nama: 'Ani', pembimbing: 'x', data: { tahap_ta: 'sidang_akhir', judul: 'Judul TA', kemiripan_persen: 'abc' } })
    .filter(g => /kemiripan/.test(g)), ['Persen kemiripan harus angka 0 sampai 100.']);
  assert.ok(LABEL_BERKAS.ta_kemiripan);
});

test('kemajuanTA: ganti pembimbing 1/judul = seminar proposal diulang', async () => {
  const { kemajuanTA } = await import('../../site/pengajuan-mhs.js');
  const sy = (tp, n) => ({ tahap: tp, minimal: 0, terhitung: n, cukup: true });
  const syarat = [sy('seminar_proposal', 0), sy('seminar_kemajuan', 0), sy('sidang_akhir', 0)];
  const pen = { id: 5, jenis: 'ta', tahap_ta: 'penetapan_pembimbing', status: 'disetujui', dibuat: '2026-03-01', diperbarui: '2026-11-20T03:00:00Z' };
  const jadwal = [{ tahap: 'seminar_proposal', tanggal: '2026-06-01', status: 'selesai', hasil: 'lulus' }];
  const lama = kemajuanTA({ pengajuan: [pen], jadwal, syarat });
  assert.equal(lama.find(x => x.kode === 'seminar_proposal').keadaan, 'selesai');
  const ulang = kemajuanTA({ pengajuan: [pen], jadwal, syarat, ganti_pada: '2026-11-20' });
  assert.equal(ulang.find(x => x.kode === 'seminar_proposal').keadaan, 'kini');
  assert.equal(ulang.find(x => x.kode === 'pembimbing').ket, 'Diganti 20 Nov 2026; seminar proposal diulang');
  const sesudah = kemajuanTA({ pengajuan: [pen], jadwal: [...jadwal, { tahap: 'seminar_proposal', tanggal: '2026-11-25', status: 'selesai', hasil: 'lulus' }],
    syarat, ganti_pada: '2026-11-20' });
  assert.equal(sesudah.find(x => x.kode === 'seminar_proposal').keadaan, 'selesai');
  assert.equal(sesudah.find(x => x.kode === 'seminar_kemajuan').keadaan, 'kini');
});

test('217: pembimbing KP/TA dari daftar DTPS, pembimbing lain boleh diketik', async () => {
  const { PB_LAIN, pembimbingDTPS, teksPbLain, namaPembimbing } = await import('../../site/pengajuan-mhs.js');
  const ds = [{ id: 'a', nama: 'A', dtps: true }, { id: 'b', nama: 'B', dtps: false }, { id: 'c', nama: 'C' }];
  assert.deepEqual(pembimbingDTPS(ds).map(d => d.id), ['a', 'c']);           // tanpa kolom dtps (patch belum jalan) = tampil
  assert.deepEqual(pembimbingDTPS(ds, 'b').map(d => d.id), ['a', 'b', 'c']); // pembimbing tersimpan tetap tampil
  assert.equal(PB_LAIN, '__lain');
  assert.equal(teksPbLain('  Ir. Luar '), 'Ir. Luar (di luar daftar)');
  assert.equal(teksPbLain(''), '');
  assert.equal(namaPembimbing({ pembimbing: null, data: { pembimbing_lain: 'Ir. Luar' } }), 'Ir. Luar (di luar daftar)');
  assert.equal(namaPembimbing({ pembimbing: 'Dr. A', pembimbing_2: null, data: { pembimbing_2_lain: 'Dr. B' } }), 'Dr. A, Dr. B (di luar daftar)');
  assert.equal(namaPembimbing({ pembimbing: 'Dr. A', pembimbing_2: 'Dr. C', data: { pembimbing_2_lain: 'Dr. B' } }), 'Dr. A, Dr. C');
  const kp = (pembimbing, data) => periksaIsian('kp', { nim: '104123002', nama: 'Ani', pembimbing, data: { instansi: 'PT A', ...data } });
  assert.deepEqual(kp(null, { pembimbing_lain: 'Ir. Luar' }), []);
  assert.match(kp(null, { pembimbing_lain: 'ab' })[0], /Pembimbing lain/);
  assert.match(kp('', {})[0], /Pembimbing lain/);
  const ta = data => periksaIsian('ta', { nim: '104123002', nama: 'Ani', pembimbing: 'a',
    data: { tahap_ta: 'seminar_proposal', judul: 'Judul TA', ...data } });
  assert.deepEqual(ta({ pembimbing_2: '', pembimbing_2_lain: 'Dr. Luar' }), []);
  assert.match(ta({ pembimbing_2: '', pembimbing_2_lain: ' ' })[0], /pembimbing 2 lain/);
  assert.deepEqual(ta({ pembimbing_2: 'b' }), []);
  // Basis data (patch 217) memeriksa aturan yang sama.
  if (SUMBER) {
    const sql = readFileSync(new URL('../../supabase/instal-lengkap.sql', import.meta.url), 'utf8');
    for (const k of ['pembimbing_lain', 'pembimbing_2_lain', 'x.dtps', 'mhs_pembimbing_cek']) assert.ok(sql.includes(k), k);
  }
});

test('270: pembimbing lomba dari DTPS, pembimbing dari luar boleh diketik', () => {
  const lomba = (pembimbing, data) => periksaIsian('lomba', { nim: '104123002', nama: 'Ani', pembimbing,
    data: { nama_kegiatan: 'Lomba', tingkat: 'nasional', bidang: 'akademik', tanggal: '2026-11-01', ...data } });
  assert.deepEqual(lomba(null, { pembimbing_lain: 'Ir. Luar (PT A)' }), []);
  assert.match(lomba(null, { pembimbing_lain: 'ab' })[0], /Pembimbing lain/);
  assert.deepEqual(lomba('a', {}), []);
});

test('218: tugas tetapkan pembimbing KP, pembimbing 2 luar dengan instansi, rekap TA', async () => {
  const { teksPb2Luar, namaPembimbing } = await import('../../site/pengajuan-mhs.js');
  const { pembimbingLuar } = await import('../../site/rekap-ta.js');
  const kini = new Date('2026-11-29T10:00:00Z');
  const ps = [{ id: 1, nama: 'Mhs A', jenis: 'kp', status: 'admin', pembimbing_id: null, diperbarui: '2026-11-28' },
              { id: 2, nama: 'Mhs B', jenis: 'kp', status: 'admin', pembimbing_id: 'd1', diperbarui: '2026-11-28' }];
  const koor = tugasSaya({ saya: { id: 'k', peran: 'dosen', dtps: true, koordinator: ['koordinator_kp'] }, pengajuanMhs: ps }, kini);
  const t = koor.find(x => x.kunci === 'kp_tetapkan_pembimbing') || koor.find(x => /Tetapkan dosen pembimbing/.test(x.judul));
  assert.ok(t, JSON.stringify(koor));
  assert.match(t.judul, /1 KP/);
  const umum = koor.find(x => /Periksa \d+ pengajuan/.test(x.judul));
  assert.match(umum.judul, /Periksa 1 pengajuan/);   // KP tanpa dosen tidak dihitung dua kali
  const dosen = tugasSaya({ saya: { id: 'z', peran: 'dosen', dtps: true }, pengajuanMhs: ps }, kini);
  assert.ok(!dosen.some(x => /Tetapkan dosen pembimbing/.test(x.judul)));
  assert.equal(teksPb2Luar({ pembimbing_2_lain: 'Dr. Luar', pembimbing_2_jabatan: 'Lektor', pembimbing_2_instansi: 'ITB' }), 'Dr. Luar, Lektor, ITB (di luar daftar)');
  assert.equal(teksPb2Luar({ pembimbing_2_instansi: 'ITB' }), '');
  assert.equal(namaPembimbing({ pembimbing: 'Dr. A', data: { pembimbing_2_lain: 'Dr. B', pembimbing_2_instansi: 'ITB' } }), 'Dr. A, Dr. B, ITB (di luar daftar)');
  const ta = (data) => periksaIsian('ta', { nim: '104123002', nama: 'Ani', pembimbing: 'a',
    data: { tahap_ta: 'penetapan_pembimbing', kk_ta: 'AIR', kurikulum_ta: 'K21', judul: 'Judul TA', pembimbing_2: '', ...data } });
  assert.deepEqual(ta({ pembimbing_2_lain: 'Dr. Luar' }), ['Tulis instansi pembimbing 2 di luar daftar.']);
  assert.deepEqual(ta({ pembimbing_2_lain: 'Dr. Luar', pembimbing_2_instansi: 'ITB' }), []);
  const rows = [
    { nim: '2', nama: 'B', status: 'disetujui', pembimbing_id: 'd1', data: { tahap_ta: 'penetapan_pembimbing', judul: 'J', pembimbing_2_lain: 'Dr. Y', pembimbing_2_instansi: 'ITB' } },
    { nim: '1', nama: 'A', status: 'admin', pembimbing_id: 'd1', data: { tahap_ta: 'penetapan_pembimbing', judul: 'K', pembimbing_2_lain: 'Dr. X', pembimbing_2_instansi: 'BRIN', pembimbing_2_jabatan: 'Peneliti' } },
    { nim: '3', nama: 'C', status: 'ditolak', data: { tahap_ta: 'penetapan_pembimbing', pembimbing_2_lain: 'Dr. Z' } },
    { nim: '4', nama: 'D', status: 'disetujui', data: { tahap_ta: 'seminar_proposal', pembimbing_2_lain: 'Dr. Y' } }];
  const r = pembimbingLuar(rows, new Map([['d1', 'Dr. Satu']]));
  assert.deepEqual(r.map(x => [x.nim, x.instansi, x.pembimbing_1, x.keadaan]), [['1', 'BRIN', 'Dr. Satu', 'Diperiksa koordinator TA'], ['2', 'ITB', 'Dr. Satu', 'Ditetapkan']]);
});

test('Pembimbing bukan DTPS pada KP/TA aktif (pemilik 2026-11-29)', async () => {
  const { pembimbingBukanDTPS } = await import('../../site/pengajuan-mhs.js');
  const dosen = [{ id: 'a', nama: 'Dr. Tetap', dtps: true }, { id: 'b', nama: 'Dr. LB', dtps: false }, { id: 'c', nama: 'Dr. Null', dtps: null }];
  const ta = (id, nim, status, pb, pb2, t) => ({ id, jenis: 'ta', nim, nama: 'M' + nim, status, pembimbing_id: pb, diperbarui: t,
    data: { tahap_ta: 'penetapan_pembimbing', ...(pb2 ? { pembimbing_2: pb2 } : {}) } });
  const rows = [
    { id: 1, jenis: 'kp', nim: '1', nama: 'Kp Aktif', status: 'disetujui', tahap: 'pengajuan', pembimbing_id: 'b' },
    { id: 2, jenis: 'kp', nim: '2', nama: 'Kp Selesai', status: 'disetujui', tahap: 'selesai', pembimbing_id: 'b' },
    { id: 3, jenis: 'kp', nim: '3', nama: 'Kp Dtps', status: 'admin', pembimbing_id: 'a' },
    { id: 4, jenis: 'kp', nim: '4', nama: 'Kp Draf', status: 'draf', pembimbing_id: 'b' },
    ta(5, '5', 'disetujui', 'a', 'c', '2026-10-01'),          // pembimbing 2 dtps null = bukan DTPS
    ta(6, '6', 'disetujui', 'b', null, '2026-09-01'), ta(7, '6', 'disetujui', 'a', null, '2026-10-01'),   // terbaru: DTPS
    ta(8, '8', 'disetujui', 'b', null, '2026-10-01'),          // sudah lulus sidang akhir
    { id: 9, jenis: 'ta', nim: '9', status: 'admin', pembimbing_id: 'b', data: { tahap_ta: 'seminar_proposal' } }];   // bukan penetapan
  const jadwal = [{ nim: '8', tahap: 'sidang_akhir', status: 'selesai', hasil: 'lulus_revisi' }];
  assert.deepEqual(pembimbingBukanDTPS(rows, dosen, jadwal).map(r => [r.id, r.peran, r.keadaan]),
    [[1, 'Pembimbing KP', 'KP berjalan'], [5, 'Pembimbing 2 TA', 'Pembimbing ditetapkan']]);
});

test('219: dosen KP yang ditetapkan koordinator terkunci di formulir mahasiswa', async () => {
  const { pbDitetapkanKP } = await import('../../site/pengajuan-mhs.js');
  const r = [{ catatan: 'Dosen pembimbing ditetapkan: Dr. A' }];
  assert.equal(pbDitetapkanKP({ jenis: 'kp', pembimbing_id: 'a', riwayat: r }), true);
  assert.equal(pbDitetapkanKP({ jenis: 'kp', pembimbing_id: 'a', riwayat: [] }), false);   // usulan mahasiswa sendiri
  assert.equal(pbDitetapkanKP({ jenis: 'kp', pembimbing_id: null, riwayat: r }), false);
  assert.equal(pbDitetapkanKP({ jenis: 'ta', pembimbing_id: 'a', riwayat: r }), false);
});

test('Pembeda jenis di daftar pengajuan (pemilik 2026-11-30)', async () => {
  const { labelJenisKartu, kelompokJenis } = await import('../../site/pengajuan-mhs.js');
  assert.equal(labelJenisKartu({ jenis: 'ta', data: { tahap_ta: 'seminar_proposal' } }), 'TA · Proposal');
  assert.equal(labelJenisKartu({ jenis: 'ta', data: { tahap_ta: 'penetapan_pembimbing' } }), 'TA · Pembimbing');
  assert.equal(labelJenisKartu({ jenis: 'kp', tahap: 'selesai' }), 'KP · Lapor selesai');
  assert.equal(labelJenisKartu({ jenis: 'kp', tahap: 'pengajuan' }), 'KP');
  const xs = [{ id: 1, jenis: 'kp' }, { id: 2, jenis: 'ta' }, { id: 3, jenis: 'surat' }, { id: 4, jenis: 'ta' }, { id: 5, jenis: 'baru' }];
  assert.deepEqual(kelompokJenis(xs).map(g => [g.jenis, g.nama, g.xs.map(p => p.id)]),
    [['ta', 'Tugas Akhir', [2, 4]], ['kp', 'Kerja Praktik', [1]], ['surat', 'Surat', [3]], ['baru', 'baru', [5]]]);
  assert.deepEqual(kelompokJenis([]), []);
});

// 223 (pemilik 2026-11-30): semester SKS KP menentukan periode (KP saat libur, SKS semester berikutnya).
test('semester SKS KP mendahului tanggal mulai', async () => {
  const { waktuPengajuan, acuanSemesterKP, teksSemesterKP } = await import('../../site/pengajuan-mhs.js');
  const p = { jenis: 'kp', data: { rencana_mulai: '2026-07-01', sks_ta: '2026/2027', sks_semester: 'Ganjil' }, data_selesai: { tanggal_mulai: '2026-07-01' } };
  assert.deepEqual(waktuPengajuan(p), { tahun: 2026, bulan: 9 });
  assert.deepEqual(waktuPengajuan({ ...p, data: { ...p.data, sks_semester: 'Genap' } }), { tahun: 2027, bulan: 3 });   // 225: Genap 1 Maret
  assert.deepEqual(waktuPengajuan({ ...p, data: { rencana_mulai: '2026-07-01' } }), { tahun: 2026, bulan: 9 });   // 225: libur -> Ganjil
  assert.equal(acuanSemesterKP({ sks_ta: '2026', sks_semester: 'Ganjil' }), '');
  assert.equal(teksSemesterKP(p.data), 'Ganjil 2026/2027');
  assert.equal(teksSemesterKP({}), '');
});

// 224 (pemilik 2026-12-01): pembimbing 1 TA boleh lintas KK; urutan KK sama, berdekatan, KK lain.
test('pembimbingUrutKK: semua dosen, KK sama dulu', async () => {
  const { pembimbingUrutKK } = await import('../../site/pengajuan-mhs.js');
  const dosen = [{ id: 'x', nama: 'Xena', kk: null, kk_cocok: [] }, { id: 'g', nama: 'Gita', kk: 'GEO', kk_cocok: ['AIR', 'GEO'] },
                 { id: 'a', nama: 'Ani', kk: 'AIR', kk_cocok: ['AIR', 'GEO'] }, { id: 't', nama: 'Tono', kk: 'TRN', kk_cocok: ['GEO', 'TRN'] }];
  assert.deepEqual(pembimbingUrutKK(dosen, 'AIR').map(d => [d.nama, d.ket]),
    [['Ani', ''], ['Gita', 'berdekatan'], ['Tono', 'KK lain'], ['Xena', 'KK lain']]);
  assert.equal(pembimbingUrutKK(dosen, '').length, 4);
});

// 225 (pemilik 2026-12-01): KP saat libur dihitung semester sesudahnya.
test('geserLiburKP: Juni-Agustus ke 1 September, Januari-Februari ke 1 Maret', async () => {
  const { geserLiburKP } = await import('../../site/pengajuan-mhs.js');
  assert.equal(geserLiburKP('2026-06-01'), '2026-09-01');
  assert.equal(geserLiburKP('2026-08-31'), '2026-09-01');
  assert.equal(geserLiburKP('2027-01-20'), '2027-03-01');
  assert.equal(geserLiburKP('2026-05-31'), '2026-05-31');
  assert.equal(geserLiburKP('2026-10-05T03:00:00Z'), '2026-10-05T03:00:00Z');
  assert.equal(geserLiburKP(''), '');
});

// 229 (pemilik 2026-12-01): tombol daftar seminar dari tautan yang sama.
test('kemajuanTA: daftar tahap berikutnya sesudah penetapan disetujui; tidak ganda; mengulang boleh daftar lagi', async () => {
  const { kemajuanTA } = await import('../../site/pengajuan-mhs.js');
  const daftar = k => kemajuanTA(k).filter(x => x.daftar).map(x => x.kode);
  const pen = s => ({ id: 1, jenis: 'ta', tahap_ta: 'penetapan_pembimbing', status: s, dibuat: '2026-09-01', diperbarui: '2026-09-02' });
  assert.deepEqual(daftar({ pengajuan: [pen('admin')] }), []);
  assert.deepEqual(daftar({ pengajuan: [pen('disetujui')] }), ['seminar_proposal']);
  const prop = s => ({ id: 2, jenis: 'ta', tahap_ta: 'seminar_proposal', status: s, dibuat: '2026-10-01', diperbarui: '2026-10-01' });
  assert.deepEqual(daftar({ pengajuan: [pen('disetujui'), prop('draf')] }), []);
  assert.deepEqual(daftar({ pengajuan: [pen('disetujui'), prop('ditolak')] }), ['seminar_proposal']);
  const j = h => ({ tahap: 'seminar_proposal', tanggal: '2026-10-20', status: 'selesai', hasil: h, pengajuan_id: 2 });
  assert.deepEqual(daftar({ pengajuan: [pen('disetujui'), prop('disetujui')], jadwal: [j('lulus')] }), ['seminar_kemajuan']);
  assert.deepEqual(daftar({ pengajuan: [pen('disetujui'), prop('disetujui')], jadwal: [j('mengulang')] }), ['seminar_proposal']);
});

test('htmlTungguBerkas: kartu menunggu, nama berkas di-escape (pemilik 2026-12-02)', async () => {
  const { htmlTungguBerkas } = await import('../../site/pengajuan-mhs.js');
  const h = htmlTungguBerkas('<b>Laporan KP</b>.pdf');
  assert.match(h, /Membuka berkas/);
  assert.match(h, /&lt;b&gt;Laporan KP&lt;\/b&gt;\.pdf/);
  assert.ok(!h.includes('<b>Laporan'));
  assert.match(h, /id="d">0 detik/);
  assert.ok(!htmlTungguBerkas('').includes('class="n"'));
});

test('249: two examiners required; examiner 1 chairs only the final defence', async () => {
  const m = await import('../../site/pengajuan-mhs.js');
  assert.equal(m.pengujiLengkap({ ta_penguji: ['1'] }), false);
  assert.equal(m.pengujiLengkap({ ta_penguji: ['1'], ta_penguji_luar: '  ' }), false);
  assert.equal(m.pengujiLengkap({ ta_penguji: ['1'], ta_penguji_luar: 'Dr. Luar, ITB' }), true);
  assert.equal(m.pengujiLengkap({ ta_penguji: ['1', '2'] }), true);
  assert.equal(m.pengujiLengkap({ penguji_siap: false }), false);
  const nama = n => ({ '1': 'Ani', '2': 'Budi' }[n]);
  assert.deepEqual(m.daftarPenguji('sidang_akhir', ['2', '1'], null, nama),
    [{ label: 'Penguji 1 (ketua sidang)', nama: 'Budi' }, { label: 'Penguji 2', nama: 'Ani' }]);
  assert.equal(m.teksPenguji('seminar_proposal', ['1'], ' Dr. Luar ', nama), 'Penguji 1: Ani; Penguji 2: Dr. Luar');
  assert.deepEqual(m.daftarPenguji('sidang_akhir', [], null), []);
});

test('250: lomba/luaran list who is not a Civil Engineering student (stored flag or live match)', async () => {
  const m = await import('../../site/pengajuan-mhs.js');
  const p = { jenis: 'lomba', nim: '104-250-0001', nama: 'Satu', data: { anggota: [{ nim: '1042500001', nama: 'Satu lagi' },
    { nim: '1042500002', nama: 'Dua' }, { nim: '2099000001', nama: 'Luar' }, { nim: '', nama: 'Tanpa' }],
    bukan_sipil: [{ nim: '2099000001', nama: 'Luar' }] } };
  assert.deepEqual(m.orangPengajuan(p).map(x => x.nama), ['Satu', 'Dua', 'Luar', 'Tanpa']);   // NIM sama dengan pengaju dilewati
  assert.deepEqual(m.bukanSipil(p), [{ nim: '2099000001', nama: 'Luar' }]);                     // tanda tersimpan
  const kenal = new Set(['1042500001', '1042500002']);
  assert.equal(m.teksBukanSipil(m.bukanSipil(p, kenal)), 'Luar (2099000001), Tanpa (tanpa NIM)');
  assert.match(m.catatanSipil(p, kenal), /tidak dicatat di data prodi \(LKPS\) saat disetujui\.$/);
  assert.match(m.catatanSipil(p, new Set()), /tidak ada yang terdaftar.*tetap dicatat apa adanya/);
  assert.equal(m.catatanSipil({ ...p, jenis: 'ta' }, new Set()), '');
  assert.equal(m.catatanSipil(p, new Set(['1042500001', '1042500002', '2099000001']).add('x')), 'Tanpa (tanpa NIM): tidak terdaftar sebagai mahasiswa prodi ini, sehingga tidak dicatat di data prodi (LKPS) saat disetujui.');
  assert.match(m.catatanSipil({ jenis: 'luaran', nim: '1', nama: 'A', data: { bersama_dosen: true, bukan_sipil: [{ nim: '1', nama: 'A' }] } }),
    /^A \(1\): tidak terdaftar sebagai mahasiswa prodi ini\.$/);
});
