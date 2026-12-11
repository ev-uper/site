// Klaim insentif publikasi (instal-lengkap.sql, pemilik 2026-11-24). Logika murni untuk karya.html,
// insentif.html, dan Tugas saya; diuji di tests/js/insentif.test.mjs. Aturan sama dengan basis data (yang menentukan):
//   * satu klaim per publikasi, oleh salah satu penulisnya; hanya publikasi bertahun terbit = tahun berjalan (WIB);
//   * berkas wajib di bukti karya (266, pemilik 2026-12-04): artikel ('naskah'); bila pengklaim penulis korespondensi juga
//     bukti korespondensi. Bukti indeksasi, LoA/bukti terbit, surat pernyataan tidak wajib (tetap boleh diunggah).
//     Co-author (bukan korespondensi, mis. kerja sama dengan pihak luar) boleh mengklaim.
//   * status: diklaim -> (dikembalikan -> diklaim) -> siap -> diajukan -> disetujui | ditolak; disetujui -> cair.

import { urlDoi } from './tautan-publikasi.js?v=f518b06a';
import { kurangFormulir } from './insentif-formulir.js?v=0ae9ecd2';

// Semua jenis bukti insentif (urut tampil); yang wajib: wajibInsentif.
export const BERKAS_INSENTIF = [['naskah', 'Artikel (PDF)'], ['korespondensi', 'Bukti korespondensi'], ['indeksasi', 'Bukti indeksasi'],
  ['loa', 'LoA / bukti terbit'], ['pernyataan', 'Surat pernyataan']];
export const wajibInsentif = (koresp = false) => (koresp ? ['naskah', 'korespondensi'] : ['naskah']);
/** Pengklaim (dosenId) penulis korespondensi karya ini? karya.karya_penulis = [{dosen_id, korespondensi}]. */
export const korespPengklaim = (karya, dosenId) => !!dosenId && (karya?.karya_penulis || []).some(p => p.dosen_id === dosenId && p.korespondensi);
export const STATUS_INSENTIF = {
  diklaim: 'Diklaim, menunggu pemeriksaan prodi', dikembalikan: 'Dikembalikan, perlu diperbaiki', siap: 'Siap diajukan ke fakultas',
  diajukan: 'Diajukan ke fakultas', disetujui: 'Disetujui fakultas', ditolak: 'Ditolak fakultas', cair: 'Insentif cair',
};

/** Tahun berjalan menurut WIB (UTC+7), sama dengan basis data. */
export const tahunWIB = (kini = new Date()) => new Date(kini.getTime() + 7 * 3600e3).getUTCFullYear();

/** Berkas wajib yang belum ada di daftar bukti karya ([{jenis}]); urut sama dengan insentif_berkas_kurang (266). */
export const berkasKurang = (bukti = [], koresp = false) => wajibInsentif(koresp).filter(j => !bukti.some(b => b.jenis === j));
export const labelBerkas = j => (BERKAS_INSENTIF.find(b => b[0] === j) || [j, j])[1];

/**
 * Boleh mengklaim? karya {kategori, tahun, status}; sayaPenulis = pengguna ini penulis karya itu; klaim = baris
 * insentif_publikasi karya itu (atau null); sayaId = dosen.id pengguna. Hasil { boleh, alasan }.
 */
export function bolehKlaim(karya, { sayaPenulis, klaim = null, sayaId = null, kini = new Date() } = {}){
  if (!karya || karya.kategori !== 'publikasi') return { boleh: false, alasan: 'Insentif hanya untuk publikasi.' };
  if (+karya.tahun !== tahunWIB(kini)) return { boleh: false, alasan: `Insentif hanya untuk publikasi terbit tahun ${tahunWIB(kini)}.` };
  if (!sayaPenulis) return { boleh: false, alasan: 'Hanya penulis publikasi ini yang bisa mengklaim.' };
  if (karya.status === 'ditolak') return { boleh: false, alasan: 'Publikasi ini ditolak verifikasi; perbaiki dulu.' };
  if (klaim && klaim.pengklaim_id !== sayaId) return { boleh: false, alasan: 'Sudah diklaim penulis lain (satu klaim per publikasi).' };
  if (klaim && klaim.status !== 'dikembalikan') return { boleh: false, alasan: '' };
  return { boleh: true, alasan: '' };
}

/** Langkah berikut untuk pengklaim, satu kalimat (dipakai karya.html dan Tugas saya). */
export function langkahPengklaim(klaim, karya, bukti = []){
  if (!klaim) return '';
  const kurang = berkasKurang(bukti, korespPengklaim(karya, klaim.pengklaim_id)).map(labelBerkas);
  if (klaim.status === 'dikembalikan') return `Perbaiki sesuai catatan prodi${klaim.catatan ? ` ("${klaim.catatan}")` : ''}, lalu klik Klaim ulang.`;
  if (klaim.status === 'diklaim') return [kurang.length ? `Unggah ${kurang.join(', ')} di bukti karya.` : '',
    karya?.status !== 'terverifikasi' ? 'Menunggu verifikasi publikasi.' : '', !kurang.length && karya?.status === 'terverifikasi'
      ? 'Lengkap; menunggu pemeriksaan prodi.' : ''].filter(Boolean).join(' ');
  return '';
}

/**
 * Tugas saya. d = { saya: {id}, klaim: insentif_publikasi yang terbaca, karya: Map id -> {judul, status, karya_penulis}, bukti: Map karya_id -> [{jenis}],
 * pengelola: boolean (admin/Kaprodi aktif), ttd: Set id klaim bertanda tangan QR milik pengguna (272) }. Hasil [{ jenis, judul, rinci, href }].
 */
export function tugasInsentif(d){
  const out = [], milik = (d.klaim || []).filter(k => k.pengklaim_id === d.saya?.id);
  const kembali = milik.filter(k => k.status === 'dikembalikan');
  if (kembali.length) out.push({ jenis: 'insentif', judul: `Insentif publikasi: ${kembali.length} klaim dikembalikan prodi`,
    rinci: kembali.map(k => `${d.karya?.get(k.karya_id)?.judul || 'Publikasi'}${k.catatan ? `: ${k.catatan}` : ''}`).join('; ') + '.', href: 'insentif.html' });
  const kurangDi = k => berkasKurang(d.bukti?.get(k.karya_id) || [], korespPengklaim(d.karya?.get(k.karya_id), k.pengklaim_id));
  const kurang = milik.filter(k => k.status === 'diklaim' && kurangDi(k).length);
  if (kurang.length) out.push({ jenis: 'insentif', judul: `Insentif publikasi: berkas ${kurang.length} klaim belum lengkap`,
    rinci: kurang.map(k => `${d.karya?.get(k.karya_id)?.judul || 'Publikasi'} (kurang: ${kurangDi(k).map(labelBerkas).join(', ')})`)
      .join('; ') + '.', href: 'karya.html' });
  // 264: formulir pengajuan (lampiran memo) belum lengkap; hanya bila kolom formulir ada (patch 264 sudah dijalankan).
  const form = milik.filter(k => k.formulir && ['diklaim', 'dikembalikan', 'siap'].includes(k.status) && kurangFormulir(k.formulir).length);
  if (form.length) out.push({ jenis: 'insentif', judul: `Insentif publikasi: formulir ${form.length} klaim belum lengkap`,
    rinci: form.map(k => `${d.karya?.get(k.karya_id)?.judul || 'Publikasi'} (kurang: ${kurangFormulir(k.formulir).join(', ')})`).join('; ') + '.',
    href: 'insentif.html' });
  // 272 (pemilik 2026-12-08): klaim = tanda tangan QR. Klaim tanpa tanda tangan berlaku = dicabut karena isian diubah pemeriksa.
  // d.ttd = Set id klaim bertanda tangan berlaku milik pengguna ini; tidak ada (patch 272 belum dijalankan) = tanpa pengingat.
  if (d.ttd) {
    const belum = milik.filter(k => ['diklaim', 'dikembalikan', 'siap', 'diajukan'].includes(k.status) && !d.ttd.has(k.id));
    if (belum.length) out.push({ jenis: 'insentif', judul: `Insentif publikasi: tandatangani ulang formulir ${belum.length} klaim`,
      rinci: belum.map(k => d.karya?.get(k.karya_id)?.judul || 'Publikasi').join('; ')
        + '. Tanda tangan QR dicabut karena isian formulir diubah pemeriksa: periksa isiannya, lalu tombol Tandatangani ulang.',
      href: 'insentif.html' });
  }
  if (d.pengelola) {
    const periksa = (d.klaim || []).filter(k => k.status === 'diklaim');
    if (periksa.length) out.push({ jenis: 'insentif', judul: `Insentif publikasi: ${periksa.length} klaim menunggu pemeriksaan`,
      rinci: 'Periksa berkas dan verifikasi publikasinya, lalu tandai siap atau kembalikan.', href: 'insentif.html' });
  }
  return out;
}

/** Rekap Excel satu pengajuan ke fakultas (format umum; format fakultas menyusul). Baris pertama = judul kolom. */
export function barisExcel(klaim = [], karya = new Map(), bukti = new Map(), dosen = new Map()){
  const url = b => b.find(x => x)?.url || '';
  const kepala = ['No', 'Pengklaim', 'NIDN', 'Judul', 'Penulis', 'Jurnal/penerbit', 'Volume/Nomor/Halaman', 'Tahun', 'Indeksasi', 'DOI/URL',
    ...BERKAS_INSENTIF.map(b => b[1]), 'Status'];
  return [kepala, ...klaim.map((k, i) => {
    const p = karya.get(k.karya_id) || {}, bs = bukti.get(k.karya_id) || [], d = dosen.get(k.pengklaim_id) || {};
    return [i + 1, d.nama || '', d.nidn || '', p.judul || '', (p.penulis || []).join(', '), p.nama_terbitan || '',
      [p.volume && 'Vol. ' + p.volume, p.nomor && 'No. ' + p.nomor, p.halaman && 'hlm. ' + p.halaman].filter(Boolean).join(' '),
      p.tahun || '', p.indeksasi || '', urlDoi(p.doi) || p.url || '',
      ...BERKAS_INSENTIF.map(([j]) => url(bs.filter(b => b.jenis === j))), STATUS_INSENTIF[k.status] || k.status];
  })];
}
