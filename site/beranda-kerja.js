// Halaman depan ruang kerja (pemilik 2026-12-02, tahap 1 susunan baru): sapaan, empat angka ringkas, tugas menurut urgensi,
// ikon pintasan. Logika murni, dites di Node (tests/js/beranda_kerja.test.mjs). Ikon: SVG garis sebaris (tanpa pustaka luar).

// Jenis tugas (tugas-saya.js) yang meminta keputusan atau pemeriksaan pengguna.
export const PERSETUJUAN = new Set(['pengajuan_mhs', 'bimbingan_ta', 'bimbingan_kp', 'review', 'kp_tetapkan_pembimbing', 'surat']);

/** Sapaan menurut jam WIB (UTC+7). */
export function sapaan(kini = new Date()){
  const j = new Date(kini.getTime() + 7 * 3600e3).getUTCHours();
  return j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 19 ? 'Selamat sore' : 'Selamat malam';
}

/** { lewat, dekat, setuju, semua, kelompok: { lewat: [], dekat: [], lain: [] } } dari daftar tugas [{ jenis, tingkat }]. */
export function ringkasTugas(xs = []){
  const kelompok = { lewat: [], dekat: [], lain: [] };
  for (const x of xs) (x.tingkat === 'lewat' ? kelompok.lewat : x.tingkat === 'dekat' ? kelompok.dekat : kelompok.lain).push(x);
  return { lewat: kelompok.lewat.length, dekat: kelompok.dekat.length, setuju: xs.filter(x => PERSETUJUAN.has(x.jenis)).length,
    semua: xs.length, kelompok };
}

/** Saringan dari angka yang diklik: 'lewat' | 'dekat' | 'setuju' | null (semua). */
export function saringTugas(xs = [], f = null){
  if (f === 'lewat' || f === 'dekat') return xs.filter(x => x.tingkat === f);
  if (f === 'setuju') return xs.filter(x => PERSETUJUAN.has(x.jenis));
  return xs;
}

const P = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14.7c2.4.6 4 2.3 4 5.3"/>',
  book: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20"/>',
  file: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h6"/>',
  award: '<circle cx="12" cy="9" r="5"/><path d="M8.5 13.5 7 21l5-3 5 3-1.5-7.5"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9z"/><path d="M9 12h6M9 16h4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M2 20h20"/>',
  flask: '<path d="M9 3h6M10 3v6L4 19a1.5 1.5 0 0 0 1.3 2h13.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
  tool: '<path d="M14.5 6.5a4 4 0 0 0-5.3 5L3 17.7 6.3 21l6.2-6.2a4 4 0 0 0 5-5.3l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M3 13h18"/>',
  cap: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 20h16"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  message: '<path d="M4 5h16v11H9l-5 4z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  // 2026-12-07 (pemilik: "icon dibuat yang bagus dan menarik"): satu ikon bermakna per halaman, tidak lagi kisi bersama.
  pen: '<path d="M14.5 4.5 19 9l-8.5 8.5H6V13z"/><path d="M3 21c2.5 0 3.5-2 6-2s3 2 5.5 2 3.5-1.5 6.5-1.5"/>',
  diploma: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M7 8h10M7 11h5"/><circle cx="16" cy="13.5" r="2.5"/><path d="m14.6 15.6-.9 5 2.3-1.3 2.3 1.3-.9-5"/>',
  swap: '<path d="M4 8h15M15 4l4 4-4 4"/><path d="M20 16H5M9 12l-4 4 4 4"/>',
  calx: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m10 13 4 4M14 13l-4 4"/>',
  table: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9.5h18M3 15h18M9 9.5V21M15 9.5V21"/>',
  door: '<path d="M3 21h18M6 21V4h9v17M15 6h3v15"/><path d="M12 12.5h.01"/>',
  usercog: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6 1.4 0 2.6.3 3.6.8"/><circle cx="18" cy="17" r="2.5"/><path d="M18 12.8v1.7M18 19.5v1.7M13.8 17h1.7M20.5 17h1.7"/>',
  idcard: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M10 3v3h4V3"/><circle cx="12" cy="11" r="2.5"/><path d="M8 17.5c.8-2 2.2-3 4-3s3.2 1 4 3"/>',
  gauge: '<path d="M3.5 17a8.5 8.5 0 1 1 17 0"/><path d="m12 17 4.5-6"/><circle cx="12" cy="17" r="1.3"/><path d="M3 20.5h18"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  bookopen: '<path d="M2 5c3-1 7-1 10 1 3-2 7-2 10-1v14c-3-1-7-1-10 1-3-2-7-2-10-1z"/><path d="M12 6v14"/>',
  filesearch: '<path d="M14 3H6v18h5"/><path d="M14 3v4h4v3"/><circle cx="16" cy="16" r="3"/><path d="m18.2 18.2 2.8 2.8"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  star: '<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 3 1-6.2L3 9.7l6.2-.9z"/>',
  shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  cycle: '<path d="M20 11a8 8 0 0 0-14.9-3M4 13a8 8 0 0 0 14.9 3"/><path d="M5 3v5h5M19 21v-5h-5"/>',
  inbox: '<path d="M3 13 6 5h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
};
// Halaman -> [ikon, warna] (nama berkas tanpa ?/#). Warna = jenis pekerjaan (pemilik 2026-12-07): layanan (biru), mhs
// (mahasiswa/TA/lab, teal), jadwal (kuning tua), dosen (ungu), kurikulum (hijau), pantau (pemantauan dan mutu, merah bata).
// Yang tidak terdaftar: kisi, biru.
const IKON = [
  [/^profil\.html$/, 'user', 'dosen'], [/^karya\.html$/, 'award', 'dosen'], [/^kelola-dosen\.html$/, 'usercog', 'dosen'],
  [/^koordinator\.html$/, 'idcard', 'dosen'], [/^(koordinator-mk|bimbingan-ta|bimbingan-saya|perwalian)\.html$/, 'users', 'dosen'],
  [/^mk-saya\.html$/, 'book', 'kurikulum'], [/^silabus\.html$/, 'bookopen', 'kurikulum'], [/^(rps|cpmk)\.html$/, 'file', 'kurikulum'],
  [/^tinjauan-rps\.html$/, 'filesearch', 'kurikulum'], [/^rps-kurikulum\.html$/, 'layers', 'kurikulum'], [/^ekuivalensi\.html$/, 'swap', 'kurikulum'],
  [/^nilai-cpl\.html$/, 'upload', 'kurikulum'], [/^(ujian|evaluasi-pembelajaran)\.html$/, 'edit', 'kurikulum'],
  [/^(pengajuan-mahasiswa|kelola-layanan-mahasiswa)\.html$/, 'clipboard', 'layanan'], [/^verifikasi\.html$/, 'check', 'layanan'],
  [/^tanda-tangan-dokumen\.html$/, 'pen', 'layanan'], [/^pengingat\.html$/, 'bell', 'layanan'], [/^data-prodi\.html$/, 'db', 'layanan'],
  [/^kelola-permintaan-uji\.html$/, 'inbox', 'layanan'], [/^(rapat|kabar-kegiatan)\.html$/, 'message', 'layanan'], [/^kelola-survei\.html$/, 'chat', 'layanan'],
  [/^(ruang-ta|penilaian-ta|rekap-ta|mahasiswa-ta)\.html$/, 'cap', 'mhs'], [/^yudisium\.html$/, 'diploma', 'mhs'], [/^daftar-mahasiswa\.html$/, 'users', 'mhs'],
  [/^rekap-kp\.html$/, 'list', 'mhs'], [/^kelola-laboratorium\.html$/, 'flask', 'mhs'], [/^lab-inventaris\.html$/, 'tool', 'mhs'], [/^kelola-karier\.html$/, 'briefcase', 'mhs'],
  [/^kalender\.html$/, 'calendar', 'jadwal'], [/^jadwal-berhalangan\.html$/, 'calx', 'jadwal'], [/^jadwal-kuliah\.html$/, 'table', 'jadwal'], [/^kelas\.html$/, 'door', 'jadwal'],
  [/^dasbor\.html$/, 'gauge', 'pantau'], [/^monitoring\.html$/, 'trend', 'pantau'], [/^pantauan-semester\.html$/, 'eye', 'pantau'], [/^pjp\.html$/, 'target', 'pantau'],
  [/^pemakaian\.html$/, 'pulse', 'pantau'], [/^skor\.html$/, 'star', 'pantau'], [/^mutu-data\.html$/, 'shield', 'pantau'], [/^siklus-ppepp\.html$/, 'cycle', 'pantau'],
  [/^(rincian|portofolio)\.html$/, 'file', 'pantau'],
];
const cariIkon = href => { const b = String(href).split(/[?#]/)[0].split('/').pop(); return IKON.find(([re]) => re.test(b)) || [null, 'grid', 'layanan']; };
/** Kelompok warna pintasan untuk halaman: layanan | mhs | jadwal | dosen | kurikulum | pantau. */
export const warnaHalaman = (href = '') => cariIkon(href)[2];
/** SVG ikon untuk halaman (dekoratif, aria-hidden). */
export function ikonHalaman(href = ''){
  const n = cariIkon(href)[1];
  return `<svg class="ikon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
}

// ---------- Tahap 2 (pemilik 2026-12-02): Pekan ini dan Terakhir dibuka ----------
const tambahHari = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const hariIniWib = (kini = new Date()) => new Date(kini.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
const NAMA_HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/**
 * Hari ini sampai Minggu pekan ini (WIB): [{ t, label, libur, acara: [...] }] hanya hari yang punya acara atau libur.
 * acara: hasil kumpulkanAcara (mulai/selesai 'YYYY-MM-DD'); sumber 'libur' menjadi tanda hari, bukan baris acara.
 * Dalam satu hari: sepanjang hari dulu, lalu menurut jam.
 */
export function pekanIni(acara = [], kini = new Date()){
  const t0 = hariIniWib(kini), h0 = new Date(t0 + 'T00:00:00Z').getUTCDay(), sisa = h0 === 0 ? 0 : 7 - h0;
  const out = [];
  for (let i = 0; i <= sisa; i++) {
    const t = tambahHari(t0, i), d = new Date(t + 'T00:00:00Z');
    const xs = acara.filter(a => a.mulai <= t && t <= (a.selesai || a.mulai));
    const libur = xs.find(a => a.sumber === 'libur')?.judul || '';
    const ys = xs.filter(a => a.sumber !== 'libur').sort((a, b) => (a.jamMulai ? 1 : 0) - (b.jamMulai ? 1 : 0)
      || String(a.jamMulai || '').localeCompare(String(b.jamMulai || '')) || String(a.judul).localeCompare(String(b.judul)));
    if (ys.length || libur) out.push({ t, label: i === 0 ? 'Hari ini' : i === 1 ? 'Besok' : `${NAMA_HARI[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`, libur, acara: ys });
  }
  return out;
}

export const KUNCI_TERAKHIR = 'rk-terakhir', MAKS_TERAKHIR = 6;
/** Catatan halaman terakhir dibuka (peramban ini): halaman baru di depan, tanpa ganda, paling banyak MAKS_TERAKHIR. */
export function catatTerakhir(lama = [], href, judul, kini = Date.now()){
  if (!href || !judul) return lama;
  return [{ href, judul, w: kini }, ...(Array.isArray(lama) ? lama : []).filter(x => x && x.href !== href)].slice(0, MAKS_TERAKHIR);
}

// ---------- Tahap 3 (pemilik 2026-12-02): Pintasan saya (instal-lengkap.sql) ----------
export const MAKS_PINTASAN = 24;
/** Pintasan tersimpan -> [{ label: 'Pintasan saya', halaman }] hanya halaman yang boleh dibuka (semua = halaman boleh, datar);
 *  [] bila kosong atau tidak ada yang tersisa (maka dipakai pintasan bawaan per peran). */
export function susunPintasanSaya(hrefs = [], semua = []){
  const peta = new Map(semua.map(h => [h.href, h]));
  const hs = [...new Set(hrefs || [])].map(h => peta.get(h)).filter(Boolean);
  return hs.length ? [{ label: 'Pintasan saya', halaman: hs }] : [];
}
/** Awal sunting: susunan tersimpan (yang masih boleh) atau pintasan bawaan per peran, tanpa ganda, maksimal MAKS_PINTASAN. */
export function drafPintasan(simpan = [], bawaan = [], semua = []){
  const boleh = new Set(semua.map(h => h.href));
  const dari = (simpan || []).filter(h => boleh.has(h));
  const xs = dari.length ? dari : bawaan.flatMap(g => g.halaman.map(h => h.href));
  return [...new Set(xs)].slice(0, MAKS_PINTASAN);
}
/** Pindahkan butir i ke atas (-1) atau ke bawah (+1); di luar batas = tetap. */
export function geserPintasan(xs = [], i, arah){
  const j = i + arah;
  if (i < 0 || i >= xs.length || j < 0 || j >= xs.length) return [...xs];
  const ys = [...xs]; [ys[i], ys[j]] = [ys[j], ys[i]]; return ys;
}

// ---------- Kecepatan (pemilik 2026-12-02): simpanan terakhir Tugas saya dan Pekan ini ----------
export const AWALAN_SIMPANAN = 'rk-simpan:', UMUR_SIMPANAN = 12 * 3600e3;
/** Simpanan terakhir milik dosenId bila belum kedaluwarsa; null bila tidak ada/rusak/penyimpanan diblokir. */
export function bacaSimpanan(st, dosenId, kini = Date.now()){
  try {
    const x = JSON.parse(st.getItem(AWALAN_SIMPANAN + dosenId) || 'null');
    return x && x.t && kini - x.t <= UMUR_SIMPANAN && Array.isArray(x.tugas) ? x : null;
  } catch { return null; }
}
export function tulisSimpanan(st, dosenId, isi, kini = Date.now()){
  try { st.setItem(AWALAN_SIMPANAN + dosenId, JSON.stringify({ t: kini, ...isi })); } catch { /* penuh/diblokir: lewati */ }
}
/** Hapus semua simpanan ruang kerja (saat keluar akun, supaya tidak tertinggal di komputer bersama). */
export function hapusSimpanan(st){
  try { for (let i = st.length - 1; i >= 0; i--) { const k = st.key(i); if (k && k.startsWith(AWALAN_SIMPANAN)) st.removeItem(k); } } catch { /* abaikan */ }
}
/** Hari ini sampai Minggu (WIB) untuk muatPekanSaya. */
export function rentangPekan(kini = new Date()){
  const dari = hariIniWib(kini), h = new Date(dari + 'T00:00:00Z').getUTCDay();
  return { dari, sampai: new Date(Date.parse(dari + 'T00:00:00Z') + (h === 0 ? 0 : 7 - h) * 864e5).toISOString().slice(0, 10) };
}
