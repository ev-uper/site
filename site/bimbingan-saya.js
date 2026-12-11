// Mahasiswa bimbingan saya (pemilik 2026-11-30: "mahasiswa yang kita bimbing, misalkan bimbingan TA saya atau KP saya"):
// TA dan KP yang dibimbing dosen yang masuk, dari bimbingan_saya() (instal-lengkap.sql). Fungsi murni untuk
// bimbingan-saya.html dan uji.

export const NAMA_TAHAP_TA = { penetapan_pembimbing: 'Pengajuan pembimbing', seminar_proposal: 'Seminar proposal',
  seminar_kemajuan: 'Seminar kemajuan', sidang_akhir: 'Sidang akhir' };
const STATUS_TA = { pembimbing: 'diperiksa pembimbing 1', admin: 'layak maju; menunggu penguji dan jadwal prodi', dikembalikan: 'dikembalikan ke mahasiswa' };

/** TA selesai = lulus sidang akhir. */
export const selesaiTA = x => x?.lulus === 'sidang_akhir';

/** Keadaan TA: { lulus: teks tahap terakhir yang lulus, jalan: pengajuan yang sedang diproses, perluSaya: menunggu pemeriksaan saya }. */
export function keadaanTA(x){
  // Tanpa catatan seminar lulus di jadwal_ta (mis. mahasiswa lama yang seminarnya belum dicatat): jangan ditulis "belum lulus".
  const lulus = x?.lulus ? `Lulus ${NAMA_TAHAP_TA[x.lulus].toLowerCase()}` : 'Belum ada seminar tercatat';
  const b = x?.berjalan;
  const jalan = b ? `${NAMA_TAHAP_TA[b.tahap] || 'Pengajuan TA'}: ${STATUS_TA[b.status] || b.status}` : '';
  return { lulus, jalan, perluSaya: !!b && b.status === 'pembimbing' && Number(x.peran) === 1 };
}

/** Keadaan KP dalam kata-kata; perluSaya = laporan selesai menunggu pemeriksaan pembimbing. */
export function keadaanKP(x){
  if (x?.selesai) return { teks: 'Selesai (laporan disahkan)', perluSaya: false };
  if (x?.tahap === 'selesai') return { teks: { pembimbing: 'Laporan selesai: menunggu pemeriksaan Anda', admin: 'Laporan selesai: diperiksa koordinator KP/admin',
    dikembalikan: 'Laporan selesai: dikembalikan ke mahasiswa' }[x.status] || 'Laporan selesai', perluSaya: x.status === 'pembimbing' };
  return { teks: { admin: 'Pengajuan: diperiksa koordinator KP/admin', dikembalikan: 'Pengajuan: dikembalikan ke mahasiswa',
    disetujui: 'KP berjalan', pembimbing: 'Pengajuan: diperiksa pembimbing' }[x?.status] || x?.status || '', perluSaya: false };
}

/** Ringkasan: TA dan KP aktif (belum selesai), dan yang perlu tindakan saya (catatan bimbingan menunggu, pengajuan/laporan menunggu). */
export function ringkasBimbingan(d){
  const ta = (d?.ta || []).filter(x => !selesaiTA(x)), kp = (d?.kp || []).filter(x => !x.selesai);
  const perlu = ta.filter(x => Number(x.menunggu) > 0 || keadaanTA(x).perluSaya).length + kp.filter(x => keadaanKP(x).perluSaya).length;
  return { ta: ta.length, kp: kp.length, perlu, taSelesai: (d?.ta || []).length - ta.length, kpSelesai: (d?.kp || []).length - kp.length };
}
