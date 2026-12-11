// Dispensasi KP (instal-lengkap.sql, pemilik 2026-12-01). Logika murni: dipakai pengajuan.html (mahasiswa),
// pengajuan-mahasiswa.html (Koordinator KP), dispensasi-kp.html (surat + verifikasi QR), dan tugas-saya.js;
// diuji tests/js/dispensasi_kp.test.mjs.

export const LABEL_STATUS_DISP = { menunggu: 'menunggu persetujuan Koordinator KP', disetujui: 'disetujui',
  dikembalikan: 'dikembalikan untuk diperbaiki', dibatalkan: 'dibatalkan' };
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
/** '2026-10-05' -> '5 Oktober 2026'; '' bila kosong atau tidak terbaca. */
export function tglPanjangDisp(t){
  const m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${+m[3]} ${BULAN[+m[2] - 1]} ${m[1]}` : '';
}
/** Rentang 'a s.d. b' (satu tanggal bila sama). */
export const rentangDisp = (a, b) => !a ? '' : !b || a === b ? tglPanjangDisp(a) : `${tglPanjangDisp(a)} s.d. ${tglPanjangDisp(b)}`;
/** Ringkas daftar mata kuliah: 'Mekanika Tanah A; Bahasa Inggris'. */
export const ringkasMatkul = xs => (xs || []).map(m => `${m.nama_mk || m.kode_mk || ''}${m.kelas ? ' ' + m.kelas : ''}`.trim()).filter(Boolean).join('; ');

/**
 * Tugas Ruang kerja. menunggu = baris kp_dispensasi berstatus menunggu yang terbaca (null = patch belum ada),
 * koordinator = saya Koordinator KP aktif; tembusan = kp_dispensasi_tembusan() (null = patch belum ada).
 * Persetujuan: tenggat 3 hari sejak diajukan (mahasiswa sudah/akan KP). Tembusan: pemberitahuan tanpa tenggat.
 */
export function tugasDispensasi({ menunggu = null, koordinator = false, tembusan = null, kini = new Date() } = {}){
  const out = [];
  if (koordinator && menunggu?.length) {
    const tertua = Math.min(...menunggu.map(r => +new Date(r.diajukan)));
    out.push({ jenis: 'dispensasi_kp', judul: `Setujui ${menunggu.length} permohonan dispensasi KP`,
      rinci: 'Izin tidak menghadiri perkuliahan selama KP; disetujui Koordinator KP di kartu KP mahasiswa.',
      href: 'pengajuan-mahasiswa.html', hari: 3 - Math.floor((+kini - tertua) / 864e5) });
  }
  if (tembusan?.length) {
    out.push({ jenis: 'dispensasi_tembusan', judul: `Dispensasi KP: ${tembusan.length} mahasiswa tidak hadir di kelas atau bimbingan Anda`,
      rinci: tembusan.slice(0, 3).map(r => `${r.nama} (${r.matkul || 'bimbingan'}, s.d. ${tglPanjangDisp(r.selesai)})`).join(', ')
        + (tembusan.length > 3 ? ', …' : ''),
      href: tembusan[0].kode_verifikasi ? `dispensasi-kp.html?k=${tembusan[0].kode_verifikasi}` : 'pengajuan-mahasiswa.html', hari: null });
  }
  return out;
}
