// Inventaris, perawatan, peminjaman alat, dan induksi K3 laboratorium (instal-lengkap.sql, pemilik 2026-11-27).
// Fungsi murni; dipakai lab-inventaris.html, tugas-saya.js, dan laporan-tahunan.js. Bukti butir 38 (sarana) dan 39 (K3L).

export const KONDISI_ALAT = { baik: 'Baik', perlu_perbaikan: 'Perlu perbaikan', rusak: 'Rusak' };
export const JENIS_RAWAT = { perawatan: 'Perawatan', perbaikan: 'Perbaikan', kalibrasi: 'Kalibrasi' };
export const HARI_KALIBRASI = 30;   // kalibrasi diingatkan 30 hari sebelum jatuh tempo
// Peminjaman daring (204, pemilik 2026-11-28: cukup persetujuan kepala lab).
export const STATUS_PINJAM = { diajukan: 'Diajukan', disetujui: 'Disetujui', ditolak: 'Ditolak', dipinjam: 'Dipinjam', kembali: 'Kembali', batal: 'Batal' };
/** Pinjaman yang benar terjadi (bukan pengajuan/ditolak/batal); baris lama tanpa status dihitung. */
export const pinjamTerjadi = p => !p.status || ['dipinjam', 'kembali'].includes(p.status);
/** Unit tersedia untuk alat pada [dari, sampai]: jumlah dikurangi pinjaman disetujui/dipinjam yang tumpang tindih (sama dengan
 *  lab_alat_terpakai di SQL); kecuali = id pinjaman yang sedang diputuskan. */
export function sisaUnit(alat, pinjam = [], dari, sampai = dari, kecuali = null){
  const pakai = pinjam.filter(p => p.alat_id === alat.id && p.id !== kecuali && ['disetujui', 'dipinjam'].includes(p.status || 'dipinjam')
    && !(p.status == null && p.kembali_pada) && p.tanggal_pinjam <= sampai && (p.kembali_pada || p.rencana_kembali || p.tanggal_pinjam) >= dari)
    .reduce((s, p) => s + (+p.jumlah || 0), 0);
  return Math.max(0, (+alat.jumlah || 0) - pakai);
}

const hariIni = kini => new Date(kini.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
const selisih = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);

/** Tanggal kalibrasi berikutnya (YYYY-MM-DD) atau null (tidak perlu kalibrasi / belum pernah / tanpa interval). */
export function kalibrasiBerikut(a){
  if (!a?.kalibrasi_perlu || !a.kalibrasi_terakhir || !a.kalibrasi_bulan) return null;
  const [y, m, d] = String(a.kalibrasi_terakhir).slice(0, 10).split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + +a.kalibrasi_bulan, 1));
  const akhir = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, akhir))).toISOString().slice(0, 10);
}

/** Status kalibrasi: '' (tidak perlu), 'belum' (perlu tetapi belum ada data), 'lewat', 'segera' (<= HARI_KALIBRASI), 'tepat'. */
export function statusKalibrasi(a, kini = new Date()){
  if (!a?.kalibrasi_perlu) return '';
  const b = kalibrasiBerikut(a);
  if (!b) return 'belum';
  const h = selisih(b, hariIni(kini));
  return h < 0 ? 'lewat' : h <= HARI_KALIBRASI ? 'segera' : 'tepat';
}

/** Peminjam sudah ikut induksi K3 lab itu (NIM ada di salah satu sesi lab tersebut). */
export const sudahInduksi = (nim, labId, induksi = []) => !!nim
  && induksi.some(s => s.laboratorium_id === labId && (s.peserta_nim || []).includes(String(nim).trim()));

/** Rekap per laboratorium untuk rentang tanggal [dari, sampai] (riwayat dan induksi) dan keadaan alat saat ini. */
export function rekapLab({ lab = [], alat = [], perawatan = [], induksi = [], pinjam = [] } = {}, { dari = '0000-01-01', sampai = '9999-12-31' } = {}, kini = new Date()){
  const dalam = t => t && t >= dari && t <= sampai;
  return lab.map(l => {
    const xs = alat.filter(a => a.laboratorium_id === l.id), ids = new Set(xs.map(a => a.id));
    const unit = xs.reduce((s, a) => s + (+a.jumlah || 0), 0), baik = xs.filter(a => a.kondisi === 'baik').reduce((s, a) => s + (+a.jumlah || 0), 0);
    const kal = xs.filter(a => a.kalibrasi_perlu), st = kal.map(a => statusKalibrasi(a, kini));
    const rw = perawatan.filter(p => ids.has(p.alat_id) && dalam(p.tanggal));
    const ind = induksi.filter(s => s.laboratorium_id === l.id && dalam(s.tanggal));
    return { id: l.id, nama: l.nama, jenisAlat: xs.length, unit, unitBaik: baik, persenBaik: unit ? Math.round(baik / unit * 100) : null,
      perluKalibrasi: kal.length, kalibrasiTepat: st.filter(s => s === 'tepat' || s === 'segera').length,
      kalibrasiLewat: st.filter(s => s === 'lewat' || s === 'belum').length,
      perawatan: rw.length, kalibrasiDilakukan: rw.filter(p => p.jenis === 'kalibrasi').length,
      sesiInduksi: ind.length, pesertaInduksi: new Set(ind.flatMap(s => s.peserta_nim || [])).size + ind.reduce((s, x) => s + (+x.jumlah_lain || 0), 0),
      pinjam: pinjam.filter(p => ids.has(p.alat_id) && pinjamTerjadi(p) && dalam(p.tanggal_pinjam)).length };
  });
}

/** Tugas kepala lab/pengelola: kalibrasi lewat atau segera, alat rusak/perlu perbaikan, pinjaman lewat rencana kembali.
 *  labSaya = id lab yang dikelola (null = semua). Hasil [{judul, rinci, hari}]. */
export function tugasLab({ alat = [], pinjam = [], lab = [], labSaya = null, permintaan = [] } = {}, kini = new Date()){
  const milik = a => !labSaya || labSaya.includes(a.laboratorium_id);
  const nmLab = id => lab.find(l => l.id === id)?.nama || 'lab';
  const out = [], t = hariIni(kini);
  const kal = alat.filter(milik).map(a => ({ a, s: statusKalibrasi(a, kini), b: kalibrasiBerikut(a) })).filter(x => ['lewat', 'segera', 'belum'].includes(x.s));
  if (kal.length) out.push({ judul: `Kalibrasi alat: ${kal.length} ${kal.some(x => x.s !== 'segera') ? 'lewat atau belum tercatat' : 'segera jatuh tempo'}`,
    rinci: kal.map(x => `${x.a.nama} (${nmLab(x.a.laboratorium_id)}): ${x.s === 'belum' ? 'belum ada tanggal kalibrasi' : `jatuh tempo ${x.b}`}`).join('; '),
    hari: Math.min(...kal.map(x => (x.b ? selisih(x.b, t) : -1))) });
  const rusak = alat.filter(milik).filter(a => a.kondisi !== 'baik');
  if (rusak.length) out.push({ judul: `Alat perlu perbaikan atau rusak: ${rusak.length}`,
    rinci: rusak.map(a => `${a.nama} (${nmLab(a.laboratorium_id)}, ${KONDISI_ALAT[a.kondisi].toLowerCase()})`).join('; ')
      + '. Catat perbaikan di riwayat alat; kondisi ikut diperbarui.', hari: null });
  const ids = new Set(alat.filter(milik).map(a => a.id));
  const telat = pinjam.filter(p => ids.has(p.alat_id) && (p.status || 'dipinjam') === 'dipinjam' && !p.kembali_pada && p.rencana_kembali && p.rencana_kembali < t);
  if (telat.length) out.push({ judul: `Pinjaman alat lewat tanggal kembali: ${telat.length}`,
    rinci: telat.map(p => `${alat.find(a => a.id === p.alat_id)?.nama || 'alat'} oleh ${p.peminjam} (rencana ${p.rencana_kembali})`).join('; '),
    hari: Math.min(...telat.map(p => selisih(p.rencana_kembali, t))) });
  // Pengajuan pinjam daring (204) menunggu keputusan; tenggat = tanggal pinjam terdekat.
  const ajuan = pinjam.filter(p => ids.has(p.alat_id) && p.status === 'diajukan');
  if (ajuan.length) out.push({ judul: `Pengajuan pinjam alat menunggu: ${ajuan.length}`,
    rinci: ajuan.map(p => `${alat.find(a => a.id === p.alat_id)?.nama || 'alat'} oleh ${p.peminjam} (${p.tanggal_pinjam})`).join('; ') + '. Setujui atau tolak.',
    hari: Math.min(...ajuan.map(p => selisih(p.tanggal_pinjam, t))) });
  // Permintaan pengujian dari publik (244) yang belum ditanggapi; halaman sendiri (href).
  const minta = permintaan.filter(p => (!labSaya || labSaya.includes(p.laboratorium_id)) && p.status === 'baru');
  if (minta.length) out.push({ judul: `Permintaan pengujian baru: ${minta.length}`,
    rinci: minta.map(p => `${p.layanan_nama} (${nmLab(p.laboratorium_id)}) dari ${p.nama}${p.instansi ? `, ${p.instansi}` : ''}`).join('; ')
      + '. Tanggapi pemohon, lalu ubah statusnya.', hari: null, href: 'kelola-permintaan-uji.html' });
  return out;
}

/** CSV inventaris (pemisah titik koma, BOM). */
export function csvAlat(alat = [], lab = [], kini = new Date()){
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const nm = id => lab.find(l => l.id === id)?.nama || '';
  return '﻿' + [['Laboratorium', 'Alat', 'Merek/tipe', 'Jumlah', 'Kondisi', 'Lokasi', 'Kalibrasi terakhir', 'Kalibrasi berikut', 'Status kalibrasi'],
    ...[...alat].sort((a, b) => nm(a.laboratorium_id).localeCompare(nm(b.laboratorium_id), 'id') || String(a.nama).localeCompare(String(b.nama), 'id'))
      .map(a => [nm(a.laboratorium_id), a.nama, a.merek_tipe || '', a.jumlah, KONDISI_ALAT[a.kondisi] || a.kondisi, a.lokasi || '',
        a.kalibrasi_terakhir || '', kalibrasiBerikut(a) || '', statusKalibrasi(a, kini)])].map(r => r.map(q).join(';')).join('\r\n');
}

// Layanan pengujian dan tarif (instal-lengkap.sql, pemilik 2026-12-02): tarif rupiah bulat, boleh kosong
// (situs publik menulis "hubungi lab"). Penyunting: kepala lab untuk lab miliknya dan semua admin (269, bolehDataLab).
/** 350000 -> 'Rp 350.000' (titik pemisah ribuan, sama dengan halaman_publik.rupiah). */
export const rupiah = n => 'Rp ' + String(Math.round(+n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const MAKS_TARIF = 999999999999;   // batas check tarif di patch 243
/** Isian tarif -> { tarif } (bilangan bulat, null bila kosong) atau { galat }. Menerima 350000, 350.000, Rp 350.000. */
export function bacaTarif(t){
  const s = String(t ?? '').trim().replace(/^rp\.?\s*/i, '').replace(/\s+/g, '');
  if (!s) return { tarif: null };
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(s)) return { galat: 'Tarif ditulis angka rupiah tanpa sen, mis. 350000 atau 350.000.' };
  const n = Number(s.replace(/\./g, ''));
  return n > MAKS_TARIF ? { galat: 'Tarif terlalu besar.' } : { tarif: n };
}
/** Isian satu layanan -> pesan galat pertama, atau '' bila sah (batas sama dengan check tabel lab_layanan). */
export function periksaLayanan(x = {}){
  const nama = String(x.nama ?? '').trim();
  if (nama.length < 2) return 'Isi jenis uji (minimal 2 huruf).';
  if (nama.length > 200) return 'Jenis uji paling banyak 200 huruf.';
  if (String(x.metode ?? '').trim().length > 200) return 'Metode/standar paling banyak 200 huruf.';
  if (String(x.satuan ?? '').trim().length > 60) return 'Satuan paling banyak 60 huruf.';
  if (String(x.lama_kerja ?? '').trim().length > 60) return 'Lama pengerjaan paling banyak 60 huruf.';
  if (String(x.syarat_contoh ?? '').trim().length > 500) return 'Syarat benda uji paling banyak 500 huruf.';
  if (String(x.keterangan ?? '').trim().length > 500) return 'Keterangan paling banyak 500 huruf.';
  if (x.tarif != null && !(Number.isInteger(x.tarif) && x.tarif >= 0 && x.tarif <= MAKS_TARIF)) return 'Tarif tidak sah.';
  return '';
}
/** Boleh memproses permintaan pengujian lab labId (lab_permintaan, 244): admin yang dosen, atau kepala lab lab itu.
 *  adminDosen dihitung halaman dari menu.js adminNonDosen; labSaya = SAYA.koordinatorLab. */
export const bolehLayanan = ({ adminDosen = false, labSaya = [] } = {}, labId) =>
  labId != null && (!!adminDosen || labSaya.map(Number).includes(Number(labId)));
/** Boleh mengubah data lab labId: layanan dan tarif, pengalaman/klien, sertifikat (lab_layanan_kelola, 269; pemilik 2026-12-07
 *  "pengelola prodi atau admin"): semua admin (Pengelola prodi dan Admin prodi), atau kepala lab lab itu. */
export const bolehDataLab = ({ admin = false, labSaya = [] } = {}, labId) =>
  labId != null && (!!admin || labSaya.map(Number).includes(Number(labId)));

// Pengalaman/klien dan sertifikat lab (instal-lengkap.sql, pemilik 2026-12-04, tahap 2). Penyunting sama dengan
// layanan (bolehLayanan). Klien tampil di situs hanya bila boleh_tampil (izin klien); sertifikat hanya yang masih berlaku.
const panjang = (x, k) => String(x[k] ?? '').trim().length;
/** Isian satu pekerjaan/klien -> pesan galat pertama, atau '' (batas sama dengan check tabel lab_klien). */
export function periksaKlien(x = {}){
  if (panjang(x, 'instansi') < 2) return 'Isi nama instansi/klien (minimal 2 huruf).';
  if (panjang(x, 'instansi') > 200) return 'Nama instansi paling banyak 200 huruf.';
  if (panjang(x, 'pekerjaan') < 2) return 'Isi pekerjaan (minimal 2 huruf).';
  if (panjang(x, 'pekerjaan') > 300) return 'Pekerjaan paling banyak 300 huruf.';
  if (!(Number.isInteger(x.tahun) && x.tahun >= 1990 && x.tahun <= 2100)) return 'Tahun harus bilangan bulat 1990-2100.';
  if (panjang(x, 'keterangan') > 500) return 'Keterangan paling banyak 500 huruf.';
  return '';
}
/** Isian satu sertifikat -> pesan galat pertama, atau '' (batas sama dengan check tabel lab_sertifikat). */
export function periksaSertifikat(x = {}){
  if (panjang(x, 'nama') < 2) return 'Isi nama sertifikat/akreditasi (minimal 2 huruf).';
  if (panjang(x, 'nama') > 200) return 'Nama sertifikat paling banyak 200 huruf.';
  if (panjang(x, 'penerbit') > 120) return 'Penerbit paling banyak 120 huruf.';
  if (panjang(x, 'nomor') > 80) return 'Nomor paling banyak 80 huruf.';
  if (panjang(x, 'ruang_lingkup') > 500) return 'Ruang lingkup paling banyak 500 huruf.';
  if (x.berlaku_sampai && !/^\d{4}-\d{2}-\d{2}$/.test(String(x.berlaku_sampai))) return 'Berlaku sampai harus tanggal.';
  const t = String(x.tautan ?? '').trim();
  if (t && (!/^https:\/\/\S+$/.test(t) || t.length > 500)) return 'Tautan harus alamat https:// (paling banyak 500 huruf).';
  return '';
}

// Permintaan pengujian dari publik (instal-lengkap.sql, pemilik 2026-12-02).
export const STATUS_PERMINTAAN = { baru: 'Baru', diproses: 'Diproses', selesai: 'Selesai', ditolak: 'Ditolak', batal: 'Batal' };
/** Isian formulir publik -> pesan galat pertama, atau '' (sama dengan pemeriksaan ajukan_permintaan_uji). hariIni: YYYY-MM-DD. */
export function periksaPermintaan(x = {}, hariIni = ''){
  const t = k => String(x[k] ?? '').trim();
  if (!x.lab) return 'Pilih laboratorium.';
  if (t('nama').length < 2) return 'Tulis nama lengkap.';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t('email')) || t('email').length > 200) return 'Alamat email tidak sah.';
  if (t('telepon') && !/^[0-9+() .-]{6,30}$/.test(t('telepon'))) return 'Nomor telepon tidak sah.';
  if (t('jumlah') && !(Number.isInteger(+t('jumlah')) && +t('jumlah') >= 1 && +t('jumlah') <= 100000)) return 'Jumlah contoh tidak sah.';
  if (t('rincian').length < 10) return 'Jelaskan kebutuhan pengujian (minimal 10 huruf).';
  if (t('rincian').length > 2000) return 'Rincian paling banyak 2000 huruf.';
  if (t('tanggal') && hariIni && t('tanggal') < hariIni) return 'Rencana tanggal tidak boleh sebelum hari ini.';
  return '';
}
/** Perubahan status oleh kepala lab -> pesan galat, atau '' (ditolak wajib alasan >= 5 huruf, sama dengan check tabel). */
export function periksaTanggapan(status, catatan = ''){
  if (!STATUS_PERMINTAAN[status]) return 'Status tidak dikenal.';
  if (status === 'ditolak' && String(catatan).trim().length < 5) return 'Tulis alasan penolakan (minimal 5 huruf); pemohon membacanya.';
  if (String(catatan).trim().length > 1000) return 'Catatan paling banyak 1000 huruf.';
  return '';
}
/** CSV rekap permintaan (pemisah titik koma, BOM) untuk bukti kerja sama/PkM; lab = [{id, nama}]. */
export function csvPermintaan(rows = [], lab = []){
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const nm = id => lab.find(l => l.id === id)?.nama || '';
  const kepala = ['Kode', 'Diajukan', 'Laboratorium', 'Layanan', 'Pemohon', 'Instansi', 'Email', 'Telepon', 'Jumlah contoh',
    'Rencana tanggal', 'Status', 'Catatan', 'Selesai'];
  const baris = rows.map(r => [r.kode, String(r.diajukan_pada || '').slice(0, 10), nm(r.laboratorium_id), r.layanan_nama, r.nama, r.instansi,
    r.email, r.telepon, r.jumlah_contoh, r.rencana_tanggal, STATUS_PERMINTAAN[r.status] || r.status, r.catatan,
    String(r.selesai_pada || '').slice(0, 10)].map(q).join(';'));
  return '\ufeff' + [kepala.map(q).join(';'), ...baris].join('\r\n');
}
