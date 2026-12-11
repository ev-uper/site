// Koordinator prodi (instal-lengkap.sql, pemilik 2026-11-17): jabatan dan wewenang per bidang di sisi tampilan.
// Aturan sebenarnya di basis data (boleh_pengajuan, boleh_tabel); di sini hanya untuk menampilkan tombol dan menu yang tepat.

export const JABATAN = [['koordinator_ta', 'Koordinator TA'], ['koordinator_kp', 'Koordinator KP/Magang'],
  ['pembina_kemahasiswaan', 'Pembina kemahasiswaan'], ['kepala_lab', 'Kepala laboratorium'], ['gkm', 'Gugus kendali mutu (GKM)'],
  // instal-lengkap.sql (pemilik 2026-11-17): jabatan saja dulu, tanpa wewenang tambahan.
  ['koordinator_capstone', 'Koordinator capstone design'],
  // instal-lengkap.sql (pemilik 2026-11-18): memeriksa dan mengesahkan RPS (tahap 2), nama di lembar pengesahan.
  ['kaprodi', 'Ketua Program Studi (Kaprodi)'],
  // instal-lengkap.sql (pemilik 2026-11-19): menetapkan RPS setelah disahkan Kaprodi; nama di kolom Dekan lembar pengesahan.
  ['dekan', 'Dekan']];
export const labelJabatan = j => (JABATAN.find(x => x[0] === j) || [, j])[1];

// Jenis pengajuan mahasiswa -> jabatan yang menggantikan admin (surat: admin saja).
const PENGAJUAN = { ta: 'koordinator_ta', kp: 'koordinator_kp', lomba: 'pembina_kemahasiswaan', luaran: 'pembina_kemahasiswaan',
  kabar: 'pembina_kemahasiswaan',   // 144: kabar kegiatan dari mahasiswa
  cuti: 'kaprodi', undur_diri: 'kaprodi' };   // 231: Kaprodi aktif (boleh_pengajuan); menyetujui dijaga trigger layanan_akademik_jaga
// Tab Data prodi per jabatan (boleh_tabel di basis data).
export const TAB_KOORDINATOR = { koordinator_ta: ['jadwal_ta'], pembina_kemahasiswaan: ['prestasi', 'publikasi', 'luaran'],
  // GKM (instal-lengkap.sql): tab mutu Data prodi.
  gkm: ['dokumen', 'spmi', 'standar', 'revisi', 'temuan', 'target', 'kepuasan', 'agenda'],
  // Agenda tugas berjadwal (191, pemilik 2026-11-27).
  kaprodi: ['agenda'] };

const hariIni = (kini = new Date()) => kini.toISOString().slice(0, 10);
// Penugasan yang berlaku pada tanggal itu (mulai <= hari ini <= selesai, selesai kosong = tanpa batas).
export const aktifPada = (rows, kini = new Date()) =>
  (rows || []).filter(k => k.mulai && k.mulai <= hariIni(kini) && (!k.selesai || k.selesai >= hariIni(kini)));

export const punya = (s, j) => (s?.koordinator || []).includes(j);
// Modul mutu dan akreditasi (98): admin atau GKM aktif.
export const bolehMutu = s => s?.peran === 'admin' || punya(s, 'gkm');
// Sebutan peran (pemilik 2026-11-17, 2026-12-03): admin dosen = Pengelola prodi (tidak disebut bila ia Kaprodi: jabatannya
// yang tampil); admin bukan dosen = Admin prodi.
export const labelAdmin = s => s?.peran !== 'admin' ? '' : !(s.dtps || s.kategori) ? 'Admin prodi' : punya(s, 'kaprodi') ? '' : 'Pengelola prodi';
export const labelPeran = s => s?.peran === 'admin' && labelAdmin(s) ? labelAdmin(s)
  : (s?.koordinator || []).map(labelJabatan).join(', ') || (s?.peran === 'pimpinan' ? 'Pimpinan' : s?.peran === 'asesor' ? 'Asesor' : 'Dosen');
// Jabatan aktif seorang dosen (untuk halaman yang membaca dosen sendiri, tanpa pengguna() dari menu.js).
export async function jabatanSaya(sb, dosenId){
  if (!dosenId) return [];
  const r = await sb.from('koordinator').select('jabatan,laboratorium_id,mulai,selesai').eq('dosen_id', dosenId);
  return r.error ? [] : aktifPada(r.data).map(k => k.jabatan);
}
export const bolehPengajuan = (s, jenis) => s?.peran === 'admin' || (!!PENGAJUAN[jenis] && punya(s, PENGAJUAN[jenis]));
// null = semua tab (admin); Set kosong = tidak ada tab.
export const tabBoleh = s => s?.peran === 'admin' ? null
  : new Set(Object.entries(TAB_KOORDINATOR).filter(([j]) => punya(s, j)).flatMap(([, t]) => t));
