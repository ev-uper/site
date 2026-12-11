// Seminar KP (instal-lengkap.sql, pemilik 2026-12-01). Logika murni: dipakai pengajuan-mahasiswa.html (kartu KP),
// pengajuan.html (tautan mahasiswa), dan tugas-saya.js; diuji tests/js/seminar_kp.test.mjs.
// Aturan sama dengan SQL: kp_nilai_lengkap, kp_nilai_akhir, kp_periksa_seminar.

// Aspek penilaian, Pedoman KP UPer Lampiran 7 (pembimbing instansi) dan Lampiran 8 (pembimbing program studi).
export const ASPEK_INSTANSI = [
  ['b2', 'b-2', 'Membuat keputusan berdasarkan penalaran etis dan budaya'],
  ['c2', 'c-2', 'Menyampaikan presentasi secara efektif'],
  ['c3', 'c-3', 'Mendiskusikan gagasan secara efektif dan berargumen secara logis'],
  ['d1', 'd-1', 'Mengidentifikasi isu pokok dalam sebuah permasalahan'],
  ['d5', 'd-5', 'Berargumentasi secara efektif'],
  ['f2', 'f-2', 'Bekerja sama dengan orang lain']];
export const ASPEK_PRODI = [
  ['b2', 'b-2', 'Membuat keputusan berdasarkan penalaran etis dan budaya akademik'],
  ['c1', 'c-1', 'Menyusun laporan tertulis dengan jelas'],
  ['c2', 'c-2', 'Menyampaikan presentasi secara efektif'],
  ['d1', 'd-1', 'Mengidentifikasi isu pokok dalam sebuah permasalahan'],
  ['d5', 'd-5', 'Berargumentasi secara efektif'],
  ['f1', 'f-1', 'Bekerja secara mandiri']];
export const BOBOT_INSTANSI = 70;   // bawaan bila pengaturan kp_bobot_instansi tidak terbaca (pemilik 2026-11-30)

const sah = x => typeof x === 'number' && Number.isFinite(x) && x >= 1 && x <= 100 && Math.round(x * 100) / 100 === x;
/** Tepat enam aspek yang diminta, masing-masing 1–100 (dua desimal). */
export const nilaiLengkap = (n, aspek) => !!n && typeof n === 'object' && Object.keys(n).length === aspek.length
  && aspek.every(([k]) => sah(n[k]));
const rerata = n => Object.values(n).reduce((a, b) => a + b, 0) / Object.values(n).length;
/** Nilai akhir = bobot% rerata instansi + (100 - bobot)% rerata prodi, dua desimal; null bila belum lengkap. */
export function nilaiAkhir(s, bobot = BOBOT_INSTANSI){
  if (!s || !nilaiLengkap(s.nilai_instansi, ASPEK_INSTANSI) || !nilaiLengkap(s.nilai_prodi, ASPEK_PRODI)) return null;
  return Math.round((bobot / 100 * rerata(s.nilai_instansi) + (100 - bobot) / 100 * rerata(s.nilai_prodi)) * 100) / 100;
}
/** Isian per aspek {kunci: teks} -> { nilai } (null = semua kosong, tidak diubah) atau { galat }. Koma desimal diterima. */
export function bacaNilai(isi, aspek, label){
  const xs = aspek.map(([k]) => [k, String(isi?.[k] ?? '').trim().replace(',', '.')]);
  if (xs.every(([, v]) => v === '')) return { nilai: null };
  const n = {};
  for (const [k, v] of xs) {
    const x = Number(v);
    if (v === '' || !sah(x)) return { galat: `${label}: isi keenam aspek dengan angka 1–100.` };
    n[k] = x;
  }
  return { nilai: n };
}

/** Seminar berlaku untuk KP ini? (tahap selesai, bukan susulan, tidak dikecualikan; sama dengan kp_periksa_seminar) */
export const seminarBerlaku = (p, s) => p?.jenis === 'kp' && p.tahap === 'selesai' && p.data?.susulan !== 'selesai'
  && p.susulan !== 'selesai' && !s?.dikecualikan;

/**
 * Langkah seminar yang belum selesai, urut; [] = lengkap (siap disahkan). Hanya untuk status admin (sesudah pembimbing
 * menyetujui daftar seminar). pembimbing: true = menunggu tindakan pembimbing/koordinator; false = menunggu mahasiswa/waktu.
 * p = pengajuan {jenis, tahap, status, data}, s = baris kp_seminar atau undefined, hariIni 'YYYY-MM-DD' (WIB).
 */
export function kurangSeminar(p, s, hariIni){
  if (!seminarBerlaku(p, s) || p.status !== 'admin') return [];
  if (!s?.tanggal) return [{ kode: 'jadwal', label: 'Jadwalkan seminar', pembimbing: true }];
  const out = [];
  if (!s.terlaksana) {
    out.push(s.tanggal > hariIni ? { kode: 'tunggu', label: 'Menunggu hari seminar', pembimbing: false }
      : { kode: 'hasil', label: 'Isi berita acara dan nilai seminar', pembimbing: true });
    return out;
  }
  if (!nilaiLengkap(s.nilai_prodi, ASPEK_PRODI)) out.push({ kode: 'nilai_prodi', label: 'Isi nilai pembimbing prodi', pembimbing: true });
  if (!nilaiLengkap(s.nilai_instansi, ASPEK_INSTANSI)) out.push({ kode: 'nilai_instansi', label: 'Ketik nilai pembimbing instansi', pembimbing: true });
  if (s.final_status === 'menunggu') out.push({ kode: 'final', label: 'Periksa laporan final', pembimbing: true });
  else if (s.final_status !== 'disetujui') out.push({ kode: 'final_mhs', label: s.final_status === 'revisi'
    ? 'Menunggu revisi laporan final' : 'Menunggu laporan final mahasiswa', pembimbing: false });
  return out;
}

/** Tugas Ruang kerja: KP bimbingan saya yang seminarnya menunggu tindakan saya. seminar = baris kp_seminar (null = patch belum ada). */
export function tugasSeminarKP(pengajuan, seminar, dosenId, hariIni){
  if (!seminar) return null;
  const xs = (pengajuan || []).filter(p => p.jenis === 'kp' && p.pembimbing_id === dosenId)
    .map(p => ({ p, k: kurangSeminar(p, seminar.find(x => x.pengajuan_id === p.id), hariIni).filter(x => x.pembimbing) }))
    .filter(x => x.k.length);
  if (!xs.length) return null;
  return { jenis: 'seminar_kp', judul: `Seminar KP: ${xs.length} mahasiswa menunggu tindakan Anda`,
    rinci: xs.slice(0, 3).map(x => `${x.p.nama} (${x.k[0].label.toLowerCase()})`).join(', ') + (xs.length > 3 ? ', …' : ''),
    href: 'pengajuan-mahasiswa.html' };
}
