// Berkas yudisium per periode (instal-lengkap.sql, pemilik 2026-12-03): rekap kelengkapan per mahasiswa,
// CSV/Excel untuk fakultas, dan id folder Google Drive fakultas. Fungsi murni (diuji tests/js/yudisium.test.mjs).
import { kelengkapanYudisium, BERKAS_YUDISIUM_BAWAAN } from './pengajuan-mhs.js?v=a1351d4d';

/** id folder dari tautan Google Drive (sama dengan yudisium_folder_id di SQL); '' bila bukan tautan folder. */
export function folderIdDrive(url){
  const s = String(url || '').trim();
  if (!/^https:\/\/drive\.google\.com\/drive\/(u\/[0-9]+\/)?folders\/[A-Za-z0-9_-]{10,}([/?#]\S*)?$/.test(s)) return '';
  return s.match(/folders\/([A-Za-z0-9_-]{10,})/)[1];
}

/** Periode yang dipilih pengajuan (data.periode_id disimpan sebagai angka atau teks). */
export const periodePengajuan = p => (p?.data?.periode_id == null || p.data.periode_id === '' ? null : Number(p.data.periode_id));

/** Satu baris rekap per pengajuan yudisium: status per butir dan ringkasannya. */
export function rekapYudisium(xs = [], daftar = BERKAS_YUDISIUM_BAWAAN){
  return xs.map(p => {
    const berkas = (p.pengajuan_berkas || p.berkas || []).filter(b => b.url !== null);
    const k = kelengkapanYudisium(daftar, berkas);
    return { id: p.id, nim: p.nim, nama: p.nama, email: p.email, status: p.status, periode_id: periodePengajuan(p),
      butir: k.butir, wajib: k.wajib, benar: k.benar, menunggu: k.menunggu, ditolak: k.ditolak,
      lengkap: k.wajib > 0 && k.benar === k.wajib,
      belum: k.butir.filter(b => b.wajib && b.status !== 'benar').map(b => b.label) };
  }).sort((a, b) => String(a.nim).localeCompare(String(b.nim)));
}

/** Form Pendaftaran Yudisium bisa dibuat (259; sama dengan yud_form_boleh_simpan di SQL): isian + spesimen mahasiswa ada,
 *  semua butir wajib lain benar, dan form penghapusan MK (bila diajukan) benar. ada = sudah ada PDF form pendaftaran. */
export function formDaftarSiap(r, d = {}){
  const st = k => r?.butir?.find(b => b.kode === k)?.status;
  const ada = !!r?.butir?.find(b => b.kode === 'yud_form_pendaftaran')?.berkas?.length;
  if (!d.form || !d.ttd_mhs) return { siap: false, ada, alasan: 'Menunggu mahasiswa mengisi form pendaftaran dan spesimen tanda tangan.' };
  const kurang = (r?.butir || []).filter(b => b.wajib && b.kode !== 'yud_form_pendaftaran' && b.status !== 'benar');
  if (kurang.length) return { siap: false, ada, alasan: `Form pendaftaran dibuat sesudah ${kurang.length} berkas wajib lain benar.` };
  if (d.hapus_mk && st('yud_hapus_mk') !== 'benar') return { siap: false, ada, alasan: 'Menunggu form penghapusan MK benar.' };
  if (!d.foto_hardcopy) return { siap: false, ada, alasan: 'Menunggu admin mencentang "Foto hard copy diterima".' };   // 260
  return { siap: true, ada, alasan: '' };
}

/** Saringan tampilan admin. */
export const SARING_YUD = [['', 'Semua'], ['menunggu', 'Ada berkas menunggu diperiksa'], ['ditolak', 'Ada berkas ditolak'],
  ['belum', 'Belum lengkap'], ['lengkap', 'Lengkap']];
export function saringYudisium(rows, k){
  if (k === 'menunggu') return rows.filter(r => r.menunggu > 0);
  if (k === 'ditolak') return rows.filter(r => r.ditolak.length);
  if (k === 'belum') return rows.filter(r => !r.lengkap);
  if (k === 'lengkap') return rows.filter(r => r.lengkap);
  return rows;
}

const TEKS_STATUS = { benar: 'benar', menunggu: 'menunggu diperiksa', ditolak: 'ditolak', belum: 'belum ada' };

/** Lembar kelengkapan (Excel/CSV): satu baris per mahasiswa, satu kolom per butir wajib. */
export function lembarKelengkapan(rows, daftar = BERKAS_YUDISIUM_BAWAAN){
  const wajib = daftar.filter(d => d.wajib);
  const kepala = ['No', 'NIM', 'Nama', 'Kelengkapan', 'Berkas wajib benar', 'Belum benar', ...wajib.map(d => d.label)];
  return [kepala, ...rows.map((r, i) => [i + 1, r.nim, r.nama, r.lengkap ? 'Lengkap' : 'Belum lengkap', `${r.benar}/${r.wajib}`,
    r.belum.join('; '), ...wajib.map(d => TEKS_STATUS[r.butir.find(b => b.kode === d.kode)?.status] || 'belum ada')])];
}

/** CSV (pemisah koma, UTF-8 dengan BOM agar Excel membaca huruf dengan benar). */
export function csvDari(baris){
  const sel = v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return '﻿' + baris.map(b => b.map(sel).join(',')).join('\r\n') + '\r\n';
}

/** Nama berkas di folder fakultas (258, sama dengan Apps Script namaBerkasYud_): <Label>_<Nama Lengkap>_<NIM>.<ext>. */
export { namaBerkasYudisium as namaSalinan } from './pengajuan-mhs.js?v=a1351d4d';
