// Daftar mahasiswa TA (pemilik 2026-12-03): mahasiswa yang pembimbing TA-nya sudah disahkan (pengajuan penetapan_pembimbing
// disetujui, 110/229), tahapan seminar/sidangnya, dan siapa yang ditunggu. Muncul di tiap semester sejak disahkan sampai
// lulus sidang akhir ("aktif di semester itu", pilihan pemilik 2026-12-03). Fungsi murni untuk mahasiswa-ta.html dan uji.
import { semesterTA, pengujiLengkap, HASIL_TA, tglIndo } from './pengajuan-mhs.js?v=a1351d4d';

export const TAHAP_UJI = [['seminar_proposal', 'Seminar proposal'], ['seminar_kemajuan', 'Seminar kemajuan'], ['sidang_akhir', 'Sidang akhir']];
const LULUS = h => h === 'lulus' || h === 'lulus_revisi';
const kunciNim = n => String(n || '').trim().toUpperCase();
const lebihBaru = (a, b) => String(a.diperbarui || a.dibuat || '').localeCompare(String(b.diperbarui || b.dibuat || '')) || (a.id || 0) - (b.id || 0);

/** Urutan semester {ts, sm} sebagai bilangan (Genap sesudah Ganjil pada TS yang sama). */
export const urutSemester = s => s ? s.ts * 2 + (s.sm === 'Genap' ? 1 : 0) : null;
export const dariUrut = n => ({ ts: Math.floor(n / 2), sm: n % 2 ? 'Genap' : 'Ganjil' });

/**
 * Keadaan satu tahap. p = pengajuan tahap itu (terbaru; boleh null), j = baris jadwal_ta tahap itu (boleh null).
 * { kode, label, siapa } — kode: belum | draf | dikembalikan | pembimbing | penguji | jadwal | terjadwal | ditunda | selesai | mengulang
 * | ditolak | batal. siapa = yang ditunggu: 'mahasiswa' | 'pembimbing' | 'koordinator_ta' | 'admin' | null.
 */
export function keadaanTahap(p, j){
  if (j && j.status === 'selesai') return j.hasil === 'mengulang' ? { kode: 'mengulang', label: 'Mengulang', siapa: 'mahasiswa' }
    : { kode: 'selesai', label: HASIL_TA[j.hasil] || 'Selesai', siapa: null };
  if (p) {
    if (p.status === 'draf') return { kode: 'draf', label: 'Draf mahasiswa (belum dikirim)', siapa: 'mahasiswa' };
    if (p.status === 'dikembalikan') return { kode: 'dikembalikan', label: 'Dikembalikan ke mahasiswa', siapa: 'mahasiswa' };
    if (p.status === 'pembimbing') return { kode: 'pembimbing', label: 'Menunggu pembimbing menyatakan layak maju', siapa: 'pembimbing' };
    if (p.status === 'admin') return pengujiLengkap(p) ? { kode: 'jadwal', label: 'Layak maju; menunggu jadwal dan ruang (admin)', siapa: 'admin' }
      : { kode: 'penguji', label: 'Layak maju; menunggu penguji (Koordinator TA)', siapa: 'koordinator_ta' };
    if (p.status === 'ditolak') return { kode: 'ditolak', label: 'Ditolak', siapa: null };
    if (p.status === 'dibatalkan') return { kode: 'batal', label: 'Dibatalkan', siapa: null };
  }
  if (j && j.status === 'ditunda') return { kode: 'ditunda', label: 'Ditunda', siapa: 'admin' };
  if (j && j.status === 'batal') return { kode: 'batal', label: 'Jadwal batal', siapa: null };
  if (j) return { kode: 'terjadwal', label: `Terjadwal ${tglIndo(j.tanggal)}${j.jam ? ', ' + j.jam : ''}${j.ruang ? ' · ' + j.ruang : j.tautan_daring ? ' · daring' : ''}`,
    siapa: null };
  return { kode: 'belum', label: 'Belum', siapa: null };
}

/**
 * Satu baris per mahasiswa terdaftar TA. pengajuan = pengajuan TA [{id, nim, nama, status, data, pembimbing_id, dibuat, diperbarui,
 * ta_penguji, ta_penguji_luar, pengajuan_riwayat: [{status, waktu}]}]; jadwal = jadwal_ta [{pengajuan_id, nim, tahap, tanggal, status, hasil, ...}].
 * Hasil [{nim, nama, judul, kk, pembimbing_id, pembimbing_2, pembimbing_2_lain, disahkan, lulus, tahap: {kode: {p, j, keadaan}},
 *   sekarang: {tahap, label, keadaan}, penetapan}] urut nama.
 */
export function daftarTA(pengajuan = [], jadwal = []){
  const ta = pengajuan.filter(p => p.jenis === 'ta' || p.jenis === undefined);
  const penetapan = new Map();
  for (const p of ta) {
    if (p.data?.tahap_ta !== 'penetapan_pembimbing' || p.status !== 'disetujui') continue;
    const k = kunciNim(p.nim), x = penetapan.get(k);
    if (!x || lebihBaru(p, x) > 0) penetapan.set(k, p);
  }
  const out = [];
  for (const [k, pen] of penetapan) {
    // Disahkan = riwayat 'disetujui' pertama (ganti pembimbing kemudian tidak menggeser semester mulai).
    const sah = (pen.pengajuan_riwayat || []).filter(r => r.status === 'disetujui').map(r => r.waktu).filter(Boolean).sort()[0]
      || pen.diperbarui || pen.dibuat;
    const tahap = {};
    for (const [t] of TAHAP_UJI) {
      const ps = ta.filter(p => kunciNim(p.nim) === k && p.data?.tahap_ta === t).sort(lebihBaru);
      const p = ps.at(-1) || null;
      const js = jadwal.filter(j => j.tahap === t && (p ? j.pengajuan_id === p.id : false));
      // Jadwal tanpa pengajuan (dicatat admin di Data prodi) atau dari pengajuan lama: dicocokkan lewat NIM, yang terakhir.
      const lain = jadwal.filter(j => j.tahap === t && kunciNim(j.nim) === k && j.status !== 'batal')
        .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)) || (a.id || 0) - (b.id || 0));
      const j = js[0] || (p && ['draf', 'dikembalikan', 'pembimbing', 'admin'].includes(p.status) ? null : lain.at(-1)) || null;
      tahap[t] = { p, j, keadaan: keadaanTahap(p, j) };
    }
    const akhir = tahap.sidang_akhir.j;
    const lulus = akhir && akhir.status === 'selesai' && LULUS(akhir.hasil) ? akhir.tanggal : null;
    const aktif = [...TAHAP_UJI].reverse().find(([t]) => tahap[t].keadaan.kode !== 'belum');
    const sekarang = aktif ? { tahap: aktif[0], label: aktif[1], keadaan: tahap[aktif[0]].keadaan }
      : { tahap: null, label: 'Bimbingan', keadaan: { kode: 'belum', label: 'Belum mendaftar seminar proposal', siapa: 'mahasiswa' } };
    out.push({ nim: pen.nim, nama: pen.nama, judul: pen.data?.judul || '', kk: pen.data?.kk_ta || '', pembimbing_id: pen.pembimbing_id,
      pembimbing_2: pen.data?.pembimbing_2 || null, pembimbing_2_lain: pen.data?.pembimbing_2_lain || null, disahkan: sah, lulus, tahap, sekarang,
      penetapan: pen });
  }
  return out.sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id') || String(a.nim).localeCompare(String(b.nim)));
}

/** Aktif di semester s: disahkan pada atau sebelum s, dan belum lulus sidang akhir sebelum s (semester lulus masih tampil). */
export function aktifDi(baris, s){
  const a = urutSemester(semesterTA(String(baris.disahkan || ''))), x = urutSemester(s);
  if (a == null || x == null || a > x) return false;
  const l = baris.lulus ? urutSemester(semesterTA(String(baris.lulus))) : null;
  return l == null || l >= x;
}

/** Pilihan semester: dari semester disahkan paling awal sampai semester `kini`, terbaru dulu. [{ts, sm}] */
export function opsiSemester(baris, kini){
  const k = urutSemester(kini);
  const a = baris.map(b => urutSemester(semesterTA(String(b.disahkan || '')))).filter(n => n != null);
  const awal = Math.min(k, ...a);
  const out = [];
  for (let n = Math.max(k, ...a); n >= awal; n--) out.push(dariUrut(n));
  return out;
}

/** Ringkasan untuk kotak angka: jumlah menunggu per pihak di antara baris. */
export function ringkasTunggu(baris){
  const n = { pembimbing: 0, koordinator_ta: 0, admin: 0, terjadwal: 0, lulus: 0 };
  for (const b of baris) {
    for (const [t] of TAHAP_UJI) {
      const k = b.tahap[t].keadaan;
      if (k.siapa && k.siapa in n) n[k.siapa]++;
      if (k.kode === 'terjadwal') n.terjadwal++;
    }
    if (b.lulus) n.lulus++;
  }
  return n;
}
