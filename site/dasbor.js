// Dasbor operasional koordinator prodi (pemilik 2026-11-17, tahap 3 koordinator): per bidang, siapa penanggung jawabnya
// (koordinator aktif) dan antrean/keterlambatan, dengan tautan ke halaman kerjanya. Dipakai dasbor.html.
import { statusTindak, petaRps } from './tinjauan-rps.js?v=81036157';
import { aktifPada, labelJabatan } from './koordinator.js?v=297d7de1';
import { normal } from './keahlian.js?v=68d12504';

export const HARI_ANTRE = 7;     // pengajuan yang menunggu lebih dari ini = terlambat
export const HARI_SK = 30;       // penugasan berakhir dalam sekian hari = perlu diperpanjang
const tgl = d => d.toISOString().slice(0, 10);
const umur = (iso, kini) => Math.floor((+kini - Date.parse(iso)) / 864e5);
const tambahHari = (kini, n) => tgl(new Date(+kini + n * 864e5));

// Penanggung jawab per jabatan: nama aktif, dan peringatan (kosong, tanpa SK, segera berakhir).
export function penanggungJawab(koordinator, jabatan, kini = new Date()){
  const xs = aktifPada((koordinator || []).filter(k => k.jabatan === jabatan), kini);
  const peringatan = [];
  if (!xs.length) peringatan.push(`${labelJabatan(jabatan)} belum ditetapkan`);
  for (const k of xs) {
    if (!k.nomor_sk && !k.dokumen_id) peringatan.push(`SK ${k.dosen?.nama || ''} belum dicatat`.replace('  ', ' '));
    if (k.selesai && k.selesai <= tambahHari(kini, HARI_SK)) peringatan.push(`penugasan ${k.dosen?.nama || ''} berakhir ${k.selesai}`);
  }
  return { nama: xs.map(k => k.dosen?.nama).filter(Boolean), peringatan };
}

// d = { koordinator, pengajuan, jadwal, temuan, tindak, karya, kabar, perluTL, tanpaBaris, tindakEval } (baris yang terbaca admin).
// perluTL/tanpaBaris: evaluasi_perlu_tl() dan cpl_belum_tanpa_evaluasi() (101); tindakEval: evaluasi_tindak {status, tenggat}.
// Hasil: [{ bidang, jabatan, pj, item: [{ label, n, lewat, href }] }]; lewat > 0 = perlu perhatian.
export function ringkasDasbor(d, kini = new Date()){
  const hari = tgl(kini);
  const P = d.pengajuan || [];
  const antre = (f, href) => {
    const xs = P.filter(f);
    return { n: xs.length, lewat: xs.filter(p => umur(p.diperbarui || p.dibuat, kini) > HARI_ANTRE).length, href };
  };
  const tunggu = (jenis, status) => p => p.jenis === jenis && p.status === status;
  const J = d.jadwal || [];
  const revisi = J.filter(j => j.hasil === 'lulus_revisi' && !j.revisi_selesai && j.status !== 'batal');
  const bidang = [
    { bidang: 'Tugas Akhir', jabatan: 'koordinator_ta', item: [
      // 110: pengajuan pembimbing TA (tahap_ta penetapan_pembimbing) diperiksa koordinator TA.
      { label: 'Pengajuan pembimbing TA menunggu koordinator', ...antre(p => p.jenis === 'ta' && p.tahap_ta === 'penetapan_pembimbing'
          && ['pembimbing', 'admin'].includes(p.status), 'pengajuan-mahasiswa.html') },
      { label: 'Menunggu pembimbing', ...antre(p => tunggu('ta', 'pembimbing')(p) && p.tahap_ta !== 'penetapan_pembimbing', 'pengajuan-mahasiswa.html') },
      { label: 'Menunggu jadwal', ...antre(p => tunggu('ta', 'admin')(p) && p.tahap_ta !== 'penetapan_pembimbing', 'pengajuan-mahasiswa.html') },
      { label: 'Seminar/sidang 14 hari ke depan', n: J.filter(j => j.status === 'terjadwal' && j.tanggal >= hari && j.tanggal <= tambahHari(kini, 14)).length,
        lewat: 0, href: 'rekap-ta.html' },
      { label: 'Revisi belum selesai', n: revisi.length, lewat: revisi.filter(j => j.batas_revisi && j.batas_revisi < hari).length,
        href: 'rekap-ta.html#revisi' }] },
    { bidang: 'Kerja Praktik/Magang', jabatan: 'koordinator_kp', item: [
      { label: 'Pengajuan menunggu koordinator', ...antre(tunggu('kp', 'admin'), 'pengajuan-mahasiswa.html') },
      { label: 'Menunggu pembimbing', ...antre(tunggu('kp', 'pembimbing'), 'pengajuan-mahasiswa.html') },
      { label: 'KP dilaksanakan (pelaporan selesai belum masuk)', n: P.filter(p => p.jenis === 'kp' && p.status === 'disetujui' && (p.tahap || 'pengajuan') === 'pengajuan').length,
        lewat: 0, href: 'pengajuan-mahasiswa.html' }] },
    { bidang: 'Kemahasiswaan', jabatan: 'pembina_kemahasiswaan', item: [
      { label: 'Laporan lomba menunggu', ...antre(p => p.jenis === 'lomba' && ['pembimbing', 'admin'].includes(p.status), 'pengajuan-mahasiswa.html') },
      { label: 'Publikasi/luaran menunggu', ...antre(p => p.jenis === 'luaran' && ['pembimbing', 'admin'].includes(p.status), 'pengajuan-mahasiswa.html') }] },
    { bidang: 'Mutu dan akreditasi', jabatan: 'gkm', item: [
      { label: 'Temuan AMI belum selesai', n: (d.temuan || []).filter(t => !['selesai', 'ditutup'].includes(t.status)).length,
        lewat: (d.temuan || []).filter(t => !['selesai', 'ditutup'].includes(t.status) && t.tenggat && t.tenggat < hari).length, href: 'siklus-ppepp.html' },
      // OBE O1 (pemilik 2026-11-17): evaluasi pembelajaran dipantau GKM.
      { label: 'Evaluasi pembelajaran perlu tindak lanjut (belum ditangani)', n: (d.perluTL || []).length,
        lewat: (d.perluTL || []).length, href: 'evaluasi-pembelajaran.html' },
      { label: 'MK dengan CPL belum tercapai tanpa baris evaluasi', n: (d.tanpaBaris || []).length,
        lewat: 0, href: 'evaluasi-pembelajaran.html' },
      // Tinjauan RPS (115, tahap 2): revisi RPS hasil tinjauan yang belum disahkan ulang.
      { label: 'Tindak lanjut tinjauan RPS (revisi RPS) belum selesai', ...(() => {
        const m = petaRps(d.rpsSemua), xs = (d.tinjauan || []).map(t => statusTindak(t, m).kode);
        return { n: xs.filter(k => k === 'terbuka' || k === 'lewat').length, lewat: xs.filter(k => k === 'lewat').length }; })(), href: 'tinjauan-rps.html' },
      { label: 'Tindak lanjut evaluasi pembelajaran terbuka', n: (d.tindakEval || []).filter(t => t.status !== 'selesai').length,
        lewat: (d.tindakEval || []).filter(t => t.status !== 'selesai' && t.tenggat && t.tenggat < hari).length,
        href: 'evaluasi-pembelajaran.html' }] },
    { bidang: 'Laboratorium', jabatan: 'kepala_lab', item: [] },
    { bidang: 'Administrasi prodi', jabatan: null, item: [
      { label: 'Permohonan surat mahasiswa', ...antre(tunggu('surat', 'admin'), 'pengajuan-mahasiswa.html') },
      // RPS K26 (112, pemilik 2026-11-18): diajukan dosen, menunggu pengesahan Kaprodi.
      { label: 'RPS menunggu pengesahan Kaprodi', n: (d.rps || []).filter(r => r.status === 'diajukan').length, lewat: 0, href: 'rps.html' },
      { label: 'Tinjauan RPS menunggu persetujuan Kaprodi', n: (d.tinjauan || []).filter(t => t.status === 'diajukan').length, lewat: 0, href: 'tinjauan-rps.html' },
      { label: 'Karya dosen menunggu verifikasi', n: (d.karya || []).filter(k => k.status === 'diajukan').length, lewat: 0, href: 'verifikasi.html' },
      { label: 'Kabar kegiatan menunggu terbit', n: (d.kabar || []).filter(k => k.status === 'diajukan').length, lewat: 0, href: 'kabar-kegiatan.html' },
      { label: 'Tindak lanjut rapat terbuka', n: (d.tindak || []).filter(t => ['terbuka', 'proses'].includes(t.status)).length,
        lewat: (d.tindak || []).filter(t => ['terbuka', 'proses'].includes(t.status) && t.tenggat && t.tenggat < hari).length, href: 'rapat.html' }] },
  ];
  return bidang.map(b => ({ ...b, pj: b.jabatan ? penanggungJawab(d.koordinator, b.jabatan, kini) : { nama: [], peringatan: [] } }));
}

// Beban bimbingan per dosen (instal-lengkap.sql, pemilik 2026-11-18): baris beban_bimbingan(ts) ->
// { baris, rata, kelompok }. Ditandai tinggi = di atas max(2, 1,5 x rata-rata), sama dengan rekap KP (rekap-kp.js).
// KP, menguji, dan lomba dibandingkan dengan semua dosen; TA dibandingkan dengan dosen se-KK (pembimbing TA harus
// sebidang atau mendekati, KP tidak harus), dosen tanpa KK dengan semua dosen.
// kk = [{kode, nama}] urutan tampil (data.json situs.kelompok_keahlian).
export const KOLOM_BEBAN = ['kp', 'ta', 'uji', 'lomba'];
const rataDari = xs => (xs.length ? xs.reduce((a, v) => a + v, 0) / xs.length : 0);
const bulat = v => Math.round(v * 10) / 10;
const tinggiDari = (v, rata) => v > Math.max(2, 1.5 * rata);
// bukanDtps = Set dosen_id non-DTPS (pemilik 2026-12-07): dosen non-DTPS tanpa bimbingan sama sekali tidak ditampilkan
// dan tidak ikut rata-rata; yang punya angka tetap tampil.
const ANGKA_BEBAN = ['kp', 'kp_selesai', 'ta', 'ta_lulus', 'uji', 'lomba'];
export function ringkasBeban(rows = [], kk = [], bukanDtps = new Set()){
  const xs = rows.map(r => ({ ...r, kp: +r.kp || 0, kp_selesai: +r.kp_selesai || 0, ta: +r.ta || 0, ta_lulus: +r.ta_lulus || 0,
    uji: +r.uji || 0, lomba: +r.lomba || 0, kp_kuota: r.kp_kuota == null ? null : +r.kp_kuota }))
    .filter(r => !bukanDtps.has(r.dosen_id) || ANGKA_BEBAN.some(k => r[k] > 0));
  const rata = Object.fromEntries(KOLOM_BEBAN.map(k => [k, rataDari(xs.map(r => r[k]))]));
  const urut = new Map(kk.map((x, i) => [x.kode, i])), nama = new Map(kk.map(x => [x.kode, x.nama]));
  const kodeKK = r => (urut.has(r.kk) ? r.kk : '');
  const rataTA = new Map();
  for (const k of new Set(xs.map(kodeKK))) if (k) rataTA.set(k, rataDari(xs.filter(r => kodeKK(r) === k).map(r => r.ta)));
  const baris = xs.map(r => {
    const k = kodeKK(r), pembanding = k ? rataTA.get(k) : rata.ta;
    return { ...r, kk: k, kk_nama: nama.get(k) || '',
      tinggi: { kp: tinggiDari(r.kp, rata.kp), ta: tinggiDari(r.ta, pembanding), uji: tinggiDari(r.uji, rata.uji),
                lomba: tinggiDari(r.lomba, rata.lomba) },
      kuota: r.kp_kuota == null ? '' : r.kp > r.kp_kuota ? 'lebih' : r.kp === r.kp_kuota ? 'penuh' : '' };
  }).sort((a, b) => (a.kk ? urut.get(a.kk) : 1e9) - (b.kk ? urut.get(b.kk) : 1e9) || String(a.nama).localeCompare(String(b.nama), 'id'));
  const kelompok = [...new Set(baris.map(r => r.kk))].map(k => ({ kode: k, nama: nama.get(k) || 'Kelompok keahlian belum diisi',
    n: baris.filter(r => r.kk === k).length, rata_ta: bulat(k ? rataTA.get(k) : rata.ta) }));
  return { baris, kelompok, rata: Object.fromEntries(KOLOM_BEBAN.map(k => [k, bulat(rata[k])])) };
}

// Benang energi (Peta Jalan Benang Energi 2026-2028, pemilik 2026-12-08: kata kunci di config, bukan centang manual).
// Karya terverifikasi dari data.json (publikasi, kegiatan penelitian/PkM, luaran_dosen) dan TA (pengajuan_mahasiswa
// jenis 'ta' bukan draf/ditolak) dihitung bertema energi bila judulnya memuat frasa situs.kata_energi (config.yaml
// public_site.energy_keywords) secara utuh. KK karya = KK para dosen penulisnya (satu karya dihitung sekali per KK);
// KK TA = kk_ta pengajuan pembimbing TA, kalau kosong KK pembimbing 1. TA dihitung per mahasiswa per TS (NIM, kalau
// kosong nama; sama dengan beban_bimbingan, 109), judul dari pengajuan terbaru. TS TA dari tanggal pengajuan (WIB).
export const JENIS_ENERGI = { publikasi: 'Publikasi', penelitian: 'Penelitian', pkm: 'PkM', luaran: 'Luaran', ta: 'TA' };
export const tsTanggal = iso => {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 0;
  const d = new Date(t + 7 * 36e5);   // WIB
  return d.getUTCMonth() >= 8 ? d.getUTCFullYear() + 1 : d.getUTCFullYear();
};
export function cocokEnergi(kata, judul){
  const t = ` ${normal(judul)} `;
  return kata.some(f => t.includes(` ${f} `));
}
// D = data.json; ta = [{nim, nama, dibuat, pembimbing_id, judul, kk_ta}]; kkDosen = Map(dosen_id -> kode KK);
// tsList = TS yang ditampilkan (terbaru dulu). Hasil null bila kata kunci kosong, selain itu
// { ts, baris: [{ kode, nama, per: {ts: {n, jenis: {jenis: n}}}, dosen: [nama dengan topik ENR] }], item: [...] }.
export function ringkasEnergi(D, ta = [], kkDosen = new Map(), tsList = []){
  const kata = [...new Set((D?.situs?.kata_energi || []).map(normal).filter(Boolean))];
  if (!kata.length) return null;
  const kk = D?.situs?.kelompok_keahlian || [], dosen = D?.dosen || [];
  const perSlug = new Map(dosen.map(x => [x.slug, x.kelompok || ''])), perNama = new Map(dosen.map(x => [normal(x.nama), x.kelompok || '']));
  const boleh = new Set(tsList), item = [];
  const tambah = (jenis, judul, ts, kks) => {
    if (!judul || !boleh.has(+ts) || !cocokEnergi(kata, judul)) return;
    item.push({ jenis, judul: String(judul), ts: +ts, kk: [...new Set(kks.length ? kks : [''])] });
  };
  const dariSlug = xs => (xs || []).filter(a => perSlug.has(a?.slug)).map(a => perSlug.get(a.slug));
  for (const p of D?.publikasi || []) tambah('publikasi', p.judul, p.tahun_ts, dariSlug(p.penulis));
  for (const k of D?.kegiatan || []) if (k.kategori === 'penelitian' || k.kategori === 'pkm') tambah(k.kategori, k.judul, k.tahun_ts, dariSlug(k.penulis));
  for (const l of D?.luaran_dosen || []) tambah('luaran', l.judul, l.tahun_ts, (l.dosen || []).map(n => perNama.get(normal(n))).filter(k => k !== undefined));
  // TA: satu per mahasiswa per TS, judul pengajuan terbaru; kk_ta dari pengajuan mana pun milik mahasiswa itu.
  const mhs = r => String(r.nim || '').trim() || normal(r.nama);
  const kkMhs = new Map(), terbaru = new Map();
  for (const r of ta) {
    const m = mhs(r);
    if (!m) continue;
    if (r.kk_ta && !kkMhs.has(m)) kkMhs.set(m, r.kk_ta);
    if (!String(r.judul || '').trim()) continue;
    const kunci = `${m}|${tsTanggal(r.dibuat)}`, lama = terbaru.get(kunci);
    if (!lama || String(r.dibuat) > String(lama.dibuat)) terbaru.set(kunci, r);
  }
  for (const r of terbaru.values())
    tambah('ta', r.judul, tsTanggal(r.dibuat), [kkMhs.get(mhs(r)) || kkDosen.get(r.pembimbing_id) || '']);
  // Dosen yang mencentang topik baku bidang ENR di Kepakaran.
  const enr = new Set((D?.keahlian_baku?.topik || []).filter(t => t.bidang === 'ENR').map(t => t.kode));
  const kode = [...kk.map(x => x.kode), ...(item.some(i => i.kk.some(k => !kk.some(x => x.kode === k))) ? [''] : [])];
  const baris = kode.map(k => {
    const xs = item.filter(i => k ? i.kk.includes(k) : i.kk.some(c => !kk.some(x => x.kode === c)));
    const per = Object.fromEntries(tsList.map(ts => {
      const ys = xs.filter(i => i.ts === ts), jenis = {};
      for (const i of ys) jenis[i.jenis] = (jenis[i.jenis] || 0) + 1;
      return [ts, { n: ys.length, jenis }];
    }));
    return { kode: k, nama: kk.find(x => x.kode === k)?.nama || 'Kelompok keahlian belum diisi', per,
      dosen: k ? dosen.filter(x => x.kelompok === k && (x.topik_keahlian || []).some(t => enr.has(t))).map(x => x.nama) : [] };
  });
  item.sort((a, b) => b.ts - a.ts || Object.keys(JENIS_ENERGI).indexOf(a.jenis) - Object.keys(JENIS_ENERGI).indexOf(b.jenis)
    || a.judul.localeCompare(b.judul, 'id'));
  return { ts: tsList, baris, item };
}

// Kesehatan sistem (instal-lengkap.sql, pemilik 2026-11-20): hasil sistem_kesehatan() -> baris panel.
// Penilaian (batas waktu, kuota, Drive) ada di basis data; di sini hanya label, kelas warna, dan "x jam lalu".
export const LABEL_KESEHATAN = { baik: 'Baik', terlambat: 'Terlambat', gagal: 'Gagal', belum_ada: 'Belum pernah melapor',
  perlu_dicek: 'Perlu dicek', info: 'Info' };
export function lalu(waktu, kini = new Date()){
  if (!waktu) return '—';
  const m = Math.max(0, Math.round((kini - new Date(waktu)) / 60000));
  return m < 60 ? `${m} menit lalu` : m < 48 * 60 ? `${Math.round(m / 60)} jam lalu` : `${Math.round(m / 1440)} hari lalu`;
}
// 184 (pemilik 2026-11-26): versiRepo = VERSI_APPS_SCRIPT (site/versi-apps-script.js, dari stamp_versions.py) dibandingkan
// dengan x.apps_script_versi (KODE_VERSI yang dilaporkan Apps Script tiap jam). Beda atau belum dilaporkan pada butir yang
// "baik": jadi "perlu dicek" dengan petunjuk tempel ulang Code.gs.
export function versiAppsScript(dilapor, versiRepo){
  if (!versiRepo) return null;
  if (dilapor === versiRepo) return { cocok: true, teks: `Code.gs terbaru (versi ${versiRepo})` };
  return { cocok: false, teks: dilapor
    ? `Code.gs di Apps Script versi ${dilapor}, di repo ${versiRepo}: tempel ulang apps-script/Code.gs di editor Apps Script`
    : `Apps Script belum melaporkan versi Code.gs (repo ${versiRepo}): tempel ulang apps-script/Code.gs; laporan masuk tiap jam` };
}
export function ringkasKesehatan(x, kini = new Date(), versiRepo = null){
  const v = versiAppsScript(x?.apps_script_versi || null, versiRepo);
  let tambah = 0;
  const butir = (x?.butir || []).map(b0 => {
    let b = b0;
    if (b.kunci === 'apps_script' && v && b.status !== 'belum_ada') {
      b = { ...b, rinci: [b.rinci, v.teks].filter(Boolean).join(' · ') };
      if (!v.cocok && b.status === 'baik') { b.status = 'perlu_dicek'; tambah++; }
    }
    return { ...b, teks: LABEL_KESEHATAN[b.status] || b.status, kapan: lalu(b.waktu, kini),
      kelas: b.status === 'baik' ? 'ok' : b.status === 'info' ? 'info' : 'awas' };
  });
  return { butir, perlu: Number(x?.perlu_dicek || 0) + tambah, mb: x?.basis_data_mb ?? null, ringkasan: x?.ringkasan_terakhir || null };
}

// Galat halaman (237, pemilik 2026-12-02): nama peramban dan perangkat ringkas dari user agent, untuk daftar di Dasbor.
export function namaPeramban(ua = ''){
  const s = String(ua);
  const nama = /Edg\//.test(s) ? 'Edge' : /OPR\/|Opera/.test(s) ? 'Opera' : /SamsungBrowser\//.test(s) ? 'Samsung Internet'
    : /Firefox\//.test(s) ? 'Firefox' : /Chrome\//.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari' : '';
  const alat = /Android/.test(s) ? 'Android' : /iPhone|iPad|iPod/.test(s) ? 'iOS' : /Windows/.test(s) ? 'Windows'
    : /Mac OS X|Macintosh/.test(s) ? 'macOS' : /Linux/.test(s) ? 'Linux' : '';
  return [nama, alat].filter(Boolean).join(' · ') || 'tidak dikenal';
}

/** Baris galat_daftar -> { buka (belum selesai, terbaru dulu), selesai (jumlah) }. */
export function ringkasGalat(rows = []){
  const buka = rows.filter(r => !r.selesai).sort((a, b) => String(b.terakhir).localeCompare(String(a.terakhir)));
  return { buka, selesai: rows.length - buka.length, kejadian: buka.reduce((a, r) => a + (+r.jumlah || 0), 0) };
}
