// Pengajuan mahasiswa KP dan laporan lomba (instal-lengkap.sql, pemilik 2026-11-17).
// Dipakai pengajuan.html (mahasiswa, tanpa masuk akun) dan pengajuan-mahasiswa.html (pembimbing/admin).
// Daftar jenis berkas sama dengan MHS_BERKAS di apps-script/Code.gs dan pengajuan_berkas_jenis_check (patch 90).

export const JENIS = {
  kp: { label: 'Kerja Praktik (KP)', singkat: 'KP', wajib: 'surat_permohonan',
        berkas: ['surat_permohonan', 'surat_balasan', 'laporan_kp', 'surat_selesai', 'logbook', 'foto', 'lainnya'] },
  lomba: { label: 'Laporan lomba', singkat: 'Lomba', wajib: 'laporan_lomba',
           berkas: ['laporan_lomba', 'sertifikat', 'surat_tugas', 'foto', 'lainnya'] },
  // Surat ditandatangani Kaprodi (instal-lengkap.sql): tanpa pembimbing, tanpa berkas wajib.
  surat: { label: 'Permohonan surat', singkat: 'Surat', wajib: null, tanpaPembimbing: true, berkas: ['lainnya'] },
  // Seminar/sidang TA (instal-lengkap.sql): pembimbing 1 memeriksa kesiapan, admin menjadwalkan.
  ta: { label: 'Seminar/sidang TA', singkat: 'TA', wajib: 'naskah_ta', berkas: ['naskah_ta', 'lainnya'] },
  // Publikasi/luaran mahasiswa (instal-lengkap.sql): mandiri -> tabel LKPS 6.e.1 / 6.e.3.
  luaran: { label: 'Publikasi/luaran', singkat: 'Luaran', wajib: 'bukti_luaran', berkas: ['bukti_luaran', 'lainnya'] },
  // Berkas yudisium (instal-lengkap.sql, pemilik 2026-11-19/20): admin prodi saja, tanpa pembimbing. Jenis berkas
  // = kode yud_* dari yudisium_berkas_daftar() (admin bisa mengubah daftarnya); berkas besar boleh tautan Google Drive.
  yudisium: { label: 'Berkas yudisium', singkat: 'Yudisium', wajib: null, tanpaPembimbing: true, berkas: [] },
  // Kabar kegiatan dari mahasiswa (instal-lengkap.sql, pemilik 2026-11-21): dosen pendamping opsional; satu
  // persetujuan (pendamping, pembina kemahasiswaan, atau admin) lalu terbit di kabar.html dan beranda. Foto maks. 6 tampil.
  kabar: { label: 'Kabar kegiatan', singkat: 'Kabar', wajib: 'foto', pembimbingOpsional: true, berkas: ['foto', 'lainnya'] },
  // Cuti akademik dan pengunduran diri (231, pemilik 2026-12-01): dicatat lewat situs; dosen wali ditentukan sistem saat dikirim
  // (data perwalian). Cuti: dosen wali lalu Kaprodi menyetujui; undur diri: Kaprodi mengetahui. Formulir cetak ber-QR.
  // 253: formulir dicetak dari situs, ditandatangani basah + materai, diunggah sebagai PDF (formulir_ttd, wajib); dosen wali
  // dan Kaprodi membubuhkan QR pada PDF itu (stempel-pdf.js).
  cuti: { label: 'Cuti akademik', singkat: 'Cuti', wajib: 'dokumen_pendukung', tanpaPembimbing: true, berkas: ['formulir_ttd', 'dokumen_pendukung', 'lainnya'] },
  undur_diri: { label: 'Pengunduran diri', singkat: 'Undur diri', wajib: null, tanpaPembimbing: true, berkas: ['formulir_ttd', 'lainnya'] },
};
export const LAYANAN_AKADEMIK = ['cuti', 'undur_diri'];
/** 253: berkas formulir bertanda tangan (PDF pindaian) sebuah pengajuan cuti/undur diri, atau null. */
export const formulirTtd = p => (p?.berkas || p?.pengajuan_berkas || []).find(b => b.jenis === 'formulir_ttd') || null;
export const SEMESTER_GG = [['Ganjil', 'Ganjil'], ['Genap', 'Genap']];
/** Pilihan tahun akademik 'YYYY/YYYY' (sama dengan pola mhs_rapikan 231): tahun lalu, kini, dan dua berikutnya. */
export function opsiTahunAkademik(kini = new Date()){
  const y = kini.getUTCFullYear(), m = kini.getUTCMonth() + 1, a = m >= 8 ? y : y - 1;   // TA baru mulai Agustus
  return [a - 1, a, a + 1, a + 2].map(t => [`${t}/${t + 1}`, `${t}/${t + 1}`]);
}
// 253: formulir bertanda tangan diunggah sebelum dikirim; QR dibubuhkan prodi pada PDF itu.
export const NAMA_TAHAP_CUTI = ['Isi permohonan, unggah formulir bertanda tangan dan dokumen pendukung', 'Disetujui dosen wali', 'Disetujui Kaprodi', 'Disetujui; formulir ber-QR siap'];
export const NAMA_TAHAP_UNDUR = ['Isi pernyataan dan unggah surat bertanda tangan', 'Dikirim ke prodi', 'Diketahui Kaprodi', 'Diketahui; surat ber-QR siap'];

// Jenis kegiatan kabar = kabar_kegiatan_jenis_check (patch 81), tanpa 'penelitian' (khusus kabar dosen, patch 92).
export const JENIS_KEGIATAN = [['kuliah_tamu', 'Kuliah tamu'], ['kunjungan_lapangan', 'Kunjungan lapangan'], ['seminar', 'Seminar'],
  ['pengabdian', 'Pengabdian kepada masyarakat'], ['kerja_praktik', 'Kerja praktik'], ['kompetisi', 'Kompetisi'],
  ['kerja_sama', 'Kerja sama'], ['lainnya', 'Lainnya']];
export const NAMA_TAHAP_KABAR = ['Isi kabar dan unggah foto', 'Diperiksa dosen pendamping atau pembina kemahasiswaan',
                                 'Disahkan (satu persetujuan)', 'Terbit di situs prodi'];

// Daftar bawaan = isi awal tabel yudisium_berkas (patch 122); dipakai bila RPC belum ada (situs coba, contoh).
// 258 (pemilik 2026-12-04): label dan urutan menurut daftar format nama berkas prodi; 3a Form Penghapusan MK opsional.
export const BERKAS_YUDISIUM_BAWAAN = [
  ['yud_form_pendaftaran', 'Form Pendaftaran Yudisium'], ['yud_laporan_ta', 'Laporan TA'], ['yud_transkrip', 'Transkrip Nilai'],
  ['yud_hapus_mk', 'Form Penghapusan Mata Kuliah', false, 'Jika ada mata kuliah pilihan yang dihapus dari transkrip.'],
  ['yud_pem', 'PEM'], ['yud_toefl', 'TOEFL'], ['yud_bebas_pustaka', 'SKET BEBAS PUSTAKA'], ['yud_repository', 'SKET REPOSITORY'],
  ['yud_bebas_alat_lab', 'Bebas Pinjam Alat Laboratorium'], ['yud_foto_warna', 'Foto Warna'], ['yud_foto_bw', 'Foto BW'],
  ['yud_bebas_fasilitas', 'Bebas Pinjam Fasilitas Universitas'], ['yud_bebas_plagiasi', 'Bebas Plagiasi'],
  ['yud_form_fpi', 'Form Pengumpulan Draft Publikasi'], ['yud_artikel', 'Artikel Ilmiah'],
  ['yud_spp', 'Bukti Lunas SPP'],   // 260
].map(([kode, label, wajib = true, keterangan = ''], i) => ({ kode, label, keterangan, wajib, urut: i + 1, info_url: null, templat_url: null }))
  .concat([{ kode: 'yud_bukti_tambahan', label: 'Bukti tambahan', keterangan: '', wajib: false, urut: 99, info_url: null, templat_url: null }]);

/** Nama berkas yudisium (258, pemilik 2026-12-04): <Label>_<Nama Lengkap>_<NIM>.<ext>; Bukti tambahan ke-n: "Bukti tambahan n".
 *  Sama dengan Apps Script namaBerkasYud_ (saat diunggah dan saat disalin ke folder fakultas). */
export function namaBerkasYudisium(label, nama, nim, ext = '', nomor = 0){
  const aman = s => String(s ?? '').replace(/[\\/:*?"<>|\r\n\t]+/g, '_').replace(/\s+/g, ' ').trim();
  const dasar = `${aman(label || 'Berkas')}${nomor ? ' ' + nomor : ''}_${aman(nama)}_${aman(nim)}`;
  return dasar.slice(0, 180) + (ext ? '.' + String(ext).toLowerCase() : '');
}
// 257: tanpa tombol Kirim; berkas pertama masuk antrean admin, tiap berkas diperiksa, lengkap otomatis.
export const NAMA_TAHAP_YUDISIUM = ['Unggah berkas yudisium', 'Berkas masuk antrean admin prodi', 'Diperiksa admin prodi per berkas',
  'Semua berkas wajib benar (lengkap)'];

/** Status periksa satu butir (257): benar bila ada berkas benar; menunggu bila ada berkas belum diperiksa; ditolak bila
 *  semua berkasnya ditolak; belum bila kosong. */
export function statusButirYudisium(berkas = []){
  if (berkas.some(f => f.periksa === 'benar')) return 'benar';
  if (berkas.some(f => !f.periksa)) return 'menunggu';
  return berkas.length ? 'ditolak' : 'belum';
}

/** Kelengkapan berkas yudisium: tiap butir daftar dengan berkasnya; kurang = label butir wajib yang belum ada.
 *  257: status tiap butir (statusButirYudisium), benar = butir wajib yang sudah benar, menunggu = berkas belum diperiksa,
 *  ditolak = label butir yang berkasnya ditolak semua. */
export function kelengkapanYudisium(daftar = BERKAS_YUDISIUM_BAWAAN, berkas = []){
  const butir = daftar.map(d => { const bs = berkas.filter(b => b.jenis === d.kode); return { ...d, berkas: bs, status: statusButirYudisium(bs) }; });
  const wajib = butir.filter(b => b.wajib);
  return { butir, wajib: wajib.length, ada: wajib.filter(b => b.berkas.length).length,
           kurang: wajib.filter(b => !b.berkas.length).map(b => b.label),
           benar: wajib.filter(b => b.status === 'benar').length,
           menunggu: berkas.filter(f => !f.periksa && daftar.some(d => d.kode === f.jenis)).length,
           ditolak: butir.filter(b => b.status === 'ditolak').map(b => b.label) };
}
/** Label jenis berkas; kode yud_ dan ta_ dari daftar yudisium atau berkas TA. */
export const labelBerkas = (kode, daftar = BERKAS_YUDISIUM_BAWAAN) => LABEL_BERKAS[kode] || daftar.find(d => d.kode === kode)?.label || kode;

// Berkas pendaftaran TA per tahap (174, 176; pemilik 2026-11-25): isi tabel ta_berkas yang aktif sesudah patch 176 (bukti
// bimbingan SIUP dinonaktifkan, bukti terdaftar TA di SIUP di pengajuan pembimbing); dipakai bila ta_berkas_daftar() belum ada
// (situs coba, contoh). Kode ta_* diunggah sebagai pengajuan_berkas.jenis; naskah_ta selalu wajib (seminar/sidang).
export const BERKAS_TA_BAWAAN = [
  ['penetapan_pembimbing', 'ta_terdaftar_siup', 'Bukti terdaftar TA di SIUP', 'KRS/KHS atau tangkapan layar SIUP yang menunjukkan mata kuliah Tugas Akhir sudah diambil semester ini.'],
  ['seminar_proposal', 'naskah_ta', 'Naskah proposal TA', 'PDF naskah proposal yang akan diseminarkan.'],
  ['seminar_kemajuan', 'naskah_ta', 'Laporan kemajuan TA', 'PDF laporan kemajuan yang akan diseminarkan.'],
  ['sidang_akhir', 'naskah_ta', 'Laporan akhir TA', 'PDF laporan akhir yang akan disidangkan.'],
  ['sidang_akhir', 'ta_transkrip', 'Transkrip atau KHS', 'Transkrip atau KHS terakhir dari SIUP.'],
  ['sidang_akhir', 'ta_artikel', 'Draf artikel atau bukti publikasi', 'Draf artikel ilmiah dari TA, atau LoA/bukti terbit bila sudah dipublikasikan.'],
  ['sidang_akhir', 'ta_kemiripan', 'Laporan cek kemiripan', 'Laporan hasil cek kemiripan (mis. Turnitin) atas laporan akhir yang akan disidangkan.'],   // 185
].map(([tahap, kode, label, keterangan]) => ({ tahap, kode, label, keterangan, wajib: true }));
/** Daftar berkas satu tahap TA (urut daftar) + 'Lainnya' opsional; bentuknya sama dengan daftar yudisium (kelengkapanYudisium). */
export const berkasTahapTA = (daftar = BERKAS_TA_BAWAAN, tahap) => daftar.filter(d => d.tahap === tahap)
  .map(({ kode, label, keterangan, wajib }) => ({ kode, label, keterangan: keterangan || '', wajib: !!wajib }))
  .concat([{ kode: 'lainnya', label: 'Lainnya', keterangan: 'Berkas pendukung lain (opsional).', wajib: false }]);
export const TAHAP_TA_BERKAS = ['penetapan_pembimbing', 'seminar_proposal', 'seminar_kemajuan', 'sidang_akhir'];

export const JENIS_PUB = [['jurnal', 'Jurnal'], ['prosiding', 'Prosiding'], ['buku', 'Buku'], ['lainnya', 'Lainnya']];
export const TINGKAT_PUB = [['internasional', 'Internasional'], ['nasional', 'Nasional'], ['wilayah', 'Wilayah']];
export const INDEKSASI = [['scopus', 'Scopus'], ['wos', 'Web of Science'], ['bereputasi', 'Internasional bereputasi lain'],
                          ['sinta', 'SINTA'], ['tidak_terindeks', 'Tidak terindeks']];
export const JENIS_LUARAN = [['paten', 'Paten'], ['paten_sederhana', 'Paten sederhana'], ['hak_cipta', 'Hak cipta'],
  ['desain_industri', 'Desain industri'], ['merek', 'Merek'], ['ttg', 'Teknologi tepat guna'], ['produk', 'Produk'],
  ['buku_isbn', 'Buku ber-ISBN'], ['book_chapter', 'Book chapter']];

export const TAHAP_TA = [['seminar_proposal', 'Seminar proposal'], ['seminar_kemajuan', 'Seminar kemajuan'], ['sidang_akhir', 'Sidang akhir']];
// 249 (pemilik 2026-12-03): pembimbing menyatakan layak maju; Koordinator TA menetapkan penguji, admin prodi mengisi jadwal dan ruang.
export const NAMA_TAHAP_TA = ['Isi dan unggah naskah', 'Diperiksa pembimbing 1 (layak maju)', 'Penguji (Koordinator TA) dan jadwal (admin prodi)', 'Terjadwal'];
// Penguji seminar/sidang (249): ta_penguji = NIDN berurutan, ta_penguji_luar = penguji 2 dari luar prodi. Dua penguji wajib.
// Penguji 1 = ketua sidang, hanya pada sidang akhir (pemilik 2026-12-03). p.penguji_siap: dari mhs_lihat (halaman mahasiswa).
export const pengujiLengkap = p => p?.penguji_siap === true || (p?.ta_penguji || []).length >= 2
  || ((p?.ta_penguji || []).length === 1 && !!String(p?.ta_penguji_luar || '').trim());
export const labelPenguji = (tahap, i) => i === 0 ? (tahap === 'sidang_akhir' ? 'Penguji 1 (ketua sidang)' : 'Penguji 1') : `Penguji ${i + 1}`;
/** [{label, nama}] berurutan: NIDN (nama lewat `nama`) lalu nama luar prodi. */
export function daftarPenguji(tahap, penguji = [], luar = null, nama = x => x){
  const xs = [...(penguji || []).map(nama), ...(String(luar || '').trim() ? [String(luar).trim()] : [])].filter(Boolean);
  return xs.map((n, i) => ({ label: labelPenguji(tahap, i), nama: n }));
}
export const teksPenguji = (tahap, penguji, luar, nama) => daftarPenguji(tahap, penguji, luar, nama).map(x => `${x.label}: ${x.nama}`).join('; ');
// Pengajuan pembimbing TA (110, pemilik 2026-11-18): sekali di awal; koordinator TA menetapkan pembimbing menurut
// kelompok keahlian (KK) dan kuota. Pembimbing 1 harus KK sama atau berdekatan; seminar/sidang memakai penetapan ini.
export const TAHAP_PEMBIMBING_TA = 'penetapan_pembimbing';
export const TAHAP_TA_AJU = [[TAHAP_PEMBIMBING_TA, 'Pengajuan pembimbing TA'], ...TAHAP_TA];
export const NAMA_TAHAP_PEMBIMBING_TA = ['Isi KK, judul awal, dan usulan pembimbing', 'Dikirim ke koordinator TA',
                                         'Diperiksa koordinator TA; pembimbing ditetapkan', 'Pembimbing TA ditetapkan'];
export const penetapanTA = p => p?.jenis === 'ta' && p?.data?.tahap_ta === TAHAP_PEMBIMBING_TA;
// Syarat TA K26 (196-197, pemilik 2026-11-27): 2 MK pilihan sesuai KK topik TA (peminatan MK = kode KK) yang telah, sedang,
// atau akan diambil; koordinator TA memeriksa transkrip/KRS/rencana studi. K21 belum.
/** MK pilihan K26 dari data.json: [{kode, nama, sks, peminatan}]. */
export const mkPilihanK26 = D => ((D?.kurikulum || []).find(k => k.kode === 'K26')?.mk || [])
  .filter(m => m.sifat === 'pilihan').map(m => ({ kode: m.kode, nama: m.nama, sks: m.sks, peminatan: m.peminatan }));
/** MK pilihan untuk satu KK, urut nama. */
export const mkPilihanBidang = (xs, kk) => (xs || []).filter(m => !!kk && m.peminatan === kk)
  .sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id'));
/** Teks status verifikasi transkrip (data.mk_pilihan_cek). */
export const teksCekMK = c => !c ? 'belum diverifikasi koordinator TA'
  : c.sesuai ? `sesuai (${c.oleh || 'koordinator TA'})` : `TIDAK sesuai${c.catatan ? ': ' + c.catatan : ''}`;
// Dosen yang boleh jadi pembimbing 1 untuk KK topik TA (pembimbing_pilihan_ta(): kk_cocok = KK sendiri + berdekatan).
export const pembimbingCocok = (dosen, kk) => (dosen || []).filter(d => !!kk && (d.kk_cocok || []).includes(kk));
// 224 (pemilik 2026-12-01): pembimbing 1 boleh lintas KK. Semua dosen tampil: KK sama dulu, lalu berdekatan, lalu KK lain
// (abjad di tiap kelompok); ket = '' | 'berdekatan' | 'KK lain'.
export function pembimbingUrutKK(dosen, kk){
  const ket = d => !kk || d.kk === kk ? '' : (d.kk_cocok || []).includes(kk) ? 'berdekatan' : 'KK lain';
  const urut = { '': 0, berdekatan: 1, 'KK lain': 2 };
  return (dosen || []).map(d => ({ ...d, ket: ket(d) }))
    .sort((a, b) => (urut[a.ket] - urut[b.ket]) || String(a.nama).localeCompare(String(b.nama), 'id'));
}
// Sama dengan public.ta_kk_cocok (110): KK sama, atau pasangan ta_kk_dekat {kk_a, kk_b} (dua arah).
export const kkCocok = (kkTa, kkDosen, dekat = []) => !!kkTa && !!kkDosen && (kkTa === kkDosen
  || dekat.some(k => (k.kk_a === kkTa && k.kk_b === kkDosen) || (k.kk_b === kkTa && k.kk_a === kkDosen)));
// Semester (180): Ganjil September-Februari, Genap Maret-Agustus (sama dengan semester_tanggal, 138). ts = tahun akhir
// tahun akademik. Masukan: tanggal/waktu ISO; waktu dengan jam dibaca dalam WIB.
export function semesterTA(t){
  let x = String(t || '');
  if (/T\d{2}:/.test(x) && !Number.isNaN(Date.parse(x))) x = new Date(Date.parse(x) + 7 * 3600e3).toISOString();
  const m = x.match(/^(\d{4})-(\d{2})/); if (!m) return null;
  const y = +m[1], b = +m[2];
  return b >= 9 ? { ts: y + 1, sm: 'Ganjil' } : b <= 2 ? { ts: y, sm: 'Ganjil' } : { ts: y, sm: 'Genap' };
}
export const kunciSemester = s => s ? `${s.ts} ${s.sm}` : '';
export const teksSemester = s => s ? `${s.ts - 1}/${s.ts} ${s.sm}` : '';
// Semester ke-n sesudah (n > 0) atau sebelum (n < 0) s.
export function geserSemester(s, n){
  let i = s.ts * 2 + (s.sm === 'Genap' ? 1 : 0) + n;
  return { ts: Math.floor(i / 2), sm: i % 2 ? 'Genap' : 'Ganjil' };
}

// Pilihan pembimbing 1 untuk koordinator TA: baris ta_beban(ts, sm) -> cocok KK dulu, lalu abjad; teks "Nama - KK - 2/5".
// dibimbing (180) = mahasiswa semester sebelumnya yang belum lulus; hanya informasi, tidak dihitung kuota.
export function pilihanPembimbingTA(rows = [], kkTa = '', dekat = []){
  return rows.map(r => {
    const cocok = kkCocok(kkTa, r.kk, dekat), lebih = r.kuota != null && r.beban >= r.kuota;
    return { ...r, cocok, lebih, teks: `${r.nama} — ${r.kk || 'KK belum diisi'} — ${r.beban}${r.kuota == null ? '' : '/' + r.kuota}`
      + `${lebih ? ' (kuota penuh)' : ''}${cocok ? '' : ' (di luar KK)'}${r.dibimbing ? ` · ${r.dibimbing} masih dibimbing` : ''}` };
  }).sort((a, b) => (b.cocok - a.cocok) || String(a.nama).localeCompare(String(b.nama), 'id'));
}

// Pemilik 2026-12-01: surat keterangan aktif kuliah TIDAK diterbitkan prodi -> bukan pilihan lagi; labelnya tetap untuk data lama.
export const JENIS_SURAT_LAMA = [['aktif_kuliah', 'Surat keterangan aktif kuliah']];
export const JENIS_SURAT = [['izin_penelitian', 'Surat izin penelitian/survei'],
                            ['rekomendasi', 'Surat rekomendasi']];
export const NAMA_TAHAP_SURAT = ['Isi permohonan', 'Dikirim ke prodi', 'Diproses admin prodi', 'Surat terbit'];

export const LABEL_BERKAS = {
  surat_permohonan: 'Surat permohonan KP', surat_balasan: 'Surat balasan instansi', laporan_kp: 'Laporan KP',
  surat_selesai: 'Surat keterangan selesai', logbook: 'Logbook', nilai_lapangan: 'Nilai pembimbing lapangan',
  laporan_lomba: 'Laporan lomba', sertifikat: 'Sertifikat/piagam', surat_tugas: 'SK/surat tugas', foto: 'Foto kegiatan',
  lainnya: 'Lainnya', surat_pengantar: 'Surat pengantar dari prodi', surat_jadi: 'Surat dari prodi (bertanda tangan)',
  naskah_ta: 'Naskah TA (proposal / laporan kemajuan / laporan akhir)',
  ta_bukti_bimbingan: 'Bukti bimbingan SIUP', ta_terdaftar_siup: 'Bukti terdaftar TA di SIUP', ta_transkrip: 'Transkrip atau KHS', ta_artikel: 'Draf artikel atau bukti publikasi',   // 174
  ta_kemiripan: 'Laporan cek kemiripan',   // 185
  bukti_luaran: 'Bukti publikasi/luaran (naskah, LoA, sertifikat HKI, halaman ISBN)',
  dokumen_pendukung: 'Dokumen pendukung alasan cuti',   // 231
  formulir_ttd: 'Formulir bertanda tangan (PDF)',   // 253
};

export const LABEL_STATUS = {
  draf: 'Draf (belum dikirim)', pembimbing: 'Diperiksa dosen pembimbing', admin: 'Diperiksa admin prodi',
  disetujui: 'Disetujui', dikembalikan: 'Dikembalikan untuk diperbaiki', ditolak: 'Ditolak',
  dibatalkan: 'Dibatalkan',   // 161 (pemilik 2026-11-24): oleh mahasiswa (draf/dikembalikan) atau prodi atas permintaan
};
// Pengajuan yang bisa dibatalkan mahasiswa sendiri (161): masih di tangannya, tahap pengajuan.
export const bolehBatalMhs = p => (p.tahap || 'pengajuan') === 'pengajuan' && ['draf', 'dikembalikan'].includes(p.status);
// Pengajuan yang bisa dibatalkan prodi (161, pengajuan_batalkan): belum diputuskan akhir.
export const bolehBatalProdi = p => !['dibatalkan', 'ditolak'].includes(p.status)
  && !(p.status === 'disetujui' && ((p.tahap || 'pengajuan') === 'selesai' || p.jenis !== 'kp'));

export const TINGKAT = [['internasional', 'Internasional'], ['nasional', 'Nasional'], ['wilayah_lokal', 'Wilayah/lokal']];
export const BIDANG = [['akademik', 'Akademik'], ['non_akademik', 'Non-akademik']];

// Jalur proses untuk ditampilkan: empat tahap tetap; keadaan dari status sekarang dan riwayat.
// Hasil [{kunci, label, keadaan: 'selesai'|'kini'|'nanti'|'kembali'|'tolak', waktu, oleh, catatan}].
const TAHAP = [['draf', 'Isi dan unggah berkas'], ['pembimbing', 'Diperiksa dosen pembimbing'],
               ['admin', 'Diperiksa admin prodi'], ['disetujui', 'Disetujui']];
// Laporan selesai KP (instal-lengkap.sql): label tahap dan berkasnya.
export const NAMA_TAHAP_SELESAI = ['Isi laporan selesai', 'Diperiksa dosen pembimbing', 'Diperiksa koordinator KP/admin', 'KP selesai'];
// Pengajuan KP (107, pemilik 2026-11-18): langsung ke koordinator KP/admin, yang menetapkan dosen pembimbing (kuota).
export const NAMA_TAHAP_KP = ['Isi pengajuan dan unggah surat', 'Dikirim ke koordinator KP', 'Diperiksa koordinator KP; pembimbing ditetapkan',
                              'Surat pengantar terbit'];
// Laporan lomba (108, pemilik 2026-11-18): satu persetujuan, dari dosen pembimbing, pembina kemahasiswaan, atau admin.
export const NAMA_TAHAP_LOMBA = ['Isi laporan dan unggah bukti', 'Diperiksa dosen pembimbing atau pembina kemahasiswaan',
                                 'Disahkan (satu persetujuan)', 'Tercatat sebagai prestasi'];
// nilai_lapangan tidak di sini: diunggah dosen pembimbing, koordinator KP, atau admin (instal-lengkap.sql).
export const BERKAS_SELESAI = ['laporan_kp', 'surat_selesai', 'logbook', 'surat_balasan', 'foto', 'lainnya'];

// Program pengajuan KP (instal-lengkap.sql, pemilik 2026-11-17): kosong = Kerja Praktik.
export const PROGRAM_KP = [['kp', 'Kerja Praktik (KP)'], ['magang', 'Magang (MBKM)']];
export const labelProgram = v => (PROGRAM_KP.find(x => x[0] === (v || 'kp')) || PROGRAM_KP[0])[1];

// Status untuk dibaca manusia, dengan tahap KP.
export function labelStatus(p){
  if (p.jenis === 'cuti') return { pembimbing: 'Menunggu persetujuan dosen wali', admin: 'Menunggu persetujuan Kaprodi',
    disetujui: 'Disetujui; formulir ber-QR siap' }[p.status] || LABEL_STATUS[p.status] || p.status;
  if (p.jenis === 'undur_diri') return { admin: 'Menunggu Kaprodi', disetujui: 'Diketahui Kaprodi; surat ber-QR siap' }[p.status]
    || LABEL_STATUS[p.status] || p.status;
  if (p.jenis === 'surat') return { admin: 'Diproses admin prodi', disetujui: 'Surat terbit' }[p.status] || LABEL_STATUS[p.status] || p.status;
  if (p.jenis === 'yudisium') return { admin: 'Diperiksa admin prodi', disetujui: 'Berkas lengkap; disahkan admin prodi' }[p.status]
    || LABEL_STATUS[p.status] || p.status;
  if (penetapanTA(p)) return { pembimbing: 'Diperiksa koordinator TA', admin: 'Diperiksa koordinator TA',
    disetujui: 'Pembimbing TA ditetapkan' }[p.status] || LABEL_STATUS[p.status] || p.status;
  if (p.jenis === 'ta') return { pembimbing: 'Diperiksa pembimbing 1',
    admin: pengujiLengkap(p) ? 'Layak maju; menunggu jadwal dari admin prodi' : 'Layak maju; menunggu penguji dari Koordinator TA', disetujui: 'Terjadwal' }[p.status]
    || LABEL_STATUS[p.status] || p.status;
  if (p.jenis === 'lomba') return { pembimbing: 'Diperiksa dosen pembimbing atau pembina kemahasiswaan', admin: 'Diperiksa pembina kemahasiswaan/admin',
    disetujui: 'Disahkan; tercatat sebagai prestasi' }[p.status] || LABEL_STATUS[p.status] || p.status;
  if (p.jenis === 'kabar') return { pembimbing: p.pembimbing_id ? 'Diperiksa dosen pendamping atau pembina kemahasiswaan'
    : 'Diperiksa pembina kemahasiswaan/admin', admin: 'Diperiksa pembina kemahasiswaan/admin',
    disetujui: 'Disahkan; terbit di situs prodi' }[p.status] || LABEL_STATUS[p.status] || p.status;
  if (p.jenis === 'kp' && p.tahap === 'selesai') return { pembimbing: 'Laporan selesai: diperiksa dosen pembimbing',
    admin: 'Laporan selesai: diperiksa koordinator KP/admin', disetujui: 'KP selesai', dikembalikan: 'Laporan selesai dikembalikan untuk diperbaiki',
    ditolak: 'Laporan selesai ditolak' }[p.status] || p.status;
  // Jawaban instansi atas surat pengantar (107): data.jawaban_instansi 'diterima' | 'ditolak'.
  if (p.jenis === 'kp' && p.status === 'ditolak' && p.data?.jawaban_instansi === 'ditolak') return 'Ditolak instansi; pengajuan ditutup';
  if (p.jenis === 'kp' && p.status === 'disetujui') return p.data?.jawaban_instansi === 'diterima'
    ? 'Diterima instansi; KP dilaksanakan (pelaporan selesai belum dikirim)' : 'Surat pengantar terbit; menunggu jawaban instansi';
  if (p.jenis === 'kp' && p.status === 'admin') return 'Diperiksa koordinator KP/admin';
  return LABEL_STATUS[p.status] || p.status;
}

// Jalur satu tahap KP (atau lomba): status dan riwayat tahap itu saja. Riwayat tanpa tahap = pengajuan (patch 90).
export function jalurTahap(p, tahap = 'pengajuan'){
  const r = (p.riwayat || p.pengajuan_riwayat || []).filter(x => (x.tahap || 'pengajuan') === tahap);
  if (tahap === 'pengajuan') return jalur(p.tahap === 'selesai' ? 'disetujui' : p.status, r, p.jenis === 'surat' ? NAMA_TAHAP_SURAT : p.jenis === 'ta' ? (penetapanTA(p) ? NAMA_TAHAP_PEMBIMBING_TA : NAMA_TAHAP_TA) : p.jenis === 'kp' ? NAMA_TAHAP_KP : p.jenis === 'lomba' ? NAMA_TAHAP_LOMBA : p.jenis === 'yudisium' ? NAMA_TAHAP_YUDISIUM : p.jenis === 'kabar' ? NAMA_TAHAP_KABAR
    : p.jenis === 'cuti' ? NAMA_TAHAP_CUTI : p.jenis === 'undur_diri' ? NAMA_TAHAP_UNDUR : null);
  return jalur(p.tahap === 'selesai' ? p.status : 'draf', r, NAMA_TAHAP_SELESAI);
}

export function periksaSelesai(d = {}){
  const g = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.tanggal_mulai || ''))) g.push('Isi tanggal mulai KP.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.tanggal_selesai || ''))) g.push('Isi tanggal selesai KP.');
  if (d.tanggal_mulai && d.tanggal_selesai && d.tanggal_selesai < d.tanggal_mulai) g.push('Tanggal selesai tidak boleh sebelum tanggal mulai.');
  if (!String(d.pembimbing_lapangan || '').trim()) g.push('Isi nama pembimbing lapangan.');
  if (String(d.ringkasan || '').trim().length < 30) g.push('Tulis ringkasan kegiatan (minimal 30 huruf).');
  return g;
}

export function jalur(status, riwayat = [], nama = null){
  // Hanya perpindahan status; catatan tanpa perpindahan (mis. "Mengunggah surat pengantar") dilewati.
  const urut = [...riwayat].sort((a, b) => String(a.waktu).localeCompare(String(b.waktu)));
  const pindah = urut.filter((r, i) => i === 0 || r.status !== urut[i - 1].status);
  const terakhir = k => [...pindah].reverse().find(r => r.status === k);
  // 161: dibatalkan = satu langkah penutup.
  if (status === 'dibatalkan') return [{ kunci: 'dibatalkan', label: 'Dibatalkan', keadaan: 'batal', ...info(terakhir('dibatalkan')) }];
  const posisi ={ draf: 0, dikembalikan: 0, pembimbing: 1, admin: 2, disetujui: 3, ditolak: 3 }[status] ?? 0;
  return TAHAP.map(([kunci, label0], i) => {
    const label = nama ? nama[i] : label0;
    let keadaan = i < posisi ? 'selesai' : i === posisi ? 'kini' : 'nanti';
    if (status === 'disetujui' && i === 3) keadaan = 'selesai';
    if (status === 'ditolak' && i === 3) return { kunci: 'ditolak', label: 'Ditolak', keadaan: 'tolak', ...info(terakhir('ditolak')) };
    if (status === 'dikembalikan' && i === 0) return { kunci, label: 'Perbaiki lalu kirim lagi', keadaan: 'kembali', ...info(terakhir('dikembalikan')) };
    return { kunci, label, keadaan, ...(keadaan === 'selesai' ? info(terakhir(TAHAP[i + 1]?.[0] ?? kunci)) : {}) };
  });
}
const info = r => r ? { waktu: r.waktu, oleh: r.oleh, catatan: r.catatan || '' } : {};

// Status yang masih boleh diubah mahasiswa.
export const bolehUbah = s => s === 'draf' || s === 'dikembalikan';

// Anggota tim lomba dari teks, satu orang per baris: "104123011 - Nama", "104123011 Nama", atau "Nama".
export function bacaAnggota(teks){
  return String(teks || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).slice(0, 10).map(s => {
    const m = s.match(/^(\d{6,15})\s*[-–:,]?\s*(.*)$/);
    return m ? { nim: m[1], nama: m[2].trim() } : { nim: '', nama: s };
  }).filter(a => a.nama);
}
export const teksAnggota = xs => (xs || []).map(a => a.nim ? `${a.nim} - ${a.nama}` : a.nama).join('\n');

// 250 (pemilik 2026-12-03): lomba dan luaran: hanya mahasiswa prodi ini (NIM ada di data mahasiswa prodi) yang dicatat di
// tabel LKPS saat disetujui. Tidak diblokir; hanya ditandai. data.bukan_sipil = [{nim, nama}] dihitung server saat disimpan.
export const SIPIL_DICEK = ['lomba', 'luaran'];
export const nimBaku = s => String(s ?? '').replace(/\D/g, '');
/** Pengaju lalu anggota (anggota dengan NIM sama dengan pengaju dilewati), seperti urutan baris LKPS. [{nim, nama}] */
export function orangPengajuan(p){
  const nb = nimBaku(p?.nim), xs = Array.isArray(p?.data?.anggota) ? p.data.anggota : [];
  return [{ nim: p?.nim || '', nama: p?.nama || '' },
    ...xs.filter(a => !nimBaku(a.nim) || nimBaku(a.nim) !== nb).map(a => ({ nim: a.nim || '', nama: a.nama || '' }))];
}
/** Yang bukan mahasiswa Sipil. kenal = Set NIM baku yang dikenal (pencocokan terkini, cek_nim_sipil); null = tanda tersimpan. */
export function bukanSipil(p, kenal = null){
  if (!SIPIL_DICEK.includes(p?.jenis)) return [];
  if (!kenal) return Array.isArray(p?.data?.bukan_sipil) ? p.data.bukan_sipil : [];
  return orangPengajuan(p).filter(a => !nimBaku(a.nim) || !kenal.has(nimBaku(a.nim)));
}
export const teksBukanSipil = xs => (xs || []).map(a => `${a.nama}${a.nim ? ` (${a.nim})` : ' (tanpa NIM)'}`).join(', ');
/** Keterangan untuk pemeriksa dan mahasiswa; '' bila semua mahasiswa Sipil. */
export function catatanSipil(p, kenal = null){
  const bs = bukanSipil(p, kenal);
  if (!bs.length) return '';
  const t = teksBukanSipil(bs);
  if (p.jenis === 'luaran' && p.data?.bersama_dosen) return `${t}: tidak terdaftar sebagai mahasiswa prodi ini.`;
  return bs.length >= orangPengajuan(p).length
    ? `${t}: tidak ada yang terdaftar sebagai mahasiswa prodi ini. Bila disetujui tetap dicatat apa adanya di data prodi; periksa NIM-nya.`
    : `${t}: tidak terdaftar sebagai mahasiswa prodi ini, sehingga tidak dicatat di data prodi (LKPS) saat disetujui.`;
}

// 217 (pemilik 2026-11-29): pembimbing KP dan TA dipilih dari daftar DTPS (kolom dtps dari pembimbing_pilihan); dosen yang
// sudah tersimpan pada pengajuan (mis. ditetapkan koordinator) tetap tampil. Tanpa kolom dtps (patch 217 belum jalan): semua.
// PB_LAIN = pilihan "Pembimbing lain" (nama diketik: data.pembimbing_lain untuk KP, data.pembimbing_2_lain untuk TA).
export const PB_LAIN = '__lain';
export const pembimbingDTPS = (dosen, terpilih = '') => (dosen || []).filter(d => d.dtps !== false || (!!terpilih && d.id === terpilih));
export const teksPbLain = s => String(s || '').trim() ? `${String(s).trim()} (di luar daftar)` : '';
// 218: pembimbing 2 di luar daftar dengan jabatan dan instansinya.
export const teksPb2Luar = d => String(d?.pembimbing_2_lain || '').trim()
  ? teksPbLain([d.pembimbing_2_lain, d.pembimbing_2_jabatan, d.pembimbing_2_instansi].map(x => String(x || '').trim()).filter(Boolean).join(', ')) : '';
// Nama pembimbing untuk ringkasan: dosen dari daftar, atau nama yang diketik mahasiswa.
export const namaPembimbing = p => [p?.pembimbing || teksPbLain(p?.data?.pembimbing_lain),
  p?.pembimbing_2 || teksPb2Luar(p?.data)].filter(Boolean).join(', ');

// Pemeriksaan isian di peramban (basis data memeriksa lagi). Hasil: daftar pesan; kosong = lengkap.
export function periksaIsian(jenis, { nim, nama, pembimbing, data = {} }){
  const g = [];
  if (nim !== undefined && !/^\d{6,15}$/.test(String(nim).trim())) g.push('NIM harus angka 6–15 digit.');
  if (String(nama || '').trim().length < 2) g.push('Isi nama lengkap.');
  const lainKP = (jenis === 'kp' || jenis === 'lomba') && String(data.pembimbing_lain || '').trim().length >= 3;   // 217, lomba 270
  if (!pembimbing && !lainKP && !JENIS[jenis]?.tanpaPembimbing && !JENIS[jenis]?.pembimbingOpsional)
    g.push(jenis === 'kp' || jenis === 'lomba' ? 'Pilih dosen pembimbing, atau pilih "Pembimbing lain" dan tulis namanya (minimal 3 huruf).' : 'Pilih dosen pembimbing.');
  if (jenis === 'kp' && !String(data.instansi || '').trim()) g.push('Isi nama instansi tujuan KP.');
  if (jenis === 'lomba') {
    if (!String(data.nama_kegiatan || '').trim()) g.push('Isi nama kegiatan/lomba.');
    if (!data.tingkat) g.push('Pilih tingkat lomba.');
    if (!data.bidang) g.push('Pilih bidang lomba.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data.tanggal || ''))) g.push('Isi tanggal lomba.');
  }
  if (jenis === 'luaran') {
    if (!data.kategori) g.push('Pilih kategori: publikasi atau luaran.');
    if (String(data.judul || '').trim().length < 3) g.push('Tulis judul.');
    if (!/^\d{4}$/.test(String(data.tahun || ''))) g.push('Isi tahun terbit/terdaftar.');
    if (data.kategori === 'publikasi' && !data.jenis_pub) g.push('Pilih jenis publikasi.');
    if (data.kategori === 'luaran' && !data.jenis_luaran) g.push('Pilih jenis luaran.');
    if (data.doi_url && !/^https?:\/\/\S+$/i.test(data.doi_url)) g.push('DOI/URL harus diawali https://');
  }
  if (jenis === 'ta') {
    if (!data.tahap_ta) g.push('Pilih tahap TA.');
    if (data.tahap_ta === TAHAP_PEMBIMBING_TA && !data.kk_ta) g.push('Pilih kelompok keahlian topik TA.');
    if (data.tahap_ta === TAHAP_PEMBIMBING_TA && !data.kurikulum_ta) g.push('Pilih kurikulum Anda (K21 atau K26).');   // 196
    if (data.tahap_ta === TAHAP_PEMBIMBING_TA && data.kurikulum_ta === 'K26'
        && new Set((data.mk_pilihan_ta || []).filter(Boolean)).size !== 2) g.push('Pilih 2 mata kuliah pilihan sesuai bidang TA yang telah, sedang, atau akan Anda ambil.');
    if (String(data.judul || '').trim().length < 3) g.push(data.tahap_ta === TAHAP_PEMBIMBING_TA ? 'Tulis judul awal TA.' : 'Tulis judul TA.');
    if (data.pembimbing_2 && data.pembimbing_2 === pembimbing) g.push('Pembimbing 2 harus berbeda dari pembimbing 1.');
    if (data.pembimbing_2_lain !== undefined && !data.pembimbing_2 && String(data.pembimbing_2_lain).trim().length < 3)   // 217
      g.push('Tulis nama pembimbing 2 lain (minimal 3 huruf), atau pilih "(tidak ada)".');
    if (data.tahap_ta === TAHAP_PEMBIMBING_TA && String(data.pembimbing_2_lain || '').trim() && !data.pembimbing_2
        && String(data.pembimbing_2_instansi || '').trim().length < 2) g.push('Tulis instansi pembimbing 2 di luar daftar.');   // 218
    // 185: persen kemiripan laporan akhir (sama dengan mhs_rapikan); batasnya diperiksa saat dikirim.
    if (data.tahap_ta === 'sidang_akhir' && String(data.kemiripan_persen ?? '').trim() !== '' && persenKemiripan(data.kemiripan_persen) == null)
      g.push('Persen kemiripan harus angka 0 sampai 100.');
  }
  if (jenis === 'kabar') {   // 144: batas kabar_kegiatan (judul 3-200, ringkasan 20-1200)
    if (String(data.judul || '').trim().length < 3) g.push('Tulis judul kegiatan.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data.tanggal || ''))) g.push('Isi tanggal kegiatan.');
    const n = String(data.ringkasan || '').trim().length;
    if (n < 20 || n > 1200) g.push('Tulis ringkasan kegiatan (20–1200 huruf).');
    if (data.tautan && !/^https?:\/\/\S+$/i.test(data.tautan)) g.push('Tautan harus diawali https://');
  }
  // 231: sama dengan mhs_rapikan/mhs_kirim (alasan minimal 10 huruf; tahun akademik YYYY/YYYY).
  if (jenis === 'cuti' || jenis === 'undur_diri') {
    const [sm, ta] = jenis === 'cuti' ? [data.semester_cuti, data.ta_cuti] : [data.semester_mulai, data.ta_mulai];
    if (!['Ganjil', 'Genap'].includes(sm)) g.push(jenis === 'cuti' ? 'Pilih semester cuti.' : 'Pilih semester mulai mengundurkan diri.');
    if (!/^\d{4}\/\d{4}$/.test(String(ta || ''))) g.push('Pilih tahun akademik.');
    if (String(data.alasan || '').trim().length < 10) g.push(jenis === 'cuti' ? 'Tulis alasan cuti (minimal 10 huruf).' : 'Tulis alasan pengunduran diri (minimal 10 huruf).');
    if (jenis === 'cuti' && data.angkatan && !/^\d{4}$/.test(String(data.angkatan))) g.push('Angkatan ditulis 4 angka tahun, mis. 2023.');
  }
  if (jenis === 'surat') {
    if (!data.jenis_surat) g.push('Pilih jenis surat.');
    else if (data.jenis_surat === 'aktif_kuliah') g.push('Surat keterangan aktif kuliah tidak diterbitkan prodi.');
    if (String(data.keperluan || '').trim().length < 5) g.push('Tulis keperluan surat.');
    if (['izin_penelitian', 'rekomendasi'].includes(data.jenis_surat) && !String(data.tujuan_surat || '').trim()) g.push('Tulis tujuan surat (kepada siapa).');
    if (data.jenis_surat === 'izin_penelitian' && !String(data.judul_penelitian || '').trim()) g.push('Tulis judul penelitian.');
  }
  return g;
}

export const judulPengajuan = p => p.jenis === 'kp' ? (p.data?.instansi || 'KP') : p.jenis === 'ta' ? (p.data?.judul || 'Tugas Akhir')
  : p.jenis === 'luaran' ? (p.data?.judul || 'Publikasi/luaran') : p.jenis === 'yudisium' ? 'Berkas yudisium'
  : p.jenis === 'kabar' ? (p.data?.judul || 'Kabar kegiatan')
  : p.jenis === 'cuti' ? ['Cuti akademik', p.data?.semester_cuti, p.data?.ta_cuti].filter(Boolean).join(' ')
  : p.jenis === 'undur_diri' ? ['Pengunduran diri', p.data?.semester_mulai && `mulai ${p.data.semester_mulai}`, p.data?.ta_mulai].filter(Boolean).join(' ')
  : p.jenis === 'surat' ? (([...JENIS_SURAT, ...JENIS_SURAT_LAMA].find(x => x[0] === p.data?.jenis_surat) || [, 'Surat'])[1]) : (p.data?.nama_kegiatan || 'Lomba');

export const keB64 = f => new Promise((ok, gagal) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1] || '');
  r.onerror = () => gagal(r.error);
  r.readAsDataURL(f);
});

// Hasil isiBerkas_ Apps Script ({name, mime, data base64}) dibuka di tab baru.
export function bukaIsi(out){
  const b = Uint8Array.from(atob(out.data), c => c.charCodeAt(0));
  const u = URL.createObjectURL(new Blob([b], { type: out.mime || 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = u; a.target = '_blank'; a.rel = 'noopener';
  if (!/^(application\/pdf|image\/)/.test(out.mime || '')) a.download = out.name || 'berkas';
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}

// Buka berkas privat lewat Apps Script (pemilik 2026-12-01, "kenapa lama yang bukanya"): tab dibuka SAAT diklik dengan tulisan
// "Memuat berkas…" (tidak dianggap pop-up, dan terlihat bahwa sedang memuat), lalu diisi saat berkas tiba; berkas yang sudah
// dibuka disimpan selama halaman terbuka (paling banyak 8) sehingga membuka ulang langsung tampil. Panggil TANPA await sebelumnya
// di penangan klik. kunci: pengenal berkas (mis. 'mhs_buka_prodi:12'); ambil: () => appsScript({...}).
const SIMPAN_BERKAS = new Map();
const tampilDiTab = mime => /^(application\/pdf|image\/)/.test(mime || '');
// Tampilan menunggu di tab baru (pemilik 2026-12-02: "tampilan menarik ketika membuka file menunggu"): kartu di tengah, putaran,
// penghitung detik (diperbarui dari halaman asal), pesan setelah 15 detik; bila gagal, pesan galat dan tombol Tutup (tab tidak
// ditutup diam-diam). Warna dari tema.css situs (variabel), dimuat di tab itu.
const escT = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function htmlTungguBerkas(judul = '', tema = 'tema.css'){
  return `<link rel="stylesheet" href="${escT(tema)}">
<style>
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg);
       font:15px/1.55 var(--sans, system-ui, sans-serif);color:var(--ink)}
  .k{background:var(--panel);border:1px solid var(--line);border-top:4px solid var(--biru);border-radius:8px;padding:32px 36px;max-width:420px;
     width:calc(100% - 32px);text-align:center;box-sizing:border-box}
  .p{width:44px;height:44px;margin:0 auto 18px;border-radius:50%;border:4px solid var(--line);border-top-color:var(--biru);animation:p 0.9s linear infinite}
  @keyframes p{to{transform:rotate(360deg)}}
  @media (prefers-reduced-motion:reduce){.p{animation-duration:2.5s}}
  h1{font-size:19px;margin:0 0 4px;color:var(--biru);font-weight:600}
  .n{font-size:14px;word-break:break-word;margin:0 0 10px}
  .ket{font-size:13.5px;color:var(--muted);margin:0}
  .d{font:12.5px var(--mono, monospace);color:var(--muted);margin-top:14px}
  .lama{display:none;margin-top:12px;font-size:13px;color:#8A5A00;background:#FFF8E5;border:1px solid #E8D9A8;border-radius:4px;padding:8px 10px}
  .k.galat{border-top-color:var(--merah)} .k.galat h1{color:var(--merah)} .k.galat .p{display:none}
  button{margin-top:16px;font:inherit;font-weight:600;background:var(--biru);color:#fff;border:0;border-radius:4px;padding:8px 18px;cursor:pointer}
</style>
<div class="k" id="k" role="status" aria-live="polite">
  <div class="p" aria-hidden="true"></div>
  <h1 id="j">Membuka berkas</h1>
  ${judul ? `<p class="n">${escT(judul)}</p>` : ''}
  <p class="ket" id="ket">Berkas diambil dengan aman dari penyimpanan prodi. Berkas besar bisa perlu beberapa detik.</p>
  <div class="d" id="d">0 detik</div>
  <div class="lama" id="lama">Masih memuat. Koneksi atau berkas mungkin besar; jangan tutup tab ini.</div>
</div>`;
}
export async function bukaBerkas(kunci, ambil, judul = ''){
  const ada = SIMPAN_BERKAS.get(kunci);
  let w = null, jam = null;
  if (!ada || tampilDiTab(ada.mime)) { try { w = window.open('', '_blank'); } catch { w = null; } }
  if (w && !ada) {
    try {
      w.document.title = 'Membuka berkas…';
      w.document.body.innerHTML = htmlTungguBerkas(judul, new URL('tema.css', location.href).href);   // tab kosong: alamat lengkap
      const mulai = Date.now();
      jam = setInterval(() => {
        try {
          if (w.closed) return clearInterval(jam);
          const n = Math.round((Date.now() - mulai) / 1000), d = w.document.getElementById('d');
          if (d) d.textContent = `${n} detik`;
          if (n >= 15) { const l = w.document.getElementById('lama'); if (l) l.style.display = 'block'; }
        } catch { clearInterval(jam); }
      }, 1000);
    } catch { /* tab tetap dipakai */ }
  }
  const henti = () => { if (jam) clearInterval(jam); };
  try {
    const x = ada || await ambil().then(out => {
      const b = Uint8Array.from(atob(out.data), c => c.charCodeAt(0));
      return { url: URL.createObjectURL(new Blob([b], { type: out.mime || 'application/octet-stream' })), mime: out.mime || '', name: out.name || 'berkas' };
    });
    if (!ada) {
      SIMPAN_BERKAS.set(kunci, x);
      if (SIMPAN_BERKAS.size > 8) { const [k, lama] = SIMPAN_BERKAS.entries().next().value; URL.revokeObjectURL(lama.url); SIMPAN_BERKAS.delete(k); }
    }
    henti();
    if (tampilDiTab(x.mime) && w) { try { w.opener = null; } catch { /* abaikan */ } w.location.href = x.url; return; }
    if (w) w.close();
    const a = document.createElement('a');
    a.href = x.url;
    if (tampilDiTab(x.mime)) { a.target = '_blank'; a.rel = 'noopener'; } else a.download = x.name;
    a.click();
  } catch (e) {
    henti();
    // Gagal: tampilkan alasannya di tab yang sudah terbuka (bukan menutupnya diam-diam), lalu teruskan galat ke halaman asal.
    try {
      if (w && !w.closed) {
        w.document.title = 'Berkas gagal dibuka';
        const k = w.document.getElementById('k');
        if (k) {
          k.classList.add('galat');
          w.document.getElementById('j').textContent = 'Berkas gagal dibuka';
          w.document.getElementById('ket').textContent = (e && e.message) || String(e);
          w.document.getElementById('d').textContent = 'Coba lagi dari halaman sebelumnya; bila tetap gagal, hubungi admin prodi.';
          w.document.getElementById('lama').style.display = 'none';
          const b = w.document.createElement('button'); b.textContent = 'Tutup tab ini'; b.onclick = () => w.close(); k.appendChild(b);
        } else w.close();
      }
    } catch { try { w?.close(); } catch { /* abaikan */ } }
    throw e;
  }
}

// Panggil Apps Script (UPLOAD_URL di config.js).
// 263 (pemilik 2026-12-04): kabar status ke mahasiswa diantre 4 jam dan dilewati bila tautannya sudah dibuka. Hasil mhs_kabari -> teks.
export const teksKabarMhs = r => r?.antre ? ' Mahasiswa dikabari lewat email dalam 4 jam bila belum membuka tautannya.'
  : r?.terkirim ? ' Mahasiswa dikabari lewat email.' : '';

export async function appsScript(isi){
  const res = await fetch(window.UPLOAD_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                                               body: JSON.stringify(isi) });
  const out = await res.json();
  if (!out.ok) throw new Error(out.error || 'Gagal.');
  return out;
}

// ---------- Rekap dan unduhan per periode (pemilik 2026-11-17) ----------
// Waktu satu pengajuan untuk saringan TS/tahun (sdgs-unduh.js cocokPeriode memakai {tahun, bulan}):
// KP = tanggal mulai di laporan selesai, lalu tanggal mulai dari jawaban instansi (107), lalu rencana mulai, lalu tanggal dibuat; lomba = tanggal lomba, lalu dibuat.
// 223 (pemilik 2026-11-30): semester pengambilan SKS KP (diatur admin/koordinator KP) menentukan periode bila diisi:
// Ganjil = 1 September tahun pertama, Genap = 1 Maret tahun kedua (TS berganti bulan 9). '' bila tidak diisi.
export function acuanSemesterKP(d){
  const m = String(d?.sks_ta || '').match(/^(\d{4})\/(\d{4})$/);
  return !m ? '' : d.sks_semester === 'Ganjil' ? `${m[1]}-09-01` : d.sks_semester === 'Genap' ? `${m[2]}-03-01` : '';   // 225: Genap = 1 Maret
}
// 225 (pemilik 2026-12-01): KP biasanya saat libur; mulai Juni-Agustus dihitung Ganjil (1 September), Januari-Februari
// dihitung Genap (1 Maret); bulan lain apa adanya. Sama dengan public.kp_geser_libur.
export function geserLiburKP(t){
  const m = String(t || '').match(/^(\d{4})-(\d{2})/); if (!m) return String(t || '');
  return +m[2] >= 6 && +m[2] <= 8 ? `${m[1]}-09-01` : +m[2] <= 2 ? `${m[1]}-03-01` : String(t);
}
export const teksSemesterKP = d => acuanSemesterKP(d) ? `${d.sks_semester} ${d.sks_ta}` : '';
export function waktuPengajuan(p){
  const d = p.data || {}, s = p.data_selesai || {};
  const t = String((p.jenis === 'kp' ? acuanSemesterKP(d) || geserLiburKP(s.tanggal_mulai || d.tanggal_mulai || d.rencana_mulai || '') : d.tanggal) || p.dibuat || '');
  const m = t.match(/^(\d{4})-(\d{2})/);
  return m ? { tahun: +m[1], bulan: +m[2] } : { tahun: 0, bulan: 0 };
}

// Keadaan KP untuk rekap: 'selesai' (laporan selesai disahkan), 'berjalan' (ditampilkan "dilaksanakan": pengajuan
// disetujui atau laporan selesai sedang diperiksa), 'proses' (pengajuan belum disetujui), 'ditolak' (prodi atau instansi), 'draf'.
export function keadaanKP(p){
  if (p.status === 'draf') return 'draf';
  if (p.status === 'ditolak') return 'ditolak';
  if (p.status === 'dibatalkan') return 'dibatalkan';   // 161: tidak ikut rekap
  if (p.tahap === 'selesai') return p.status === 'disetujui' ? 'selesai' : 'berjalan';
  return p.status === 'disetujui' ? 'berjalan' : 'proses';
}

// Ringkasan: angka KP dan lomba, serta KP per instansi (nama instansi disatukan tanpa beda huruf besar/spasi).
export function rekapPengajuan(xs){
  const masuk = p => !['draf', 'dibatalkan'].includes(p.status);   // 161: dibatalkan tidak dihitung
  const kp = xs.filter(p => p.jenis === 'kp' && masuk(p)), lomba = xs.filter(p => p.jenis === 'lomba' && masuk(p));
  const hit = (ys, f) => ys.filter(f).length;
  const per = new Map();
  for (const p of kp) {
    const nama = String(p.data?.instansi || '').trim().replace(/\s+/g, ' ');
    if (!nama) continue;
    const k = nama.toLowerCase(), x = per.get(k) || { instansi: nama, mahasiswa: 0, selesai: 0, berjalan: 0 };
    x.mahasiswa++; const e = keadaanKP(p);
    if (e === 'selesai') x.selesai++; else if (e === 'berjalan') x.berjalan++;
    per.set(k, x);
  }
  return {
    kp: { semua: kp.length, selesai: hit(kp, p => keadaanKP(p) === 'selesai'), berjalan: hit(kp, p => keadaanKP(p) === 'berjalan'),
          proses: hit(kp, p => keadaanKP(p) === 'proses') },
    lomba: { semua: lomba.length, disetujui: hit(lomba, p => p.status === 'disetujui'),
             tingkat: Object.fromEntries(TINGKAT.map(([k]) => [k, hit(lomba, p => p.status === 'disetujui' && p.data?.tingkat === k)])) },
    instansi: [...per.values()].sort((a, b) => b.mahasiswa - a.mahasiswa || a.instansi.localeCompare(b.instansi)),
    // 122: berkas yudisium per status (draf tidak ikut, sama dengan jenis lain).
    yudisium: (ys => ({ semua: ys.length, diperiksa: hit(ys, p => p.status === 'admin'), disahkan: hit(ys, p => p.status === 'disetujui'),
                        dikembalikan: hit(ys, p => p.status === 'dikembalikan') }))(xs.filter(p => p.jenis === 'yudisium' && masuk(p))),
  };
}

// Isi lembar Excel (untuk admin; memuat NIM). Sel tautan berbentuk {t, l}.
const LABEL_KEADAAN = { selesai: 'KP selesai', berjalan: 'KP dilaksanakan', proses: 'Pengajuan diperiksa', ditolak: 'Ditolak', draf: 'Draf' };
export function lembarPengajuan(xs, tsTeks = () => '', daftarYud = BERKAS_YUDISIUM_BAWAAN){
  const masuk = p => !['draf', 'dibatalkan'].includes(p.status);   // 161: dibatalkan tidak dihitung
  const kp = xs.filter(p => p.jenis === 'kp' && masuk(p)), lomba = xs.filter(p => p.jenis === 'lomba' && masuk(p));
  const yud = xs.filter(p => p.jenis === 'yudisium' && masuk(p));
  const pemb = p => p.dosen?.nama || p.pembimbing || '';
  const L = {
    KP: [['No', 'NIM', 'Nama', 'Program', 'Instansi', 'Pembimbing', 'Mulai', 'Selesai', 'Pembimbing lapangan', 'TS', 'Keadaan', 'Berkas']],
    Lomba: [['No', 'NIM', 'Nama', 'Kegiatan', 'Penyelenggara', 'Tingkat', 'Bidang', 'Capaian', 'Tanggal', 'Anggota lain', 'Pembimbing', 'TS', 'Status']],
    'Instansi KP': [['Instansi', 'Mahasiswa', 'KP selesai', 'KP dilaksanakan']],
    Yudisium: [['No', 'NIM', 'Nama', 'Judul TA', 'Berkas wajib', 'Belum ada', 'Status', 'Diperbarui']],
    Berkas: [['NIM', 'Nama', 'Jenis pengajuan', 'Jenis berkas', 'Nama berkas', 'Tautan']],
  };
  yud.forEach((p, i) => {
    const k = kelengkapanYudisium(daftarYud, p.pengajuan_berkas || []);
    L.Yudisium.push([i + 1, p.nim, p.nama, p.data?.judul || '', `${k.ada}/${k.wajib}`, k.kurang.join('; '), labelStatus(p),
      String(p.diperbarui || '').slice(0, 10)]);
  });
  kp.forEach((p, i) => {
    const s = p.data_selesai || {};
    L.KP.push([i + 1, p.nim, p.nama, labelProgram(p.data?.program), p.data?.instansi || '', pemb(p), s.tanggal_mulai || p.data?.rencana_mulai || '',
      s.tanggal_selesai || p.data?.rencana_selesai || '', [s.pembimbing_lapangan, s.jabatan_lapangan].filter(Boolean).join(', '),
      tsTeks(p), LABEL_KEADAAN[keadaanKP(p)], (p.pengajuan_berkas || []).length]);
  });
  lomba.forEach((p, i) => {
    const d = p.data || {};
    L.Lomba.push([i + 1, p.nim, p.nama, d.nama_kegiatan || '', d.penyelenggara || '', (TINGKAT.find(t => t[0] === d.tingkat) || [, ''])[1],
      (BIDANG.find(t => t[0] === d.bidang) || [, ''])[1], d.capaian || '', d.tanggal || '', teksAnggota(d.anggota).replace(/\n/g, '; '),
      pemb(p), tsTeks(p), labelStatus(p)]);
  });
  rekapPengajuan(xs).instansi.forEach(x => L['Instansi KP'].push([x.instansi, x.mahasiswa, x.selesai, x.berjalan]));
  [...kp, ...lomba, ...yud].forEach(p => (p.pengajuan_berkas || []).forEach(b => L.Berkas.push([p.nim, p.nama, JENIS[p.jenis]?.singkat || p.jenis,
    labelBerkas(b.jenis, daftarYud), b.nama || '', b.url ? { t: b.url, l: b.url } : ''])));
  return L;
}

// ---------- Kemajuan TA (182, pemilik 2026-11-26) ----------
// Langkah TA satu mahasiswa dari mhs_kemajuan_ta(token) = { pengajuan, jadwal, syarat }. Hasil [{kode, label, keadaan, ket, id}]
// dengan keadaan seperti htmlJalur: selesai | kini (langkah pertama yang belum selesai) | kembali (kini, pengajuannya
// dikembalikan) | nanti. id = pengajuan yang bisa dibuka dari langkah itu (atau null).
export const HASIL_TA = { lulus: 'Lulus', lulus_revisi: 'Lulus dengan revisi', mengulang: 'Mengulang' };
const LULUS_TA = h => h === 'lulus' || h === 'lulus_revisi';
export const tglIndo = s => s ? new Date(String(s).slice(0, 10) + 'T00:00:00Z')
  .toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';

export function kemajuanTA(k){
  if (!k) return [];
  const ta = (k.pengajuan || []).filter(x => x.jenis === 'ta' && x.status !== 'dibatalkan');
  // 185: pembimbing 1 atau judul diganti (ganti_pada) = seminar diulang; seminar dan pendaftaran sebelum tanggal itu diabaikan.
  const ganti = k.ganti_pada || '', baru = (x, t) => !ganti || x.tahap_ta === TAHAP_PEMBIMBING_TA || String(t || '').slice(0, 10) >= ganti;
  const terbaru = t => ta.filter(x => x.tahap_ta === t && baru(x, x.dibuat)).sort((a, b) => String(b.dibuat).localeCompare(String(a.dibuat)))[0] || null;
  const jadwal = t => (k.jadwal || []).filter(j => j.tahap === t && baru(j, j.tanggal)).slice(-1)[0] || null;   // urut tanggal: terakhir
  const syarat = t => (k.syarat || []).find(s => s?.tahap === t) || null;
  const label = x => labelStatus({ ...x, data: { tahap_ta: x.tahap_ta } });
  const L = [];

  const pen = terbaru(TAHAP_PEMBIMBING_TA);
  const adaSeminar = TAHAP_TA.some(([t]) => terbaru(t) || jadwal(t));
  L.push({ kode: 'pembimbing', label: 'Pembimbing ditetapkan', id: pen?.id ?? null, kembali: pen?.status === 'dikembalikan',
    selesai: pen?.status === 'disetujui' || (!pen && adaSeminar),
    ket: pen ? (pen.status !== 'disetujui' ? label(pen) : ganti ? `Diganti ${tglIndo(ganti)}; seminar proposal diulang` : tglIndo(pen.diperbarui))
      : adaSeminar ? 'tidak tercatat di situs' : 'Ajukan pembimbing TA' });

  const seminar = TAHAP_TA.map(([t, nama]) => {
    const j = jadwal(t), a = terbaru(t);
    const lulus = j?.status === 'selesai' && LULUS_TA(j.hasil);
    let ket;
    if (lulus) ket = `${HASIL_TA[j.hasil]} · ${tglIndo(j.tanggal)}`;
    else if (j?.status === 'selesai' && j.hasil === 'mengulang')
      ket = a && String(a.dibuat).slice(0, 10) > String(j.tanggal) ? label(a) : `Mengulang (${tglIndo(j.tanggal)}): daftar lagi`;
    else if (j?.status === 'terjadwal') ket = `Dijadwalkan ${tglIndo(j.tanggal)}`;
    else if (j?.status === 'ditunda') ket = 'Ditunda; tunggu jadwal baru';
    else if (j?.status === 'selesai') ket = 'Menunggu hasil';
    else if (a && a.status !== 'ditolak') ket = label(a);
    else ket = 'Belum mendaftar';
    // 229: boleh didaftarkan dari tautan ini bila belum ada pendaftaran yang berjalan (atau hasilnya mengulang tanpa daftar ulang).
    const mengulangBelum = j?.status === 'selesai' && j.hasil === 'mengulang' && !(a && String(a.dibuat).slice(0, 10) > String(j.tanggal));
    const bolehDaftar = !lulus && ((!j && (!a || a.status === 'ditolak')) || mengulangBelum);
    return { kode: t, label: nama, id: a?.id ?? j?.pengajuan_id ?? null, selesai: lulus, kembali: !j && a?.status === 'dikembalikan', ket,
      ada: !!j || (!!a && a.status !== 'ditolak'), dikirim: !!j || ['pembimbing', 'admin', 'disetujui'].includes(a?.status), bolehDaftar };
  });
  // Tahap tanpa catatan di situs (mis. seminar sebelum situs dipakai) padahal tahap sesudahnya sudah berjalan: dianggap selesai.
  for (let i = seminar.length - 2; i >= 0; i--)
    if ((seminar[i + 1].selesai || seminar[i + 1].ada) && !seminar[i].selesai && !seminar[i].ada)
      Object.assign(seminar[i], { selesai: true, ket: 'tidak tercatat di situs' });

  // 229 (pemilik 2026-12-01): tombol "Daftar …" pada tahap berikutnya sesudah penetapan pembimbing disetujui dan tahap sebelumnya lulus.
  seminar.forEach((s, i) => { s.daftar = pen?.status === 'disetujui' && s.bolehDaftar && (i === 0 || seminar[i - 1].selesai); delete s.bolehDaftar; });

  // Bimbingan: syarat jumlah untuk tahap seminar/sidang yang sedang dituju, diletakkan tepat sebelum tahap itu.
  const sasaran = seminar.find(s => !s.selesai), sy = sasaran && syarat(sasaran.kode);
  const bimb = { kode: 'bimbingan', label: sasaran ? `Bimbingan untuk ${sasaran.label.toLowerCase()}` : 'Bimbingan', id: null, kembali: false,
    selesai: !sasaran || !sy || !sy.minimal || !!sy.cukup || sasaran.dikirim,   // dikirim: syarat sudah diperiksa saat mendaftar
    ket: !sasaran ? 'Semua tahap selesai' : !sy ? '' : !sy.minimal ? 'Tanpa syarat jumlah'
      : `${sy.terhitung} dari ${sy.minimal} terkonfirmasi${sy.sejak ? ' sejak ' + tglIndo(sy.sejak) : ''}` };
  const ke = sasaran ? seminar.indexOf(sasaran) : seminar.length;
  L.push(...seminar.slice(0, ke), bimb, ...seminar.slice(ke));

  const js = jadwal('sidang_akhir'), lulusAkhir = js?.status === 'selesai' && LULUS_TA(js.hasil);
  L.push({ kode: 'revisi', label: 'Revisi sidang akhir', id: null, kembali: false,
    selesai: lulusAkhir && (js.hasil === 'lulus' || !!js.revisi_selesai),
    ket: !lulusAkhir ? '' : js.hasil === 'lulus' ? 'Tanpa revisi' : js.revisi_selesai ? `Selesai ${tglIndo(js.revisi_selesai)}`
      : `Batas ${js.batas_revisi ? tglIndo(js.batas_revisi) : '(belum ditetapkan)'}` });
  L.push({ kode: 'siup', label: 'Nilai di SIUP', id: null, kembali: false, selesai: !!js?.siup_diunggah,
    ket: js?.siup_diunggah ? tglIndo(js.siup_diunggah) : lulusAkhir ? 'Menunggu nilai diunggah ke SIUP' : '' });

  let kini = false;
  return L.map(({ selesai, kembali, ada, dikirim, ...x }) => {
    const keadaan = selesai ? 'selesai' : kini ? 'nanti' : (kini = true, kembali ? 'kembali' : 'kini');
    return { ...x, keadaan };
  });
}

// ---------- Cek kemiripan sebelum sidang akhir (185, pemilik 2026-11-26) ----------
export const BATAS_KEMIRIPAN = 25;   // bawaan; nilai berlaku dari ta_kemiripan_batas()
/** '12,5' -> 12.5; bukan angka 0-100 (maks. 2 desimal) -> null. Sama dengan mhs_rapikan (185). */
export function persenKemiripan(v){
  const s = String(v ?? '').trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n <= 100 ? n : null;
}
/** Sidang akhir yang sedang diperiksa dan belum dicatat pemeriksaan kemiripannya (pembimbing 1, koordinator TA, admin). */
export const perluCekKemiripan = p => p?.jenis === 'ta' && p?.data?.tahap_ta === 'sidang_akhir'
  && ['pembimbing', 'admin'].includes(p?.status) && !p?.data?.kemiripan_cek;
/** "12.5 % menurut mahasiswa · diperiksa 12.5 % oleh Nama, 26-11-2026 (batas 25 %)". */
export function teksKemiripan(d = {}, batas = BATAS_KEMIRIPAN){
  const c = d.kemiripan_cek, b = c?.batas ?? batas;
  const mhs = d.kemiripan_persen != null && d.kemiripan_persen !== '' ? `${d.kemiripan_persen} % menurut mahasiswa` : 'belum diisi mahasiswa';
  return `${mhs} · ${c ? `diperiksa ${c.persen} % oleh ${c.oleh || 'prodi'}${c.waktu ? ', ' + tglIndo(c.waktu) : ''}` : 'belum diperiksa'} (batas ${b} %)`;
}

// ---------- Peringatan dini TA (183, pemilik 2026-11-26) ----------
// Baris ta_peringatan_dini(): tahap = tahap yang sedang dituju; sinyal = bimbingan_berhenti | tahap_lama | revisi_lewat.
export const TAHAP_PERINGATAN = { seminar_proposal: 'Menuju seminar proposal', seminar_kemajuan: 'Menuju seminar kemajuan',
  sidang_akhir: 'Menuju sidang akhir', revisi: 'Revisi sidang akhir' };
export function teksPeringatanTA(r){
  return (r?.sinyal || []).map(s => ({
    bimbingan_berhenti: `${r.hari_bimbingan} hari tanpa catatan bimbingan (ambang ${r.ambang_bimbingan})`,
    tahap_lama: `${r.hari_tahap} hari sejak tahap terakhir (ambang ${r.ambang_tahap})`,
    revisi_lewat: `Revisi lewat batas ${tglIndo(r.batas_revisi)}`,
  }[s] || s));
}

// Pengajuan KP/TA aktif yang pembimbingnya bukan DTPS (pemilik 2026-11-29, sesudah patch 217): baca saja, untuk diputuskan
// dibiarkan atau diganti (KP: Tetapkan pembimbing; TA: Ganti pembimbing). rows = pengajuan_mahasiswa; dosen = [{id, nama, dtps}];
// jadwal = jadwal_ta [{nim, tahap, status, hasil}]. KP: belum selesai disahkan. TA: penetapan terbaru per NIM, belum lulus sidang akhir.
export function pembimbingBukanDTPS(rows, dosen, jadwal = []){
  const D = new Map((dosen || []).map(d => [d.id, d]));
  const bukan = id => !!id && D.has(id) && !D.get(id).dtps;
  const nimK = s => String(s || '').trim().toUpperCase();
  const lulus = new Set((jadwal || []).filter(j => j.tahap === 'sidang_akhir' && j.status === 'selesai' && ['lulus', 'lulus_revisi'].includes(j.hasil))
    .map(j => nimK(j.nim)));
  const mati = p => ['draf', 'ditolak', 'dibatalkan'].includes(p.status);
  const out = [];
  const tambah = (p, peran, id, keadaan) => out.push({ id: p.id, jenis: p.jenis, nim: p.nim, nama: p.nama, peran, dosen: D.get(id).nama, keadaan });
  for (const p of rows || []) {
    if (p.jenis !== 'kp' || mati(p) || (p.tahap === 'selesai' && p.status === 'disetujui') || !bukan(p.pembimbing_id)) continue;
    tambah(p, 'Pembimbing KP', p.pembimbing_id, p.tahap === 'selesai' ? 'Laporan selesai diperiksa' : p.status === 'disetujui' ? 'KP berjalan' : 'Pengajuan diperiksa');
  }
  const ta = new Map();
  for (const p of rows || []) {
    if (!penetapanTA(p) || mati(p)) continue;
    const l = ta.get(nimK(p.nim)); if (!l || String(p.diperbarui) > String(l.diperbarui)) ta.set(nimK(p.nim), p);
  }
  for (const [nim, p] of ta) {
    if (lulus.has(nim)) continue;
    const k = p.status === 'disetujui' ? 'Pembimbing ditetapkan' : 'Penetapan diperiksa';
    if (bukan(p.pembimbing_id)) tambah(p, 'Pembimbing 1 TA', p.pembimbing_id, k);
    if (bukan(p.data?.pembimbing_2)) tambah(p, 'Pembimbing 2 TA', p.data.pembimbing_2, k);
  }
  return out.sort((a, b) => a.dosen.localeCompare(b.dosen) || a.jenis.localeCompare(b.jenis) || String(a.nama).localeCompare(String(b.nama)));
}

// 219: dosen pembimbing KP sudah ditetapkan koordinator KP/admin (catatan riwayat kp_tetapkan_pembimbing, patch 107);
// mahasiswa tidak bisa menggantinya dari formulir (mhs_ubah menolak).
export const pbDitetapkanKP = p => p?.jenis === 'kp' && !!p?.pembimbing_id
  && (p.riwayat || []).some(r => String(r.catatan || '').startsWith('Dosen pembimbing ditetapkan:'));

// Pembeda jenis di daftar Pengajuan mahasiswa (pemilik 2026-11-30: "dibedakan jenisnya, mana TA dan KP"): label kartu berwarna
// per jenis (TA dengan tahapnya, KP dengan tahap lapor selesai) dan pengelompokan per jenis dengan urutan tetap.
export const URUT_JENIS = [['ta', 'Tugas Akhir'], ['kp', 'Kerja Praktik'], ['lomba', 'Lomba'], ['luaran', 'Publikasi dan luaran'],
  ['kabar', 'Kabar kegiatan'], ['surat', 'Surat'], ['yudisium', 'Yudisium'], ['cuti', 'Cuti akademik'], ['undur_diri', 'Pengunduran diri']];
const TAHAP_SINGKAT = { penetapan_pembimbing: 'Pembimbing', seminar_proposal: 'Proposal', seminar_kemajuan: 'Kemajuan', sidang_akhir: 'Sidang akhir' };
export function labelJenisKartu(p){
  const dasar = JENIS[p?.jenis]?.singkat || p?.jenis || '';
  if (p?.jenis === 'ta' && TAHAP_SINGKAT[p.data?.tahap_ta]) return `${dasar} · ${TAHAP_SINGKAT[p.data.tahap_ta]}`;
  if (p?.jenis === 'kp' && p.tahap === 'selesai') return `${dasar} · Lapor selesai`;
  return dasar;
}
/** [{jenis, nama, xs}] menurut URUT_JENIS (jenis lain di akhir); kelompok kosong tidak ikut; urutan di dalam kelompok dipertahankan. */
export function kelompokJenis(xs){
  const urut = [...URUT_JENIS.map(([k]) => k), ...new Set((xs || []).map(p => p.jenis).filter(j => !URUT_JENIS.some(([k]) => k === j)))];
  return urut.map(j => ({ jenis: j, nama: (URUT_JENIS.find(([k]) => k === j) || [, JENIS[j]?.label || j])[1], xs: (xs || []).filter(p => p.jenis === j) }))
    .filter(g => g.xs.length);
}
