// Saran bukti dari Ruang kerja (pemilik 2026-11-29, "kerjakan nomor 1" setelah pemeriksaan kesiapan LKPS): unsur yang buktinya
// sudah tersedia sebagai halaman Ruang kerja. Panel Kelola bukti (panel-bukti.js) menampilkan tombol "Tautkan" untuk saran yang
// belum tertaut pada unsur itu; tautan disimpan sebagai bukti URL biasa (butir_bukti), asesor membukanya lewat akses asesor.
// Hanya halaman yang benar-benar memuat datanya (tabel sumber di komentar); admin tetap memutuskan apakah isinya sudah layak.
export const BUKTI_SISTEM = [
  { butir: 13, unsur: 9, judul: 'Capaian CPL per angkatan dan per mata kuliah (Ruang kerja)', href: 'monitoring.html#cpl' },              // cpl_ringkasan
  { butir: 16, unsur: 5, judul: 'Pantauan semester: jurnal dibandingkan jadwal dan RPS (Ruang kerja)', href: 'pantauan-semester.html' },   // kelas_pertemuan, mk_rps
  { butir: 16, unsur: 6, judul: 'Evaluasi pembelajaran: EDOM dan catatan metode (Ruang kerja)', href: 'evaluasi-pembelajaran.html' },     // evaluasi_mk
  { butir: 16, unsur: 7, judul: 'Evaluasi pembelajaran: perlu tindak lanjut (Ruang kerja)', href: 'evaluasi-pembelajaran.html' },          // evaluasi_mk
  { butir: 16, unsur: 8, judul: 'Laporan akhir semester yang disahkan (Ruang kerja)', href: 'pantauan-semester.html#arsip' },             // laporan_semester
  { butir: 53, unsur: 7, judul: 'Standar SPMI (Ruang kerja, Siklus mutu PPEPP)', href: 'siklus-ppepp.html' },                            // spmi_standar
  { butir: 54, unsur: 1, judul: 'Target IKU dan IKT (Ruang kerja, Pemantauan kinerja)', href: 'monitoring.html#iku' },                    // lkps_target_kinerja
  { butir: 54, unsur: 4, judul: 'Pengukuran capaian IKU dan IKT (Ruang kerja, Pemantauan kinerja)', href: 'monitoring.html#iku' },        // lkps_target_kinerja
  { butir: 55, unsur: 1, judul: 'Target IKU dan IKT (Ruang kerja, Pemantauan kinerja)', href: 'monitoring.html#iku' },                    // lkps_target_kinerja
  { butir: 55, unsur: 2, judul: 'Capaian standar SPMI per siklus PPEPP (Ruang kerja)', href: 'siklus-ppepp.html' },                      // spmi_capaian
  { butir: 55, unsur: 3, judul: 'Temuan AMI dan tindak lanjut (Ruang kerja, Pemantauan kinerja)', href: 'monitoring.html#temuan' },       // ami_temuan
  { butir: 57, unsur: 3, judul: 'Daftar survei kepuasan per kelompok dan periode (Ruang kerja, Kelola survei kepuasan)', href: 'kelola-survei.html' }, // survei
  { butir: 57, unsur: 7, judul: 'Hasil survei kepuasan yang diterbitkan (halaman publik)', href: 'hasil-survei.html' },                    // survei rekap terbit
];

/** Alamat lengkap halaman saran dari alamat halaman saat ini (situs bisa pindah domain: tidak ada alamat mutlak di kode). */
export const urlSaran = (href, dasar) => new URL(href, dasar).href;

/**
 * Saran yang belum tertaut untuk satu butir. bukti = buktiButir(no, …) [{unsur, url}], dasar = alamat halaman saat ini.
 * Tertaut = ada bukti dengan unsur dan alamat (tanpa #jangkar) yang sama.
 */
export function saranBelum(no, bukti = [], dasar){
  const tanpaJangkar = u => String(u || '').split('#')[0];
  return BUKTI_SISTEM.map((s, i) => ({ ...s, i, url: urlSaran(s.href, dasar) }))
    .filter(s => s.butir === +no && !bukti.some(b => +b.unsur === s.unsur && tanpaJangkar(b.url) === tanpaJangkar(s.url)));
}

/** Bukti berupa halaman situs sendiri (asal alamat sama dengan halaman saat ini): bukan berkas Drive, cukup dilepas. */
export function halamanSitus(url, dasar){
  try { return !!url && new URL(url).origin === new URL(dasar).origin; } catch { return false; }
}
