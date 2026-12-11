/* =====================================================================
   data-lkps.js — data yang dipakai LKPS, indeks bukti, draf LED, dan halaman
   narasi LED. Dibaca di browser pemakai yang login, tidak masuk data.json.
   ===================================================================== */
// Data Data prodi yang dipakai LKPS dan draf LED (hanya di browser pemakai yang login;
// tabel yang belum boleh dibaca atau belum ada cukup kosong).
import { integrasiDisahkan, kunciIntegrasi } from './rps-integrasi.js?v=274ac3f9';
import { bacaAmpu } from './dosen-hitung.js?v=e9557bcc';
async function ambilModul(sb){
  const r = q => q.then(x => (x.error ? null : x.data), () => null);
  // Kecepatan (2026-12-03, tahap 2): satu kelompok (dulu dua kelompok berurutan).
  const [masukanRekap, nilaiRekap, kelas, ujian, validasi, sdm, lab, alat, perawatan, induksi, pinjam, pemangku, masukan,
         lowongan, rekrutmen, surat, suratJenis] = await Promise.all([
    r(sb.rpc('rekap_masukan_publik')), r(sb.rpc('rekap_nilai_layanan_publik')),
    r(sb.from('kelas_kuliah').select('id,tahun_akademik,semester,kurikulum,kode_mk')),
    r(sb.from('ujian_jadwal').select('kelas_id,jenis,ujian_pengawas(dosen_id)')),
    r(sb.from('soal_validasi').select('tahun_akademik,semester,asesmen,status,riwayat')),
    r(sb.from('sdm_rencana').select('jenis,tahun_target,status')),
    r(sb.from('laboratorium').select('id,nama')), r(sb.from('lab_alat').select('*')),
    r(sb.from('lab_perawatan').select('alat_id,tanggal,jenis')), r(sb.from('lab_induksi_k3').select('laboratorium_id,tanggal,peserta_nim,jumlah_lain')),
    r(sb.from('lab_pinjam').select('alat_id,tanggal_pinjam')),
    r(sb.from('pemangku').select('id,kategori,anggota_forum,aktif')),
    r(sb.from('pemangku_masukan').select('tanggal,pemangku_id,sumber_kategori,topik,isi,status,tindak_lanjut')),
    // Karier dan asisten (202), surat dan SK (201): pemilik 2026-11-28 ("kerjakan nomor 5"); tanpa patch = null.
    r(sb.from('lowongan').select('jenis,sumber,status,tayang_pada')),
    r(sb.from('asisten_rekrutmen').select('jenis,tahun_akademik,semester,kuota,status,sk_surat_id,laboratorium_id,lamaran:asisten_lamaran(status)')),
    r(sb.from('surat').select('jenis,status,tanggal,kode_verifikasi')), r(sb.from('surat_jenis').select('kode,nama'))]);
  return { masukanRekap, nilaiRekap, sdm: sdm || [], lowongan, rekrutmen, surat: surat ? { surat, jenis: suratJenis || [] } : null,
    ujian: kelas && ujian && validasi ? { kelas, validasi, ujian: ujian.map(u => ({ ...u, pengawas: (u.ujian_pengawas || []).map(p => p.dosen_id) })) } : null,
    lab: lab && alat ? { lab, alat, perawatan: perawatan || [], induksi: induksi || [], pinjam: pinjam || [] } : null,
    pemangku: masukan ? { pemangku: pemangku || [], masukan } : null };
}

export async function ambilDaftarLKPS(sb){
  // Tahap 2: lembar daftar (lkps.js petaDaftar). Tabel yang belum ada
  // (patch belum dijalankan) cukup kosong.
  const ambil = async q => { const { data, error } = await q; if (error) console.warn(error.message); return data || []; };
  // Semua kolom: kolom patch yang belum dijalankan (22, 36) cukup tidak ada.
  const ambilDosen = () => ambil(sb.from('dosen').select('*'));
  // Mata kuliah untuk 3.a.1/3.a.4/3.a.5 dan 4.a kolom 15 (instal-lengkap.sql);
  // tanpa patch: kolom lama (kode, nama, sks, semester, inti).
  const MK_DASAR = 'id,kode,nama,sks,semester,inti,aktif,urutan';
  const ambilMK = async () => {
    const { data, error } = await sb.from('ref_mata_kuliah').select(MK_DASAR +
      ',sks_kuliah,sks_seminar,sks_praktikum,rps_ada,rps_url,unit_penyelenggara,basic_science,capstone,' +
      'capstone_cakupan,capstone_pendukung,pengampu,kurikulum');
    return error ? ambil(sb.from('ref_mata_kuliah').select(MK_DASAR)) : (data || []);
  };
  // Kerja sama induk (instal-lengkap.sql): kolom baru + karya.kerjasama_id;
  // tanpa patch: kolom lama.
  const KARYA_DASAR = 'id,kategori,judul,tahun,bulan,sub_jenis,jenis,tingkat,indeksasi,nama_terbitan,doi,url,bukti_url,' +
    'mata_kuliah,induk_id,status,' +
    'karya_penulis(peran,korespondensi,dosen(nama)),karya_mitra(institusi,tingkat),karya_mahasiswa(nama,sipil)';
  // 247: hanya mahasiswa prodi ini (NIM ada di data mahasiswa) yang dihitung di tabel LKPS.
  const saringMhs = xs => (xs || []).map(k => ({ ...k, karya_mahasiswa: (k.karya_mahasiswa || []).filter(m => m.sipil !== false) }));
  // Kolom isian tambahan (instal-lengkap.sql): 4.f.3, 4.i, 3.a.3, 6.h.1, 6.i.
  const KARYA_25 = ',tkt,nomor_tkt,jumlah_sitasi,tema_id,keterlibatan_mhs,bukti_integrasi,sesuai_rps';
  // Isian 2.a dari dosen (instal-lengkap.sql).
  const KARYA_32 = ',manfaat_ks,mulai_ks,selesai_ks,jenis_bukti_ks';
  const ambilKarya = async () => {
    const q = kol => sb.from('karya').select(kol).eq('status', 'terverifikasi').limit(5000);
    // Sitasi per tahun (instal-lengkap.sql); tanpa patch: tanpa tabel itu.
    const SITASI = ',karya_sitasi(tahun,jumlah,sumber)';
    // ID OpenAlex (instal-lengkap.sql): tautan karya yang mengutip di 4.i.
    for (const kol of [KARYA_DASAR + ',kerjasama_id' + KARYA_25 + KARYA_32 + SITASI + ',openalex_id',
                       KARYA_DASAR + ',kerjasama_id' + KARYA_25 + KARYA_32 + SITASI,
                       KARYA_DASAR + ',kerjasama_id' + KARYA_25 + KARYA_32,
                       KARYA_DASAR + ',kerjasama_id' + KARYA_25, KARYA_DASAR + ',kerjasama_id']) {
      const { data, error } = await q(kol);
      if (!error) return saringMhs(data);
    }
    return saringMhs(await ambil(q(KARYA_DASAR)));
  };
  const KS_DASAR = 'mitra,jenis,tingkat,kegiatan,tahun_mulai,tahun_selesai';
  const ambilKS = async () => {
    const { data, error } = await sb.from('lkps_kerjasama')
      .select('id,' + KS_DASAR + ',tautan_bukti,manfaat,tanggal_mulai,tanggal_selesai,jenis_bukti');
    return error ? ambil(sb.from('lkps_kerjasama').select(KS_DASAR)) : (data || []);
  };
  // Kecepatan (2026-12-03, tahap 2): RPS terintegrasi, mengampu, CPL/sarana, dan modul dimulai bersamaan dengan kelompok besar
  // (dulu empat gelombang sesudahnya). Isi dan pengolahan hasil sama.
  // Integrasi penelitian/PkM di RPS yang disahkan (pemilik 2026-11-19): kolom "Sudah tercantum di RPS" LKPS 3.a.3 otomatis.
  // Hanya bagian sah.rps.integrasi yang dibaca (bukan seluruh RPS). Tanpa patch RPS = kosong.
  const pRps = ambil(sb.from('mk_rps').select('kurikulum,kode_mk,integ:sah->rps->integrasi,ref_mata_kuliah(nama)').not('sah', 'is', null));
  // Mengampu MK per TS (154, pemilik 2026-11-22): siapa yang masuk 4.a/4.c pada TS laporan.
  const pAmpu = bacaAmpu(sb);
  // CPL dan peta MK-CPL per kurikulum (instal-lengkap.sql) untuk LKPS LAMDEPILAR E.4.1-E.4.2 (2026-11-24).
  // Sarana menurut standar (165-patch) untuk LKPS LAMDEPILAR L.1, pembimbing utama TA (167-patch) untuk P.1.2;
  // keuangan A.5 (169-patch), mahasiswa per angkatan E.1 (171-patch); tabel belum ada = kosong.
  const pLain = Promise.all([
    ambil(sb.from('ref_cpl').select('kurikulum,kode,rumusan,indikator,urutan')),
    ambil(sb.from('ref_mk_cpl').select('kurikulum,kode_mk,cpl,bobot')),
    ambil(sb.from('lkps_sarana_standar').select('*')),
    ambil(sb.from('lkps_bimbingan_utama').select('*')),
    ambil(sb.from('lkps_keuangan').select('*')),
    ambil(sb.from('lkps_mahasiswa_angkatan').select('*')),
  ]);
  // Bukti modul operasional 193-200 untuk draf LED (led-modul.js, pemilik 2026-11-27). Bagian yang gagal dibaca = null.
  const pModul = ambilModul(sb);
  const [dosen, karya, kerjasama, bkd, prestasi, luaranMhs, mk, tema, mhs, tracer,
         vmts, prodiUpps, dana, tendik, buktiVmts, prasarana, dokK3l, fasK3l, dokumen, ppepp, buktiBaris, buktiKarya, target, tim,
         standar, capaianStandar, revisiStandar, temuan, rekapEval] = await Promise.all([
    ambilDosen(),
    ambilKarya(),
    ambilKS(),
    // Isian dosen dihitung setelah diverifikasi (instal-lengkap.sql).
    ambil(sb.from('lkps_bkd').select('*'))
      .then(xs => xs.filter(b => !b.verifikasi || b.verifikasi === 'terverifikasi')),
    // Isian dosen dihitung setelah diverifikasi (instal-lengkap.sql).
    ambil(sb.from('lkps_prestasi_mahasiswa').select('*'))
      .then(xs => xs.filter(p => !p.status || p.status === 'terverifikasi')),
    // select('*'): kolom patch 26 (status/nomor/TKT) ikut bila sudah ada; hanya di browser admin.
    ambil(sb.from('lkps_luaran_mahasiswa').select('*')),
    ambilMK(),
    ambil(sb.from('ref_tema_peta_jalan').select('id,nama,jenis')),
    // 6.a/6.b/6.f.1/6.f.2: kolom patch 26 dari Data prodi (Mahasiswa per TS, Tracer study).
    ambil(sb.from('lkps_mahasiswa_ta').select('*')),
    ambil(sb.from('lkps_tracer_lulusan').select('*')),
    // PS / Tabel 1 / 2.b / 4.b (instal-lengkap.sql); bukti VMTS = Link Dokumen Tabel 1.
    ambil(sb.from('lkps_vmts').select('*')),
    ambil(sb.from('lkps_prodi_upps').select('*')),
    ambil(sb.from('lkps_penggunaan_dana').select('*')),
    ambil(sb.from('lkps_tendik').select('*')),
    // Bukti VMTS: tautan luar atau dokumen pustaka (instal-lengkap.sql).
    (async () => { const q = kol => sb.from('lkps_bukti').select(kol).eq('tabel', 'lkps_vmts').order('id');
      const { data, error } = await q('baris_id,url,dokumen(url)');
      return error ? ambil(q('baris_id,url')) : (data || []); })(),
    // 5.a / 5.b / 5.c (instal-lengkap.sql).
    ambil(sb.from('lkps_prasarana').select('*')),
    ambil(sb.from('lkps_dokumen_k3l').select('*')),
    ambil(sb.from('lkps_fasilitas_k3l').select('*')),
    // 7.a dari pustaka dokumen, 7.b tahap PPEPP (instal-lengkap.sql).
    ambil(sb.from('dokumen').select('*')),
    ambil(sb.from('lkps_spmi_ppepp').select('*')),
    // Bukti baris Data prodi untuk tabel bukti LED (instal-lengkap.sql).
    (async () => { const q = kol => sb.from('lkps_bukti').select(kol).order('id');
      const { data, error } = await q('tabel,baris_id,judul,url,dokumen(jenis,tahun,judul,nomor,url)');
      return error ? ambil(q('tabel,baris_id,judul,url')) : (data || []); })(),
    ambil(sb.from('karya_bukti').select('karya_id,jenis,judul,url')),
    // Target IKU/IKT (instal-lengkap.sql).
    ambil(sb.from('lkps_target_kinerja').select('*')),
    // Susunan tim penyusun LED (instal-lengkap.sql).
    ambil(sb.from('led_tim').select('*')),
    // Standar SPMI, capaian per TS, revisi (67-patch), temuan AMI (51-patch), dan rekap evaluasi pembelajaran
    // tanpa angka per dosen (68-patch): butir 16 dan 55 draf LED (pemilik 2026-11-12).
    ambil(sb.from('spmi_standar').select('id,kode,lembar,pernyataan,dipantau,aktif')),
    ambil(sb.from('spmi_capaian').select('standar_id,tahun_ts,status,rencana').limit(20000)),
    ambil(sb.from('spmi_standar_revisi').select('standar_id,tanggal,perubahan,dasar')),
    ambil(sb.from('ami_temuan').select('tahun_ts,kategori,status')),
    ambil(sb.rpc('rekap_evaluasi')),
  ]);
  const [rpsInt, ampu, [cpl, mkCpl, saranaStd, bimbinganUtama, keuangan, angkatan], modul] = await Promise.all([pRps, pAmpu, pLain, pModul]);
  const integrasiRps = integrasiDisahkan(rpsInt, mk).map(x => kunciIntegrasi(x.induk, x.nama_mk));
  return { modul, dosen, karya, kerjasama, bkd, prestasi, luaranMhs, mk, tema, mhs, tracer,
           vmts, prodiUpps, dana, tendik, buktiVmts, prasarana, dokK3l, fasK3l, dokumen, ppepp, buktiBaris, buktiKarya, target, tim,
           standar, capaianStandar, revisiStandar, temuan, rekapEval, integrasiRps, ampu, cpl, mkCpl, saranaStd, bimbinganUtama, keuangan, angkatan };
}
