// Hak menyetujui bimbingan dan tahap pembimbing TA/KP (instal-lengkap.sql, pemilik 2026-12-02).
// Dosen pembimbing kapan saja; Koordinator TA/KP aktif sebagai pengganti setelah HARI_PENGGANTI hari menunggu; peran admin
// tidak memberi hak menyetujui. Sama dengan pengganti_pembimbing_boleh di basis data; dites di Node (tests/js/pengganti_pembimbing.test.mjs).

export const HARI_PENGGANTI = 7;

/**
 * { boleh, sebagai: 'pembimbing' | 'pengganti' | null, mulai: ISO | null }.
 * pembimbing: id dosen pembimbing item itu; koordinator: pengguna Koordinator TA/KP aktif; sejak: mulai menunggu (ISO).
 */
export function hakPembimbing({ sayaId, pembimbing = [], koordinator = false, sejak = null, kini = new Date() } = {}){
  if (sayaId && pembimbing.filter(Boolean).includes(sayaId)) return { boleh: true, sebagai: 'pembimbing', mulai: null };
  if (!koordinator) return { boleh: false, sebagai: null, mulai: null };
  const t = Date.parse(sejak || '');
  if (!Number.isFinite(t)) return { boleh: false, sebagai: 'pengganti', mulai: null };
  const mulai = new Date(t + HARI_PENGGANTI * 864e5);
  return { boleh: kini >= mulai, sebagai: 'pengganti', mulai: mulai.toISOString() };
}

/** Mulai menunggu di tahap pembimbing: riwayat status 'pembimbing' terakhir, atau cadangan (mis. waktu dibuat). */
export function sejakTahapPembimbing(riwayat = [], cadangan = null){
  const xs = riwayat.filter(r => r.status === 'pembimbing').map(r => String(r.waktu)).sort();
  return xs.length ? xs[xs.length - 1] : cadangan;
}

/** Teks penjelasan untuk yang belum/tidak boleh (title tombol atau keterangan). */
export function teksHak(h, jabatan = 'Koordinator TA', tgl = s => String(s).slice(0, 10)){
  if (h.boleh) return h.sebagai === 'pengganti' ? `Anda menyetujui sebagai ${jabatan}, pengganti pembimbing; nama Anda tercatat.` : '';
  if (h.sebagai === 'pengganti') return `Disetujui dosen pembimbing. Sebagai ${jabatan} Anda dapat menggantikan mulai ${h.mulai ? tgl(h.mulai) : '—'} (${HARI_PENGGANTI} hari menunggu).`;
  return `Disetujui dosen pembimbing (${jabatan} menggantikan setelah ${HARI_PENGGANTI} hari). Peran admin tidak menyetujui.`;
}
