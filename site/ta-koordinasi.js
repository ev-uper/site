// Email koordinasi jadwal seminar/sidang TA (pemilik 2026-12-03, patch 251): Koordinator TA atau admin mengirim ke mahasiswa,
// tembusan ke pembimbing dan penguji DTPS. Isi: slot bersama (semua dosen kosong) dulu, lalu waktu luang tiap dosen, 7 hari kerja
// ke depan. "Luang" = jam kuliah (jadwal_slot) yang tidak terisi berhalangan, mengajar, rapat, atau seminar/sidang TA lain
// (cari_waktu_rapat + sibukSidang, sama dengan Periksa jadwal dosen). Fungsi murni; dipakai ta-jadwal-isi.js dan diuji.
import { CELAH_SAMBUNG, petaSibuk } from './cari-waktu.js?v=35fd65b4';

export const HARI_KOORDINASI = 7;   // hari kerja ke depan (pemilik 2026-12-03)
const menit = s => { const m = /^(\d{1,2})[:.](\d{2})/.exec(String(s || '')); return m ? +m[1] * 60 + +m[2] : null; };
const jam = n => `${String(Math.floor(n / 60)).padStart(2, '0')}.${String(n % 60).padStart(2, '0')}`;
const tglPanjang = t => new Date(t + 'T00:00:00Z').toLocaleDateString('id-ID', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** n hari kerja sesudah `dari` ('YYYY-MM-DD'); hari = hari kuliah 1..7 (Senin=1), kosong = Senin–Jumat. */
export function hariKerjaBerikut(dari, n = HARI_KOORDINASI, hari = []){
  const boleh = hari.length ? hari : [1, 2, 3, 4, 5], out = [];
  for (let t = Date.parse(dari + 'T00:00:00Z') + 864e5, k = 0; out.length < n && k < 60; t += 864e5, k++) {
    const d = new Date(t);
    if (boleh.includes(d.getUTCDay() || 7)) out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

/**
 * Waktu luang satu dosen: per tanggal, rentang jam kuliah yang kosong (slot bersambung digabung).
 * sibuk = [{tanggal, slot_id, dosen: [id]}] (dengan nama dosen; pengatur jadwal). -> [{tanggal, rentang: [{mulai, selesai}]}]
 */
export function luangDosen({ tanggal = [], slot = [], sibuk = [], dosenId }){
  const ss = [...slot].map(s => ({ ...s, a: menit(s.mulai), b: menit(s.selesai) })).filter(s => s.a != null && s.b != null).sort((x, y) => x.a - y.a);
  const peta = petaSibuk(sibuk);
  return tanggal.map(t => {
    const rentang = [];
    for (const s of ss) {
      if ((peta.get(`${t}|${s.id}`)?.dosen || []).includes(dosenId)) continue;
      const akhir = rentang.at(-1);
      if (akhir && s.a - akhir.b <= CELAH_SAMBUNG) akhir.b = Math.max(akhir.b, s.b);
      else rentang.push({ a: s.a, b: s.b });
    }
    return { tanggal: t, rentang: rentang.map(r => ({ mulai: jam(r.a), selesai: jam(r.b) })) };
  });
}

/**
 * Teks email (badan; sapaan dan tembusan ditambahkan apps-script).
 * p = { nama, tahap, judul }; dosen = [{ id, nama, peran }]; luar = ['Nama (peran)']; bersama = usulanWaktu yang n = 0;
 * luang = Map id -> luangDosen(); belum = nama dosen yang belum mengisi jadwal berhalangan; catatan = teks pengirim (boleh kosong).
 */
export function teksKoordinasi({ p, dosen = [], luar = [], tanggal = [], bersama = [], luang = new Map(), durasi = 90, belum = [], catatan = '' }){
  const rentangTgl = tanggal.length ? `${tglPanjang(tanggal[0])} s.d. ${tglPanjang(tanggal.at(-1))}` : '';
  const L = [];
  L.push(`Silakan berkoordinasi dengan pembimbing dan penguji untuk menyepakati waktu ${p.tahap.toLowerCase()} Anda`
    + (p.judul ? ` ("${p.judul}")` : '') + '. Setelah waktu disepakati, sampaikan kepada admin prodi; jadwal dan ruang ditetapkan admin.');
  L.push('', 'Dosen:');
  dosen.forEach(d => L.push(`- ${d.peran}: ${d.nama}`));
  luar.forEach(x => L.push(`- ${x} — dari luar prodi; waktunya tidak tercatat di situs, hubungi langsung`));
  L.push('', `Waktu di bawah ini dari jadwal yang tercatat di situs prodi untuk ${tanggal.length} hari kerja ke depan (${rentangTgl}): jam kuliah yang`
    + ' tidak terisi jadwal berhalangan, mengajar, rapat, atau seminar/sidang TA lain. Waktu ini belum dipesan; tetap konfirmasi ke dosen.');
  L.push('', `A. Waktu ketika semua dosen di atas kosong (${durasi} menit):`);
  if (bersama.length) bersama.forEach(u => L.push(`- ${tglPanjang(u.tanggal)}, ${u.mulai.replace(':', '.')}–${u.selesai.replace(':', '.')}`));
  else L.push('- Tidak ada waktu yang sama-sama kosong; gunakan waktu luang tiap dosen di bawah.');
  L.push('', 'B. Waktu luang tiap dosen:');
  for (const d of dosen) {
    L.push(`${d.nama} (${d.peran})`);
    for (const h of luang.get(d.id) || []) {
      L.push(`  ${tglPanjang(h.tanggal)}: ${h.rentang.length ? h.rentang.map(r => `${r.mulai}–${r.selesai}`).join(', ') : 'penuh'}`);
    }
  }
  if (belum.length) L.push('', `Belum mengisi jadwal berhalangan di situs, jadi waktunya perlu dikonfirmasi langsung: ${belum.join(', ')}.`);
  const c = String(catatan || '').trim();
  if (c) L.push('', 'Catatan:', c);
  return L.join('\n');
}
