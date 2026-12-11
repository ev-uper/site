// Waktu layanan pengajuan mahasiswa (pemilik 2026-12-01, "kaitkan dengan poin akreditasi"): berapa hari kerja prodi memproses
// tiap pengajuan, dari riwayat (pengajuan_riwayat). Bukti butir LAM Teknik 4 (UPPS dikelola efektif, transparan, akuntabel; SOP
// dan bukti pelaksanaannya), 54 (IKT terukur dan dianalisis), 56 (metode pengukuran, evaluasi indikator tak tercapai, tinjauan).
// Episode = sejak pengajuan masuk antrean prodi (status pembimbing atau admin) sampai diputuskan (disetujui, dikembalikan,
// ditolak). Seminar/sidang TA "disetujui" = dijadwalkan. Dibatalkan (atas permintaan mahasiswa) tidak dihitung. Tahap lapor selesai
// KP = episode sendiri (kolom tahap riwayat, patch 91). Hari kerja: Senin-Jumat WIB, bukan hari libur (hari_libur, patch 139);
// diputuskan pada hari yang sama = 0. Fungsi murni.
import { JENIS } from './pengajuan-mhs.js?v=a1351d4d';

export const TARGET_BAWAAN = 3;   // hari kerja; usulan sementara pemilik 2026-12-01, bisa ditimpa pengaturan layanan_target_hari
const ANTRE = new Set(['pembimbing', 'admin']);
const PUTUS = new Set(['disetujui', 'dikembalikan', 'ditolak']);

export const tglWib = ts => new Date(Date.parse(ts) + 7 * 3600e3).toISOString().slice(0, 10);

/** Hari kerja sesudah tanggal `dari` sampai tanggal `sampai` (WIB), Senin-Jumat, tanpa hari libur (Set 'yyyy-mm-dd'). */
export function hariKerja(dari, sampai, libur = new Set()){
  const a = tglWib(dari), b = tglWib(sampai);
  if (b <= a) return 0;
  const d = new Date(a + 'T00:00:00Z');
  let n = 0;
  for (;;) {
    d.setUTCDate(d.getUTCDate() + 1);
    const s = d.toISOString().slice(0, 10);
    if (s > b) break;
    const w = d.getUTCDay();
    if (w !== 0 && w !== 6 && !libur.has(s)) n++;
  }
  return n;
}

/** Target hari kerja untuk satu jenis: angka (semua jenis) atau {bawaan, <jenis>: n}. */
export function targetUntuk(target, jenis){
  if (target && typeof target === 'object') return Number(target[jenis] ?? target.bawaan ?? TARGET_BAWAAN);
  return Number.isFinite(+target) && target !== null && target !== '' ? +target : TARGET_BAWAAN;
}

/**
 * Episode layanan dari riwayat. pengajuan: [{id, jenis}]; riwayat: [{pengajuan_id, status, tahap, waktu}].
 * Hasil: [{pengajuan_id, jenis, tahap, masuk, putus, hasil, hari, hariPemeriksa, hariAdmin}]; episode yang belum diputuskan
 * tidak ikut (lihat episodeTerbuka).
 */
export function episodeLayanan(pengajuan, riwayat, libur = new Set()){
  const jenis = new Map((pengajuan || []).map(p => [p.id, p.jenis]));
  const per = new Map();
  for (const r of riwayat || []) {
    if (!jenis.has(r.pengajuan_id)) continue;
    const k = `${r.pengajuan_id}|${r.tahap || 'pengajuan'}`;
    if (!per.has(k)) per.set(k, []);
    per.get(k).push(r);
  }
  const out = [];
  for (const xs of per.values()) {
    xs.sort((a, b) => String(a.waktu).localeCompare(String(b.waktu)));
    let buka = null;
    for (const r of xs) {
      if (ANTRE.has(r.status)) {
        if (!buka) buka = { masuk: r.waktu, keAdmin: r.status === 'admin' ? r.waktu : null };
        else if (r.status === 'admin' && !buka.keAdmin) buka.keAdmin = r.waktu;
      } else if (buka && (PUTUS.has(r.status) || r.status === 'dibatalkan')) {
        if (PUTUS.has(r.status)) {
          const pisah = buka.keAdmin || r.waktu;
          out.push({ pengajuan_id: r.pengajuan_id, jenis: jenis.get(r.pengajuan_id), tahap: r.tahap || 'pengajuan', masuk: buka.masuk,
            putus: r.waktu, hasil: r.status, hari: hariKerja(buka.masuk, r.waktu, libur),
            hariPemeriksa: buka.keAdmin === buka.masuk ? 0 : hariKerja(buka.masuk, pisah, libur),
            hariAdmin: buka.keAdmin ? hariKerja(buka.keAdmin, r.waktu, libur) : 0 });
        }
        buka = null;
      }
    }
  }
  return out;
}

/** Pengajuan yang masih menunggu prodi saat `kini`: [{pengajuan_id, jenis, masuk, hari}] (hari kerja sejak masuk antrean). */
export function episodeTerbuka(pengajuan, riwayat, libur = new Set(), kini = new Date().toISOString()){
  const jenis = new Map((pengajuan || []).map(p => [p.id, p.jenis]));
  const per = new Map();
  for (const r of riwayat || []) {
    if (!jenis.has(r.pengajuan_id)) continue;
    const k = `${r.pengajuan_id}|${r.tahap || 'pengajuan'}`;
    if (!per.has(k)) per.set(k, []);
    per.get(k).push(r);
  }
  const out = [];
  for (const xs of per.values()) {
    xs.sort((a, b) => String(a.waktu).localeCompare(String(b.waktu)));
    let masuk = null;
    for (const r of xs) {
      if (ANTRE.has(r.status)) masuk = masuk || r.waktu;
      else if (PUTUS.has(r.status) || r.status === 'dibatalkan' || r.status === 'draf') masuk = null;
    }
    if (masuk) out.push({ pengajuan_id: xs[0].pengajuan_id, jenis: jenis.get(xs[0].pengajuan_id), masuk, hari: hariKerja(masuk, kini, libur) });
  }
  return out;
}

const median = xs => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const r1 = x => Math.round(x * 10) / 10;

/**
 * Rekap per jenis: [{jenis, label, n, rerata, median, target, tepat, persen, terlama, rerataPemeriksa, rerataAdmin, dikembalikan}],
 * diurutkan menurut jumlah; baris terakhir jenis 'semua' (target bawaan). saring: episode -> boolean (mis. semester).
 */
export function rekapWaktuLayanan(episodes, target = TARGET_BAWAAN, saring = () => true){
  const per = new Map();
  const xs = (episodes || []).filter(saring);
  for (const e of xs) { if (!per.has(e.jenis)) per.set(e.jenis, []); per.get(e.jenis).push(e); }
  const satu = (jenis, label, es, t) => {
    const h = es.map(e => e.hari);
    const tepat = es.filter(e => e.hari <= targetUntuk(t, e.jenis)).length;
    return { jenis, label, n: es.length, rerata: r1(h.reduce((a, b) => a + b, 0) / es.length), median: median(h),
      target: jenis === 'semua' ? null : targetUntuk(t, jenis), tepat, persen: Math.round(tepat / es.length * 100), terlama: Math.max(...h),
      rerataPemeriksa: r1(es.reduce((a, e) => a + e.hariPemeriksa, 0) / es.length), rerataAdmin: r1(es.reduce((a, e) => a + e.hariAdmin, 0) / es.length),
      dikembalikan: es.filter(e => e.hasil === 'dikembalikan').length };
  };
  const baris = [...per.entries()].map(([j, es]) => satu(j, JENIS[j]?.label || j, es, target))
    .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'id'));
  return xs.length ? [...baris, satu('semua', 'Semua layanan', xs, target)] : [];
}
