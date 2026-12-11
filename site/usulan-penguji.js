// Usulan penguji seminar/sidang TA (pemilik 2026-11-17): judul TA dicocokkan dengan keahlian, publikasi, dan
// penelitian/PkM dosen memakai mesin "Cari calon pembimbing TA" (pembimbing.js), pembimbing dikeluarkan, dan beban
// menguji pada TS berjalan ditampilkan untuk pemerataan. Saran saja: penetapan tetap oleh admin.
import { cariPembimbing } from './pembimbing.js?v=b21b8053';

// TS berjalan (1 September s.d. 31 Agustus; ditulis tahun ujung), sama dengan sdgs-unduh.js tsBerjalan.
export const tsDari = tgl => { const m = String(tgl || '').match(/^(\d{4})-(\d{2})/); return m ? (+m[2] >= 9 ? +m[1] + 1 : +m[1]) : 0; };

// Beban menguji per NIDN pada TS `ts` dari baris jadwal_ta (yang tidak batal).
export function bebanUji(jadwal, ts){
  const out = new Map();
  for (const j of jadwal || []) {
    if (j.status === 'batal' || tsDari(j.tanggal) !== ts) continue;
    for (const n of j.penguji || []) out.set(n, (out.get(n) || 0) + 1);
  }
  return out;
}

// Usulan: [{nidn, nama, skor, alasan, beban}] paling banyak `batas`. dosen = [{nidn, nama}] (calon penguji yang sah);
// model = siapkan(data.json); kecuali = Set NIDN pembimbing. Dosen dicocokkan menurut nama (data.json tidak memuat NIDN).
export function usulPenguji(judul, model, dosen, { kecuali = new Set(), beban = new Map(), batas = 3 } = {}){
  if (!String(judul || '').trim() || !model) return [];
  const perNama = new Map(dosen.map(d => [String(d.nama).trim().toLowerCase(), d]));
  return cariPembimbing(judul, model, 20).hasil
    .map(h => ({ h, d: perNama.get(String(h.nama).trim().toLowerCase()) }))
    .filter(x => x.d && !kecuali.has(x.d.nidn))
    .slice(0, batas)
    .map(({ h, d }) => ({ nidn: d.nidn, nama: d.nama, skor: h.skor, alasan: h.alasan, beban: beban.get(d.nidn) || 0 }));
}

// Penguji luar prodi (pemilik 2026-11-29): diketik, dengan saran nama yang sudah ada di basis data, yaitu dosen bukan DTPS
// (aktif, berperan dosen) dan penguji luar yang pernah dipakai di jadwal seminar/sidang. Tanpa duplikat (huruf besar/kecil
// dan spasi diabaikan), urut abjad. Kotak centang penguji hanya untuk DTPS.
// dtps bisa boolean (Supabase) atau teks 'ya' (data lama), sama dengan dosen-hitung.js.
export const dtpsYa = d => d?.dtps === true || ['ya', 'y', 'true', '1'].includes(String(d?.dtps ?? '').toLowerCase());
export function saranPengujiLuar(dosen, jadwal){
  const kunci = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const out = new Map();
  for (const d of dosen || []) if (d.aktif !== false && d.peran === 'dosen' && !dtpsYa(d) && d.nama) out.set(kunci(d.nama), String(d.nama).trim());
  for (const j of jadwal || []) { const t = String(j.penguji_luar || '').trim().replace(/\s+/g, ' '); if (t && !out.has(kunci(t))) out.set(kunci(t), t); }
  return [...out.values()].sort((a, b) => a.localeCompare(b, 'id'));
}
