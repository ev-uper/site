// "Tugas saya" di Ruang kerja (pemilik 2026-11-12): hal yang menunggu tindakan dosen yang
// sedang masuk, dari data yang sudah boleh ia baca (RLS). Aturan tenggat sama dengan halaman
// Pengingat: rapat.js, hibah.js, temuan-ami.js, pengingat-dosen.js.
import { kurangProfil } from './pengingat-dosen.js?v=1ab8c2ca';
import { tindakTerbuka, tglID } from './rapat.js?v=553c35ce';
import { tenggatBerikut, teksHari, HARI_LEWAT } from './hibah.js?v=dc98cec3';
import { hariKeTenggat, labelStatus, HARI_DEKAT } from './temuan-ami.js?v=a55c9497';
import { tugasEvaluasi } from './evaluasi-pembelajaran.js?v=31901a2f';
import { bolehPengajuan } from './koordinator.js?v=297d7de1';
import { tenggatReview, hariKe, teksHari as teksHariRv, tugasTenggatRps, tugasTetapDekan, tanggalPanjang as tglRv } from './pengingat-rps.js?v=a4496c0f';
import { tugasInsentif } from './insentif.js?v=4e777925';
import { tugasMK } from './tugas-mk.js?v=67c2df3d';
import { tugasPerwalian } from './perwalian.js?v=a1576856';
import { halamanAktif } from './fitur.js?v=bd768121';
import { tugasSeminarKP } from './seminar-kp.js?v=37a24128';
import { tugasDispensasi } from './dispensasi-kp.js?v=cabb28be';
import { tugasKarier } from './karier.js?v=06b6183d';
import { tugasSurat } from './surat.js?v=93f3901e';
import { tugasPemangku } from './pemangku.js?v=5c2b222e';
import { tugasLab } from './lab.js?v=5c609717';
import { tugasSdm } from './sdm.js?v=f26b70d9';
import { tugasLaporan } from './laporan-semester.js?v=130585ae';
import { tugasJurnal } from './pantauan-semester.js?v=3e2ee689';
import { KELOMPOK_SURVEI } from './survei-kepuasan.js?v=15504a96';
import { tugasUjian } from './ujian.js?v=88f60e83';
import { tugasTtd } from './tanda-tangan.js?v=b17de87d';
import { tugasUbahTa } from './ta-ubah.js?v=3c515acf';
import { masaBerlaku, tanggalPanjang as tglSrt } from './profil-dosen.js?v=6f0ff5d0';

// Sertifikat dengan masa berlaku (pemilik 2026-11-24): diingatkan sejak 90 hari sebelum habis, dan terus setelah lewat.
export const HARI_SERTIFIKAT = 90;

const SELESAI_AMI = new Set(['selesai', 'ditutup']);
const tingkat = h => h == null ? 'biasa' : h < 0 ? 'lewat' : h <= HARI_DEKAT ? 'dekat' : 'biasa';
const URUT = { lewat: 0, dekat: 1, biasa: 2 };
const tgl10 = s => String(s || '').slice(0, 10);
// 218: KP di tahap koordinator tanpa dosen pembimbing di sistem (mahasiswa menulis pembimbing lain, 217).
const kpTanpaDosen = p => p.jenis === 'kp' && p.status === 'admin' && !p.pembimbing_id;

/**
 * Daftar tugas satu pengguna. d = {
 *   saya: baris dosen (pengguna().saya),
 *   karya: karya yang terbaca (draf milik sendiri ikut), dengan karya_penulis [{dosen_id}],
 *   berBukti: Set id karya yang punya karya_bukti,
 *   bkd: baris lkps_bkd milik sendiri, tindak: rapat_tindak dengan rapat {judul, tanggal},
 *   hibah: hibah_ajuan dengan hibah_tim [{dosen_id, peran}], temuan: ami_temuan,
 *   kelasCpl: cpl_kelas milik sendiri, berkasCpl: cpl_berkas [{kelas_id}],
 *   target: baris target-kinerja.js barisDosen tahun berjalan, tahunTarget,
 *   pengajuanMhs: pengajuan_mahasiswa yang terbaca [{nama, jenis, status, pembimbing_id, diperbarui, pengajuan_berkas?}],
 *   revisiTa: jadwal_ta lulus_revisi belum selesai [{nama_mahasiswa, judul, pembimbing, hasil, batas_revisi, revisi_selesai}],
 *   nilaiTa: ta_nilai_tugas() [{jadwal_id, tahap, nama_mahasiswa, tanggal, tugas: 'nilai'|'tetapkan'|'siup'|'arsip'}] (173, 177, 178),
 *   bimbinganTa: ta_bimbingan_menunggu() [{nim, nama, n, tertua}] catatan bimbingan menunggu konfirmasi saya (175),
 *   bimbinganKp: kp_bimbingan_menunggu() [{pengajuan_id, nim, nama, n, tertua}] sama untuk bimbingan KP (226),
 *   seminarKp: baris kp_seminar (227) atau null bila patch belum ada; langkah seminar yang menunggu pembimbing,
 *   dispMenunggu, dispTembusan: dispensasi KP menunggu (terbaca RLS) dan kp_dispensasi_tembusan() (228), null tanpa patch,
 *   peringatanTa: ta_peringatan_dini() [{nim, nama, sinyal, ...}] mahasiswa bimbingan saya (koordinator TA: semua) yang perlu disapa (183),
 *   dataMK: data koordinator MK/pengampu untuk tugas-mk.js (null bila bukan keduanya),
 *   reviewSaya: baris mk_rps_review milik sendiri [{kurikulum, kode_mk, ditunjuk_pada, kirim_pada}] (118),
 *   rekapReview: rps_review_rekap [{kurikulum, kode_mk, terkirim, ditanggapi}], bolehRps: rps_boleh_saya [{kurikulum, kode_mk}] (119),
 *   mkNama: Map 'kur|kode' -> nama MK, sertifikat: dosen.sertifikat milik sendiri [{bidang, lembaga, berlaku_sampai}],
 *   hariReview: tenggat review (hari sejak ditunjuk), tenggatRps: {Ganjil, Genap} ISO, mkRef: ref_mata_kuliah, rpsStatus: Map 'kur|kode' -> {status, smt} (120) }
 * Hasil [{ jenis, judul, rinci, href, hari, tingkat }], lewat tenggat dulu.
 * Asesor tidak punya tugas.
 */
export function tugasSaya(d, kini = new Date()){
  const s = d.saya;
  if (!s || s.peran === 'asesor') return [];
  const out = [];
  // Modul yang dimatikan (fitur.js, templat akreditasi): tugasnya tidak ditampilkan.
  const tambah = (jenis, judul, rinci, href, hari = null) => { if (!href || halamanAktif(href)) out.push({ jenis, judul, rinci, href, hari, tingkat: tingkat(hari) }); };

  // Profil (staf non-DTPS tidak diingatkan, sama dengan pengingat-dosen.js).
  if (s.dtps !== false) {
    const k = kurangProfil(s);
    if (k.length) tambah('profil', 'Lengkapi profil', k.join(', '), 'profil.html');
  }
  const habis = (d.sertifikat || []).map(x => ({ x, b: masaBerlaku(x, kini) })).filter(({ b }) => b && b.hari <= HARI_SERTIFIKAT)
    .sort((a, b) => a.b.hari - b.b.hari);
  if (habis.length) {
    const nLewat = habis.filter(h => h.b.lewat).length;
    tambah('profil', nLewat ? `Sertifikat: ${nLewat} sudah kedaluwarsa${habis.length > nLewat ? `, ${habis.length - nLewat} segera habis` : ''}`
      : `Sertifikat: ${habis.length} segera habis masa berlakunya`,
      habis.map(({ x, b }) => `${[x.bidang || 'Sertifikat', x.lembaga].filter(Boolean).join(', ')}: ${b.lewat ? 'kedaluwarsa sejak' : 'berlaku sampai'} ${tglSrt(b.sampai)}`
        + (b.lewat ? '' : ` (${b.hari} hari lagi)`)).join('; ') + '. Perbarui sertifikat dan masa berlakunya di Profil saya.',
      'profil.html', habis[0].b.hari);
  }

  // Karya.
  const milik = (d.karya || []).filter(k => (k.karya_penulis || []).some(p => p.dosen_id === s.id) || k.dilaporkan_oleh === s.id);
  const draf = milik.filter(k => k.status === 'draf');
  if (draf.length) tambah('karya', `${draf.length} draf karya belum diajukan`,
    draf.slice(0, 3).map(k => k.judul).join('; ') + (draf.length > 3 ? '; …' : ''), 'karya.html#saya');
  for (const k of milik.filter(k => k.status === 'ditolak'))
    tambah('karya', 'Karya dikembalikan untuk diperbaiki', k.judul + (k.catatan ? ` (catatan admin: ${k.catatan})` : ''), 'karya.html#saya');
  const tanpa = milik.filter(k => k.status === 'terverifikasi' && !k.bukti_url && !(d.berBukti || new Set()).has(k.id));
  if (tanpa.length) tambah('karya', `${tanpa.length} karya terverifikasi belum ada buktinya`,
    tanpa.slice(0, 3).map(k => k.judul).join('; ') + (tanpa.length > 3 ? '; …' : ''), 'karya.html#saya');

  // BKD yang dikembalikan admin (instal-lengkap.sql).
  for (const b of (d.bkd || []).filter(b => b.verifikasi === 'ditolak'))
    tambah('bkd', `BKD ${b.tahun_akademik} ${b.semester} dikembalikan`, b.catatan ? `Catatan admin: ${b.catatan}` : 'Perbaiki lalu ajukan lagi.', 'karya.html#bkd');

  // Tindak lanjut rapat ber-PJ saya.
  for (const t of tindakTerbuka((d.tindak || []).filter(t => t.pj_dosen_id === s.id), kini))
    tambah('rapat', t.keputusan, `Rapat "${t.rapat?.judul || ''}" ${tglID(tgl10(t.rapat?.tanggal))}`
      + (t.tenggat ? `; tenggat ${tglID(tgl10(t.tenggat))}, ${teksHari(t.hari)}` : '; tanpa tenggat'), `rapat.html?id=${t.rapat_id}`, t.hari);

  // Hibah: tim saya, tenggat berikut (laporan lewat > 365 hari tidak diingatkan lagi).
  for (const a of (d.hibah || []).filter(a => (a.hibah_tim || []).some(x => x.dosen_id === s.id))) {
    const t = tenggatBerikut(a, kini);
    if (!t || t.hari < -HARI_LEWAT) continue;
    tambah('hibah', `${t.label}: ${a.judul}`, `Tenggat ${tglID(t.tanggal)}, ${teksHari(t.hari)}`, 'hibah.html', t.hari);
  }

  // Temuan AMI ber-PJ email saya. Status diubah admin, jadi tugasnya melapor ke admin.
  const em = String(s.email || '').toLowerCase();
  for (const r of (d.temuan || []).filter(r => em && String(r.pj_email || '').toLowerCase() === em && !SELESAI_AMI.has(r.status))) {
    const h = hariKeTenggat(r.tenggat, kini);
    tambah('ami', `Temuan AMI ${[r.siklus, r.kode].filter(Boolean).join(' ')}`.trim(),
      `${r.uraian} (${labelStatus(r.status).toLowerCase()}${r.tenggat ? `; tenggat ${tglID(tgl10(r.tenggat))}, ${teksHari(h)}` : ''}). Laporkan perkembangannya ke admin prodi.`,
      '', h);
  }

  // Kelas CPL yang belum ada berkas nilainya.
  const sudah = new Set((d.berkasCpl || []).map(b => b.kelas_id));
  const belum = (d.kelasCpl || []).filter(k => !sudah.has(k.id))
    .sort((a, b) => `${b.tahun_akademik}${b.semester}`.localeCompare(`${a.tahun_akademik}${a.semester}`));
  for (const k of belum)
    tambah('cpl', `Unggah berkas nilai CPL ${k.kode_mk} kelas ${k.kelas}`, `${k.nama_mk || k.kode_mk}, ${k.tahun_akademik} ${k.semester}`, 'nilai-cpl.html');

  // Evaluasi pembelajaran (instal-lengkap.sql): refleksi semester terbaru dan tindak lanjut ber-PJ saya.
  for (const x of tugasEvaluasi({ saya: s, evaluasi: d.evaluasi, tindakEval: d.tindakEval, perluTL: d.perluTL, tanpaBaris: d.tanpaBaris }, kini))
    tambah(x.jenis, x.judul, x.rinci, x.href, x.hari);

  // Koordinator MK dan pengampu (pemilik 2026-11-17; tugas-mk.js): CPMK/RPS dan portofolio semester terbaru.
  if (d.dataMK) for (const x of tugasMK({ saya: s, ...d.dataMK })) tambah(x.jenis, x.judul, x.rinci, x.href);
  // Jurnal tertinggal dari jadwal kuliah (pemilik 2026-11-29; pantauan-semester.js): pengajar per kelas, admin/Kaprodi/GKM ringkas.
  if (d.dataJurnal) for (const x of tugasJurnal({ ...d.dataJurnal, saya: s })) tambah(x.jenis, x.judul, x.rinci, x.href);
  // Cakupan survei kepuasan (pemilik 2026-11-29): kelompok responden tanpa survei pada TS berjalan (admin/GKM).
  if (d.cakupanSurvei) { const x = tugasCakupanSurvei(d.cakupanSurvei.survei, d.cakupanSurvei.hariIni); if (x) tambah('survei', x.judul, x.rinci, x.href, x.hari); }
  // Laporan akhir semester (214, pemilik 2026-11-29): simpan (admin/Kaprodi) dan sahkan (Kaprodi) setelah masa kuliah berakhir.
  if (d.dataLaporan) for (const x of tugasLaporan(d.dataLaporan)) tambah(x.jenis, x.judul, x.rinci, x.href);
  // Insentif publikasi (163, pemilik 2026-11-24): klaim dikembalikan / berkas kurang (pengklaim); menunggu pemeriksaan (admin/Kaprodi).
  if (d.insentif) for (const x of tugasInsentif({ saya: s, ...d.insentif })) tambah(x.jenis, x.judul, x.rinci, x.href);

  // Review sejawat RPS (118/119, pemilik 2026-11-19): reviewer yang ditunjuk dan belum mengirim; penyusun RPS yang reviewnya
  // belum ditanggapi (admin tidak menanggapi atas nama penyusun). Tanpa tenggat resmi: tidak ditandai lewat.
  for (const x of tugasReview(d, kini)) tambah(x.jenis, x.judul, x.rinci, x.href, x.hari);
  // Tenggat RPS per semester (120): RPS yang boleh saya susun belum diajukan ke Kaprodi.
  for (const x of tugasTenggatRps({ mk: d.mkRef || [], rps: d.rpsStatus || new Map(), bolehRps: d.bolehRps || [], tenggat: d.tenggatRps || {}, kini }))
    tambah(x.jenis, x.judul, x.rinci, x.href, x.hari);
  // Dekan aktif (Penugasan koordinator): RPS disahkan Kaprodi yang menunggu penetapan.
  if ((s.koordinator || []).includes('dekan')) for (const x of tugasTetapDekan({ rps: d.rpsStatus || new Map(), mkNama: d.mkNama || new Map() }))
    tambah(x.jenis, x.judul, x.rinci, x.href);

  // Target kinerja tahun berjalan (instal-lengkap.sql): satu butir ringkas bila ada yang belum tercapai.
  const kurang = (d.target || []).filter(b => b.status !== 'tercapai');
  if (kurang.length) tambah('target', `Target kinerja ${d.tahunTarget || kini.getFullYear()}: ${kurang.length} indikator belum tercapai`,
    kurang.map(b => `${b.label} ${b.sah} dari ${String(+b.target).replace('.', ',')}${b.menunggu ? ` (+${b.menunggu} menunggu verifikasi)` : ''}`).join('; '),
    'target.html');

  // 257: yudisium (berkasnya ikut dimuat) diperiksa per berkas, tidak masuk tugas "Periksa pengajuan".
  const yudPerBerkas = p => p.jenis === 'yudisium' && Array.isArray(p.pengajuan_berkas);
  // Pengajuan mahasiswa semua jenis (instal-lengkap.sql): tahap pembimbing untuk pembimbingnya, tahap admin untuk admin.
  // Umur dihitung sejak pengajuan terakhir berubah; lebih dari 7 hari = lewat (tidak ada tenggat resmi).
  // 144: kabar kegiatan tanpa dosen pendamping menunggu pembina kemahasiswaan/admin sejak tahap pertama.
  const mhs = (d.pengajuanMhs || []).filter(p => (p.status === 'pembimbing' && p.pembimbing_id === s.id)
    || (p.status === 'pembimbing' && p.jenis === 'kabar' && !p.pembimbing_id && bolehPengajuan(s, p.jenis))
    || (p.status === 'admin' && bolehPengajuan(s, p.jenis)))   // koordinator bidangnya (97)
    .filter(p => !kpTanpaDosen(p) && !yudPerBerkas(p));
  // 257: yudisium diperiksa per berkas (yudisium.html); tugas hanya bila ada berkas yang belum diperiksa.
  const yudTunggu = (d.pengajuanMhs || []).filter(p => yudPerBerkas(p) && p.status === 'admin' && bolehPengajuan(s, 'yudisium'))
    .map(p => ({ nama: p.nama, bs: p.pengajuan_berkas.filter(b => b.url && !b.periksa) })).filter(x => x.bs.length);
  if (yudTunggu.length) {
    const n = yudTunggu.reduce((a, x) => a + x.bs.length, 0), tertua = Math.min(...yudTunggu.flatMap(x => x.bs.map(b => +new Date(b.dibuat))));
    tambah('yudisium_periksa', `Periksa ${n} berkas yudisium`, yudTunggu.slice(0, 3).map(x => `${x.nama} (${x.bs.length})`).join(', ')
      + (yudTunggu.length > 3 ? ', …' : ''), 'yudisium.html#menunggu', 7 - Math.floor((+kini - tertua) / 864e5));
  }
  // 259: form yudisium yang menunggu saya (dosen wali/Kaprodi: penghapusan MK; pembimbing: draft publikasi), atau yang sudah
  // disetujui lengkap tetapi PDF-nya belum tersimpan.
  const fy = (d.formYudisium || []).filter(x => x.peran || x.perlu_pdf);
  if (fy.length) {
    const tertua = Math.min(...fy.map(x => +new Date(x.diajukan || kini)));
    tambah('yudisium_form', `Setujui ${fy.length} form yudisium`, fy.slice(0, 3).map(x => `${x.nama} (${x.form === 'fpi' ? 'draft publikasi' : 'penghapusan MK'})`).join(', ')
      + (fy.length > 3 ? ', …' : ''), 'persetujuan-yudisium.html', 7 - Math.floor((+kini - tertua) / 864e5));
  }
  // 218: KP dengan pembimbing di luar daftar (217) belum bisa disahkan sebelum koordinator KP menetapkan dosennya.
  const kpLain = (d.pengajuanMhs || []).filter(p => kpTanpaDosen(p) && bolehPengajuan(s, 'kp'));
  if (kpLain.length) tambah('kp_tetapkan_pembimbing', `Tetapkan dosen pembimbing ${kpLain.length} KP`,
    'Mahasiswa menulis pembimbing di luar daftar DTPS: ' + kpLain.slice(0, 3).map(p => p.nama).join(', ') + (kpLain.length > 3 ? ', …' : ''),
    'pengajuan-mahasiswa.html', 7 - Math.floor((+kini - Math.min(...kpLain.map(p => +new Date(p.diperbarui)))) / 864e5));
  if (mhs.length) {
    const tertua = Math.min(...mhs.map(p => +new Date(p.diperbarui)));
    // Label per jenis (pemilik 2026-11-26: TA sempat tertulis "lomba"); jenis baru tanpa label tampil apa adanya.
    const JENIS_TUGAS = { kp: 'KP', lomba: 'lomba', surat: 'surat', ta: 'TA', luaran: 'publikasi/luaran',
                          yudisium: 'yudisium', kabar: 'kabar kegiatan' };
    tambah('pengajuan_mhs', `Periksa ${mhs.length} pengajuan mahasiswa`,
      mhs.slice(0, 3).map(p => `${p.nama} (${JENIS_TUGAS[p.jenis] || p.jenis})`).join(', ') + (mhs.length > 3 ? ', …' : ''),
      'pengajuan-mahasiswa.html', 7 - Math.floor((+kini - tertua) / 864e5));
  }

  // Revisi setelah seminar/sidang TA (instal-lengkap.sql): untuk pembimbing mahasiswa itu; tenggat = batas revisi.
  for (const r of d.revisiTa || []) {
    if (!s.nidn || !(r.pembimbing || []).includes(s.nidn) || r.revisi_selesai || r.hasil !== 'lulus_revisi') continue;
    const hari = r.batas_revisi ? Math.round((Date.parse(r.batas_revisi + 'T00:00:00Z') - Date.parse(kini.toISOString().slice(0, 10) + 'T00:00:00Z')) / 864e5) : null;
    tambah('revisi_ta', `Revisi TA ${r.nama_mahasiswa}`, `${r.judul}${r.batas_revisi ? `; batas ${r.batas_revisi}` : '; batas belum diisi'}`, 'rekap-ta.html#revisi', hari);
  }

  // Penilaian seminar/sidang TA (173): penilai yang belum menilai (sejak hari seminar), koordinator TA/admin yang belum
  // menetapkan berita acara. Tenggat = hari seminar, jadi tugas tampil 'lewat' sejak sehari sesudahnya.
  const TAHAP_TA = { seminar_proposal: 'seminar proposal', seminar_kemajuan: 'seminar kemajuan', sidang_akhir: 'sidang akhir' };
  for (const r of d.nilaiTa || []) {
    const hari = Math.round((Date.parse(tgl10(r.tanggal) + 'T00:00:00Z') - Date.parse(kini.toISOString().slice(0, 10) + 'T00:00:00Z')) / 864e5);
    const tahap = TAHAP_TA[r.tahap] || 'seminar TA';
    if (r.tugas === 'nilai') tambah('nilai_ta', `Isi nilai ${tahap} ${r.nama_mahasiswa}`, `Seminar ${tglID(tgl10(r.tanggal))}`, `penilaian-ta.html#j=${r.jadwal_id}`, hari);
    else if (r.tugas === 'tetapkan') tambah('nilai_ta', `Tetapkan berita acara ${tahap} ${r.nama_mahasiswa}`, `Seminar ${tglID(tgl10(r.tanggal))}; sudah ada nilai`, `penilaian-ta.html#j=${r.jadwal_id}`, hari);
  }
  // 177: nilai yang berita acaranya sudah ditetapkan tetapi belum ditandai diunggah ke SIUP (koordinator TA/admin), satu tugas.
  // 178: mahasiswa lulus yang arsip TA-nya belum disimpan ke Drive.
  const arsip = (d.nilaiTa || []).filter(r => r.tugas === 'arsip');
  if (arsip.length) tambah('nilai_ta', `${arsip.length} arsip TA mahasiswa lulus belum disimpan`,
    arsip.slice(0, 3).map(r => r.nama_mahasiswa).join(', ') + (arsip.length > 3 ? ', …' : ''), 'bimbingan-ta.html#arsip-ta');
  const siup = (d.nilaiTa || []).filter(r => r.tugas === 'siup');
  if (siup.length) tambah('nilai_ta', `${siup.length} nilai TA belum diunggah ke SIUP`,
    siup.slice(0, 3).map(r => r.nama_mahasiswa).join(', ') + (siup.length > 3 ? ', …' : ''), 'penilaian-ta.html#nilai-siup');
  // Catatan bimbingan TA (175): menunggu konfirmasi saya sebagai pembimbing; tenggat = 14 hari sejak catatan tertua
  // (sesudah itu terkonfirmasi otomatis, jadi tugasnya hilang sendiri).
  const bim = d.bimbinganTa || [];
  if (bim.length) {
    const n = bim.reduce((a, r) => a + r.n, 0), tertua = Math.min(...bim.map(r => +new Date(r.tertua)));
    tambah('bimbingan_ta', `Konfirmasi ${n} catatan bimbingan TA`, bim.slice(0, 3).map(r => `${r.nama} (${r.n})`).join(', ') + (bim.length > 3 ? ', …' : ''),
      'bimbingan-ta.html#menunggu-konfirmasi', 14 - Math.floor((+kini - tertua) / 864e5));
  }
  // Formulir ganti pembimbing / ubah judul TA (276): persetujuan saya sebagai pembimbing, atau pengesahan Koordinator TA.
  for (const a of tugasUbahTa(d.ubahTa)) tambah('ubah_ta', a.judul, a.rinci, a.href);
  // Catatan bimbingan KP (226): sama dengan TA; dikonfirmasi di kartu KP halaman Pengajuan mahasiswa.
  const bkp = d.bimbinganKp || [];
  if (bkp.length) {
    const n = bkp.reduce((a, r) => a + r.n, 0), tertua = Math.min(...bkp.map(r => +new Date(r.tertua)));
    tambah('bimbingan_kp', `Konfirmasi ${n} catatan bimbingan KP`, bkp.slice(0, 3).map(r => `${r.nama} (${r.n})`).join(', ') + (bkp.length > 3 ? ', …' : ''),
      'pengajuan-mahasiswa.html', 14 - Math.floor((+kini - tertua) / 864e5));
  }
  // Seminar KP (227): jadwal, berita acara/nilai, atau laporan final yang menunggu saya sebagai pembimbing.
  const smk = tugasSeminarKP(d.pengajuanMhs, d.seminarKp, s.id, new Date(+kini + 7 * 3600e3).toISOString().slice(0, 10));
  if (smk) tambah(smk.jenis, smk.judul, smk.rinci, smk.href);
  // Dispensasi KP (228): persetujuan untuk Koordinator KP aktif; tembusan untuk pembimbing dan pengampu.
  for (const x of tugasDispensasi({ menunggu: d.dispMenunggu, koordinator: (s.koordinator || []).includes('koordinator_kp'),
    tembusan: d.dispTembusan, kini })) tambah(x.jenis, x.judul, x.rinci, x.href, x.hari);
  // Peringatan dini TA (183): bimbingan berhenti, terlalu lama di satu tahap, atau revisi lewat batas. Tanpa tenggat.
  const pd = d.peringatanTa || [];
  if (pd.length) tambah('peringatan_ta', `Peringatan dini TA: ${pd.length} mahasiswa perlu disapa`,
    pd.slice(0, 3).map(r => r.nama).join(', ') + (pd.length > 3 ? ', …' : ''), 'rekap-ta.html#peringatan-dini');
  // Perwalian (186): setelah separuh semester, mahasiswa perwalian yang pertemuannya belum mencapai minimal.
  const pw = tugasPerwalian(d.perwalian, kini);
  if (pw) tambah('perwalian', pw.judul, pw.rinci, pw.href);
  // Agenda tugas berjadwal (191, pemilik 2026-11-27): d.agenda = baris terbuka yang mulai <= hari ini + 14 (ruang kerja,
  // khusus admin/Kaprodi/GKM). Tenggat = tenggat atau mulai; tautan halaman situs, selain itu Data prodi › Agenda tugas.
  for (const a of tugasAgenda(d.agenda, kini)) tambah('agenda', a.judul, a.rinci, a.href, a.hari);
  for (const a of tugasSurvei(d.surveiBerjalan, kini)) tambah('survei', a.judul, a.rinci, 'kelola-survei.html', a.hari);
  // Ujian (195): mengawas, soal MK saya yang belum layak menjelang ujian, antrean validasi (GKM/Kaprodi/admin).
  for (const a of tugasUjian({ saya: s, ujian: d.ujian, validasi: d.soalValidasi, mk: d.mkRef || [],
    validator: s.peran === 'admin' || ['kaprodi', 'gkm'].some(j => (s.koordinator || []).includes(j)) }, kini)) tambah('ujian', a.judul, a.rinci, a.href, a.hari);
  // Rencana pengembangan (198): milik sendiri, mulai Oktober tahun target sampai selesai/batal.
  const sdm = tugasSdm(d.sdmRencana || [], s.id, kini);
  if (sdm) tambah('sdm', sdm.judul, sdm.rinci, 'rencana-pengembangan.html', sdm.hari);
  // Laboratorium (199): kepala lab untuk labnya; admin/Kaprodi semua lab.
  if (d.lab) for (const a of tugasLab(d.lab, kini)) tambah('lab', a.judul, a.rinci, a.href || 'lab-inventaris.html', a.hari);
  // Forum pemangku (200): PJ tindak lanjut; pengelola masukan baru yang belum dikaji.
  for (const a of tugasPemangku(d.masukanPemangku || [], s.id, s.peran === 'admin' || ['kaprodi', 'gkm'].some(j => (s.koordinator || []).includes(j)), kini))
    tambah('pemangku', a.judul, a.rinci, 'forum-pemangku.html#masukan', a.hari);
  // Surat dan SK (201): penanda tangan aktif (Kaprodi/Dekan) untuk yang diajukan; penyusun (admin/Kaprodi) untuk yang dikembalikan.
  for (const a of tugasSurat(d.surat || [], { tanda: { kaprodi: (s.koordinator || []).includes('kaprodi'), dekan: (s.koordinator || []).includes('dekan') },
    kelola: s.peran === 'admin' || (s.koordinator || []).includes('kaprodi') })) tambah('surat', a.judul, a.rinci, a.href);
  // Tanda tangan dokumen (254): Kaprodi aktif menandatangani; pengaju (255; 268 dosen juga) mengunduh hasil dan menindaklanjuti yang dikembalikan.
  for (const a of tugasTtd(d.ttdDokumen || [], { penanda: (s.koordinator || []).includes('kaprodi'), pengaju: s.id }, kini))
    tambah('ttd', a.judul, a.rinci, a.href);
  // Karier dan asisten (202): usulan lowongan untuk pengelola; lamaran yang belum diputuskan; SK asisten untuk admin/Kaprodi.
  for (const a of tugasKarier({ lowongan: d.lowonganUsulan || [], rekrutmen: d.rekrutmenAsisten || [],
    surat: s.peran === 'admin' || (s.koordinator || []).includes('kaprodi') })) tambah('karier', a.judul, a.rinci, a.href, a.hari);
  // Dosen luar DTPS dengan NIDN sementara (208; pemilik 2026-11-28 pilihan b): admin melengkapinya di Kelola dosen.
  if (s.peran === 'admin') { const n = tugasNidnSementara(d.dosenSementara); if (n) tambah('dosen', n.judul, n.rinci, 'kelola-dosen.html'); }
  const kotak = tugasKotakMasuk(d.kotakMasuk, kini);
  if (kotak) tambah('kotak', kotak.judul, kotak.rinci, 'kelola-layanan-mahasiswa.html#kotak', kotak.hari);


  return out.map((x, i) => [x, i]).sort(([a, i], [b, j]) => URUT[a.tingkat] - URUT[b.tingkat]
    || (a.hari ?? 1e9) - (b.hari ?? 1e9) || i - j).map(([x]) => x);
}

/** NIDN sementara (208): dosen aktif ber-NIDN 'LUAR-…' dari Penyusunan kelas. xs: [{nama, nama_gelar, nidn, aktif}].
 *  Tanpa tenggat; NIDN/NIDK asli dibutuhkan untuk SK pengajaran dan LKPS. -> {judul, rinci} atau null. */
export function tugasNidnSementara(xs = []){
  const ys = (xs || []).filter(d => d.aktif !== false && /^LUAR-/i.test(String(d.nidn || '')))
    .map(d => d.nama_gelar || d.nama || '?').sort((a, b) => a.localeCompare(b, 'id'));
  if (!ys.length) return null;
  const nama = ys.slice(0, 5).join(', ') + (ys.length > 5 ? `, dan ${ys.length - 5} lainnya` : '');
  return { judul: `Lengkapi NIDN/NIDK ${ys.length} dosen luar DTPS`,
    rinci: `${nama.replace(/\.$/, '')}. Ditulis dari Penyusunan kelas dengan NIDN sementara; isi NIDN/NIDK aslinya di Kelola dosen (dibutuhkan untuk SK pengajaran dan LKPS).` };
}

/** Agenda tugas (191): [{judul, rinci, href, hari}] dari baris agenda_tugas terbuka. Hanya yang mulai paling lambat
 *  HARI_AGENDA hari lagi; hari = sisa hari ke tenggat (atau mulai). Tautan https tidak dipakai sebagai href (Tugas saya
 *  hanya menaut halaman situs), jadi agenda bertautan luar menaut ke Data prodi › Agenda tugas. */
export const HARI_AGENDA = 14;

/** Survei yang sedang dibuka (pemilik 2026-11-27, admin/GKM): responden dibanding target sampai survei ditutup.
 *  xs: [{judul, selesai, n, target}] (target null = tanpa target). Survei yang sudah mencapai target tidak diingatkan.
 *  hari = sisa hari sampai tanggal tutup. */
export function tugasSurvei(xs = [], kini = new Date()){
  const fmt = iso => new Date(String(iso).slice(0, 10) + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return (xs || []).filter(s => !(s.target && s.n >= s.target)).map(s => {
    const p = s.target ? Math.round(s.n / s.target * 100) : null;
    return { judul: `Survei berjalan: ${s.judul}`,
      rinci: `${s.target ? `${s.n} dari ${s.target} responden (${p}%)` : `${s.n} responden`} · ditutup ${fmt(s.selesai)}. `
        + 'Ingatkan responden lewat rapat, grup, atau dosen wali.',
      hari: hariKe(s.selesai, kini) };
  });
}
/**
 * Cakupan survei kepuasan (pemilik 2026-11-29, butir 57 unsur 1 dan 3: pengukuran berkala seluruh pemangku): kelompok responden
 * yang belum punya survei (tidak dicabut) pada TS berjalan. Muncul mulai 1 Maret (paruh kedua TS) supaya tidak menagih terlalu dini;
 * tenggat = akhir TS (31 Agustus). survei = [{kelompok, tahun_ts, dicabut}], hariIni ISO. -> butir atau null.
 */
export function tugasCakupanSurvei(survei = [], hariIni, kelompok = KELOMPOK_SURVEI){
  const m = /^(\d{4})-(\d{2})/.exec(String(hariIni || ''));
  if (!m) return null;
  const ts = +m[2] >= 9 ? +m[1] + 1 : +m[1];
  if (hariIni < `${ts}-03-01`) return null;
  const ada = new Set((survei || []).filter(s => +s.tahun_ts === ts && !s.dicabut).map(s => s.kelompok));
  const belum = kelompok.filter(([k]) => !ada.has(k));
  if (!belum.length) return null;
  const akhir = `${ts}-08-31`, hari = Math.round((Date.parse(akhir) - Date.parse(String(hariIni).slice(0, 10))) / 864e5);
  return { judul: `Survei kepuasan TS ${ts - 1}/${ts}: ${belum.length} kelompok belum disurvei`,
    rinci: `${belum.map(([, l]) => l).join(', ')}. Butir 57 meminta pengukuran kepuasan seluruh pemangku secara berkala; buat surveinya `
      + 'dengan templat bawaan di Kelola survei kepuasan.', href: 'kelola-survei.html', hari };
}

/** Kotak masuk mahasiswa (193, pemilik 2026-11-27): kiriman berstatus baru yang terbaca pengguna (RLS: pengaduan hanya
 *  Kaprodi/GKM). xs: [{jenis, status, dikirim}]. Target tinjau HARI_KOTAK hari sejak kiriman tertua; pengaduan disebut lebih dulu. */
export const HARI_KOTAK = 7;
export function tugasKotakMasuk(xs = [], kini = new Date()){
  const baru = (xs || []).filter(x => x.status === 'baru');
  if (!baru.length) return null;
  const n = j => baru.filter(x => x.jenis === j).length;
  const bagian = [['pengaduan', 'pengaduan'], ['masukan', 'masukan'], ['tanya', 'pertanyaan']].filter(([j]) => n(j)).map(([j, l]) => `${n(j)} ${l}`);
  const tertua = baru.map(x => String(x.dikirim).slice(0, 10)).sort()[0];
  const umur = Math.floor((Date.parse(kini.toISOString().slice(0, 10)) - Date.parse(tertua)) / 864e5);
  return { judul: `Kotak masuk mahasiswa: ${bagian.join(', ')} belum ditinjau`,
    rinci: `Kiriman tertua ${umur} hari lalu. Ubah status menjadi Ditindaklanjuti atau Selesai, dan tulis tindak lanjut publik bila sudah ada tindakan.`,
    hari: HARI_KOTAK - umur, pengaduan: n('pengaduan') };
}

export function tugasAgenda(agenda = [], kini = new Date()){
  const fmt = iso => new Date(String(iso).slice(0, 10) + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return (agenda || []).filter(a => a.status === undefined || a.status === 'terbuka')
    .filter(a => hariKe(a.mulai, kini) <= HARI_AGENDA)
    .map(a => {
      const akhir = a.tenggat || a.mulai;
      const kapan = a.tenggat && a.tenggat !== a.mulai ? `${fmt(a.mulai)} – ${fmt(a.tenggat)}` : fmt(a.mulai);
      const lokal = /^[a-z0-9-]+\.html/.test(String(a.tautan || ''));
      return { judul: a.judul, rinci: [kapan, a.keterangan].filter(Boolean).join('. '),
        href: lokal ? a.tautan : 'data-prodi.html?tab=agenda', hari: hariKe(akhir, kini) };
    });
}

/** Tugas review RPS (118/119): [{jenis, judul, rinci, href}]. Satu MK = tautan langsung ke RPS-nya. */
export function tugasReview({ reviewSaya = [], rekapReview = [], bolehRps = [], mkNama = new Map(), hariReview } = {}, kini = new Date()){
  const out = [], k = x => `${x.kurikulum}|${x.kode_mk}`, nm = x => `${x.kode_mk} ${mkNama.get(k(x)) || ''}`.trim();
  const tautan = xs => (xs.length === 1 ? `rps.html?kur=${encodeURIComponent(xs[0].kurikulum)}&kode=${encodeURIComponent(xs[0].kode_mk)}` : 'rps.html');
  const belum = reviewSaya.filter(x => !x.kirim_pada);
  // Tenggat review (120): N hari sejak ditunjuk; hari = tenggat terdekat.
  const tg = x => tenggatReview(x, hariReview), hari = belum.length ? Math.min(...belum.map(x => hariKe(tg(x), kini))) : null;
  if (belum.length) out.push({ jenis: 'review', judul: belum.length === 1 ? `Review RPS ${nm(belum[0])}` : `Review RPS: ${belum.length} mata kuliah menunggu penilaian Anda`,
    rinci: `Anda ditunjuk sebagai reviewer: ${belum.map(x => `${nm(x)} (tenggat ${tglRv(tg(x))}, ${teksHariRv(hariKe(tg(x), kini))})`).join('; ')}. `
      + 'Isi form review di halaman RPS (panel di samping RPS).', href: tautan(belum), hari });
  const saya = new Set(bolehRps.map(k));
  const tanggap = rekapReview.filter(x => saya.has(k(x)) && +x.terkirim > +x.ditanggapi);
  if (tanggap.length) out.push({ jenis: 'review', judul: tanggap.length === 1 ? `Tanggapi review RPS ${nm(tanggap[0])}`
      : `Tanggapi review RPS: ${tanggap.length} mata kuliah`,
    rinci: `${tanggap.map(x => `${nm(x)} (${+x.terkirim - +x.ditanggapi} review)`).join('; ')}. Tanggapi tiap catatan reviewer di kartu Review sejawat RPS.`,
    href: tautan(tanggap) });
  return out;
}
