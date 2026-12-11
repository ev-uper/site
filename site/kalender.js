// Kalender kegiatan prodi (pemilik 2026-11-12; instal-lengkap.sql). Dipakai kalender.html.
// Keputusan pemilik 2026-11-12: kegiatan manual diisi admin; hanya pengguna terdaftar yang
// melihat; ekspor berupa unduhan .ics. Tenggat pribadi (tindak lanjut rapat, proposal/laporan
// hibah, temuan AMI) tampil untuk yang bersangkutan; admin melihat semuanya.
// Jam di situs ini WIB (UTC+7, tanpa musim panas); di .ics ditulis sebagai UTC.
import { JENIS_LIBUR } from './hari-libur.js?v=8a476f40';
import { hariISO, namaJenis } from './jadwal-berhalangan.js?v=a9670082';

export const JENIS_ACARA = {
  libur:     { label: 'Hari libur', warna: '#9E3A26' },   // instal-lengkap.sql, pemilik 2026-11-21
  kuliah:    { label: 'Jadwal mengajar saya', warna: '#37474F' },   // 150/152, jadwal kuliah yang disahkan, pemilik 2026-11-22
  rapat:     { label: 'Rapat prodi', warna: '#1F4E79' },
  kegiatan:  { label: 'Kegiatan prodi', warna: '#2E7D32' },
  panggilan: { label: 'Panggilan hibah', warna: '#6A1B9A' },
  hibah:     { label: 'Tenggat hibah tim', warna: '#8A5A00' },
  tindak:    { label: 'Tindak lanjut rapat', warna: '#B23B3B' },
  ami:       { label: 'Temuan AMI', warna: '#C2185B' },
  evaluasi:  { label: 'Tindak lanjut evaluasi pembelajaran', warna: '#00695C' },
  berhalangan: { label: 'Berhalangan saya', warna: '#757575' },   // 132/135, hanya di Kalender saya (162, pemilik 2026-11-24)
  ujian:     { label: 'Ujian saya', warna: '#4E342E' },   // 195: mengawas dan ujian kelas saya, hanya di Kalender saya (pemilik 2026-11-27)
  sidang_ta: { label: 'Seminar dan sidang TA saya', warna: '#0F6E56' },   // pemilik 2026-12-02: sebagai pembimbing/penguji, hanya di Kalender saya
};
export const JENIS_KEGIATAN = {
  ami: 'AMI', akademik: 'Akademik (UTS/UAS, perkuliahan)', yudisium: 'Yudisium', wisuda: 'Wisuda',
  seminar: 'Seminar / kuliah tamu', rapat_prodi: 'Rapat prodi (jadwal)', rapat_luar: 'Rapat di luar prodi',   // rapat_prodi: 241, pemilik 2026-12-02
  // 162 (pemilik 2026-11-24): penugasan dosen dari admin; dengan dosen terpilih tampil di Kalender saya mereka.
  mengawas: 'Mengawas ujian', sidang: 'Sidang (penguji/pembimbing)', piket: 'Piket', penugasan: 'Penugasan / kunjungan',
  lain: 'Lainnya',
};

/**
 * Saringan Kalender saya (162, pemilik 2026-11-24). d seperti kumpulkanAcara, ditambah pesertaRapat (rapat_peserta milik
 * saya: [{rapat_id}]) dan kegiatanDosen (semua kegiatan_dosen: [{kegiatan_id, dosen_id}]).
 * Rapat: hanya yang mencentang saya sebagai peserta. Kegiatan: tanpa dosen terpilih (untuk semua) atau yang menugasi saya.
 */
export function saringSaya(d, saya){
  const rapatSaya = new Set((d.pesertaRapat || []).map(p => p.rapat_id));
  const tugas = new Map();
  for (const x of d.kegiatanDosen || []) { if (!tugas.has(x.kegiatan_id)) tugas.set(x.kegiatan_id, new Set()); tugas.get(x.kegiatan_id).add(x.dosen_id); }
  return { ...d, rapat: (d.rapat || []).filter(r => rapatSaya.has(r.id)),
    kegiatan: (d.kegiatan || []).filter(k => !tugas.has(k.id) || tugas.get(k.id).has(saya?.id)) };
}

/**
 * Berhalangan bertanggal (132 dosen_berhalangan_tgl, 135 dosen_berhalangan_rentang) menjadi acara per tanggal.
 * Pemilik 2026-12-02 ("kenapa munculnya seperti ini ... tolong dirapikan"): blok kalender yang berulang tiap minggu dulu tampil
 * sebagai SATU acara sepanjang hari dari mulai sampai selesai, jadi muncul tiap hari (juga Sabtu/Minggu) tanpa jam. Sekarang
 * blok dipecah per tanggal yang harinya cocok, berjam menurut slot (jadwal_slot); slot yang bersambung (jeda istirahat paling
 * lama 15 menit) digabung menjadi satu rentang jam. Tanpa slot (sepanjang hari) = acara sepanjang hari. Judul = alasan/judul blok, atau jenis halangan.
 */
export const BERHALANGAN_MAKS_HARI = 400;
const menit = j => { const [h, m] = String(j || '').split(':').map(Number); return h * 60 + (m || 0); };
export function acaraBerhalangan(tgl = [], rentang = [], slot = []){
  const urut = [...slot].filter(x => x.aktif !== false)
    .sort((a, b) => (a.urutan ?? 0) - (b.urutan ?? 0) || String(a.mulai).localeCompare(String(b.mulai)));
  // Id slot -> rentang jam bersambung [{mulai, selesai}] (HH:MM); [] = sepanjang hari atau slot tidak dikenal.
  const jamDari = ids => {
    if (!ids?.length) return [];
    const pilih = urut.filter(x => ids.includes(x.id));
    const out = [];
    for (const x of pilih) {
      const m = jam(x.mulai), sl = jam(x.selesai), akhir = out[out.length - 1];
      if (akhir && menit(m) - menit(akhir.selesai) >= 0 && menit(m) - menit(akhir.selesai) <= 15) akhir.selesai = sl;
      else out.push({ mulai: m, selesai: sl });
    }
    return out;
  };
  const judul = x => String(x.alasan || '').trim() || namaJenis(x.jenis) || 'Berhalangan';
  const ket = x => (String(x.alasan || '').trim() && x.jenis ? namaJenis(x.jenis) : '');
  const out = [];
  const tambah = (uid, t, x, ids) => {
    const js = jamDari(ids);
    if (ids?.length && !js.length) return;                    // slot tidak aktif lagi: tidak ditampilkan
    if (!js.length) out.push({ uid, judul: judul(x), mulai: t, ket: ket(x) });
    js.forEach((j, i) => out.push({ uid: js.length > 1 ? `${uid}-${i}` : uid, judul: judul(x), mulai: t, jamMulai: j.mulai, jamSelesai: j.selesai, ket: ket(x) }));
  };
  for (const x of tgl) if (iso(x.tanggal)) tambah(`berhalangan-t${x.id}`, iso(x.tanggal), x, x.slot_id == null ? [] : [x.slot_id]);
  for (const r of rentang) {
    const m0 = iso(r.mulai), m1 = iso(r.selesai) || m0;
    if (!m0) continue;
    const hari = (r.hari || []).map(Number);
    for (let i = 0, t = m0; t <= m1 && i < BERHALANGAN_MAKS_HARI; i++, t = tambahHari(t, 1))
      if (!hari.length || hari.includes(hariISO(t))) tambah(`berhalangan-r${r.id}-${t}`, t, r, r.slot_ids || []);
  }
  return out;
}
/**
 * Seminar/sidang TA yang mencantumkan saya (NIDN) sebagai pembimbing atau penguji (jadwal_ta 94; pemilik 2026-12-02).
 * Hanya berstatus terjadwal/ditunda, bukan riwayat impor (187). Jam dari teks "09.00–10.30"; tanpa jam terbaca = sepanjang hari.
 */
export const TAHAP_SIDANG_TA = { seminar_proposal: 'Seminar proposal', seminar_kemajuan: 'Seminar kemajuan', sidang_akhir: 'Sidang akhir' };
export function acaraSidangTa(rows = [], nidn = ''){
  const n = String(nidn || '').trim();
  if (!n) return [];
  const dua = x => String(x).padStart(2, '0');
  return rows.filter(r => !r.riwayat && ['terjadwal', 'ditunda'].includes(r.status || 'terjadwal')
      && ((r.pembimbing || []).includes(n) || (r.penguji || []).includes(n)))
    .map(r => {
      const m = [...String(r.jam || '').matchAll(/(\d{1,2})[.:](\d{2})/g)].map(x => `${dua(x[1])}:${x[2]}`);
      const peran = (r.pembimbing || []).includes(n) ? 'pembimbing' : 'penguji';
      return { uid: `sidang-ta-${r.id}`, judul: `${TAHAP_SIDANG_TA[r.tahap] || 'Sidang TA'}: ${r.nama_mahasiswa}`, mulai: iso(r.tanggal),
        jamMulai: m[0] || null, jamSelesai: m[1] || null, tempat: r.ruang || '',
        ket: [`Anda ${peran}`, r.status === 'ditunda' ? 'ditunda' : ''].filter(Boolean).join(' · ') };
    });
}
const TINDAK_BUKA = new Set(['terbuka', 'proses']);
const AMI_BUKA = new Set(['terbuka', 'proses']);

const iso = v => v ? String(v).slice(0, 10) : null;
const jam = v => v ? String(v).slice(0, 5) : null;

/**
 * Semua acara yang tampil untuk `saya` (baris dosen). d = { kegiatan, rapat, panggilan,
 * hibah (dengan hibah_tim [{dosen_id}]), tindak (dengan rapat {judul}), temuan }.
 * Hasil [{ uid, sumber, judul, mulai, selesai, jamMulai, jamSelesai, tempat, ket, href }],
 * urut tanggal lalu jam. mulai/selesai 'YYYY-MM-DD' (selesai = hari terakhir, inklusif).
 */
export function kumpulkanAcara(d, saya){
  const admin = saya?.peran === 'admin';
  const em = String(saya?.email || '').toLowerCase();
  const out = [];
  const tambah = a => { if (a.mulai) out.push({ selesai: a.mulai, jamMulai: null, jamSelesai: null, tempat: '', ket: '', href: '', ...a,
    selesai: a.selesai && a.selesai >= a.mulai ? a.selesai : a.mulai }); };

  // Hari libur (139): untuk semua pengguna, sepanjang hari.
  for (const l of d.libur || [])
    tambah({ uid: `libur-${iso(l.tanggal)}`, sumber: 'libur', judul: l.nama, mulai: iso(l.tanggal), ket: JENIS_LIBUR[l.jenis] || '' });

  // Jadwal mengajar (150, pemilik 2026-11-22): pertemuan bertanggal dari pertemuanKuliah (jadwal-kuliah.js), hanya kelas
  // pengguna ini dan hanya jadwal yang sudah disahkan Kaprodi; disusun pemanggil.
  for (const p of d.kuliah || [])
    tambah({ uid: p.uid, sumber: 'kuliah', judul: p.judul, mulai: p.tanggal, jamMulai: p.mulai, jamSelesai: p.selesai,
      tempat: p.ruang || '', ket: p.ket || '', href: 'jadwal-kuliah.html' });

  // 252: rapat prodi (jadwal) punya draf di Rapat dan notulen (rapat_id); tautan ke notulen, rapatnya tidak ditampilkan dua kali.
  const dariKegiatan = new Set((d.kegiatan || []).map(k => k.rapat_id).filter(Boolean));
  for (const k of d.kegiatan || [])
    tambah({ uid: `kegiatan-${k.id}`, sumber: 'kegiatan', judul: k.judul, mulai: iso(k.mulai), selesai: iso(k.selesai),
      jamMulai: jam(k.jam_mulai), jamSelesai: jam(k.jam_selesai), tempat: k.tempat || '',
      ket: [JENIS_KEGIATAN[k.jenis], k.ditugaskan?.length ? 'Ditugaskan: ' + k.ditugaskan.join(', ') : '', k.keterangan, k.tautan]
        .filter(Boolean).join('\n'), href: k.tautan || (k.rapat_id ? `rapat.html?id=${k.rapat_id}` : ''), jenis: k.jenis });

  // Ujian saya (195, Kalender saya): sudah berbentuk acara (ujianSaya di ujian.js).
  for (const u of d.ujian || [])
    tambah({ uid: `ujian-${u.id}`, sumber: 'ujian', judul: u.judul, mulai: u.tanggal, jamMulai: u.mulai, jamSelesai: u.selesai,
      tempat: u.ruang || '', ket: u.ket || '', href: 'ujian.html#saya' });

  // Berhalangan saya (Kalender saya, 162): sudah berbentuk acara (acaraBerhalangan).
  for (const b of d.berhalangan || []) tambah({ ...b, sumber: 'berhalangan', href: 'jadwal-berhalangan.html' });
  // Seminar/sidang TA saya (pemilik 2026-12-02): sudah berbentuk acara (acaraSidangTa).
  for (const x of d.sidangTa || []) tambah({ ...x, sumber: 'sidang_ta', href: 'ruang-ta.html' });

  for (const r of d.rapat || []) if (!dariKegiatan.has(r.id))
    tambah({ uid: `rapat-${r.id}`, sumber: 'rapat', judul: r.judul, mulai: iso(r.tanggal),
      jamMulai: jam(r.mulai), jamSelesai: jam(r.selesai), tempat: r.tempat || '', ket: r.agenda || '', href: `rapat.html?id=${r.id}` });

  for (const p of d.panggilan || [])
    if (p.tenggat) tambah({ uid: `panggilan-${p.id}`, sumber: 'panggilan', judul: `Tenggat panggilan: ${p.judul}`, mulai: iso(p.tenggat),
      ket: [p.penyelenggara, p.tautan].filter(Boolean).join('\n'), href: 'hibah.html' });

  for (const a of d.hibah || []) {
    if (!admin && !(a.hibah_tim || []).some(t => t.dosen_id === saya?.id)) continue;
    const t = [];
    if (a.status === 'rencana' && a.tenggat_ajuan && !a.tanggal_ajuan) t.push(['ajuan', 'Kirim proposal', a.tenggat_ajuan]);
    if (a.status === 'didanai' && a.tenggat_kemajuan && !a.kemajuan_selesai) t.push(['kemajuan', 'Laporan kemajuan', a.tenggat_kemajuan]);
    if (a.status === 'didanai' && a.tenggat_akhir && !a.akhir_selesai) t.push(['akhir', 'Laporan akhir', a.tenggat_akhir]);
    for (const [k, l, tg] of t) tambah({ uid: `hibah-${a.id}-${k}`, sumber: 'hibah', judul: `${l}: ${a.judul}`, mulai: iso(tg), href: 'hibah.html' });
  }

  for (const t of d.tindak || [])
    if (t.tenggat && TINDAK_BUKA.has(t.status) && (admin || t.pj_dosen_id === saya?.id))
      tambah({ uid: `tindak-${t.id}`, sumber: 'tindak', judul: `Tindak lanjut: ${t.keputusan}`, mulai: iso(t.tenggat),
        ket: [t.rapat?.judul ? `Rapat: ${t.rapat.judul}` : '', t.pj_nama ? `PJ: ${t.pj_nama}` : ''].filter(Boolean).join('\n'),
        href: `rapat.html?id=${t.rapat_id}` });

  for (const r of d.temuan || [])
    if (r.tenggat && AMI_BUKA.has(r.status) && (admin || (em && String(r.pj_email || '').toLowerCase() === em)))
      tambah({ uid: `ami-${r.id}`, sumber: 'ami', judul: `Temuan AMI ${[r.siklus, r.kode].filter(Boolean).join(' ')}`.trim(),
        mulai: iso(r.tenggat), ket: r.uraian || '' });

  // Tindak lanjut evaluasi pembelajaran (instal-lengkap.sql): admin dan PJ-nya.
  for (const t of d.tindakEval || [])
    if (t.tenggat && t.status !== 'selesai' && (admin || t.pj_id === saya?.id)) {
      const mk = t.evaluasi_mk || {};
      tambah({ uid: `evaluasi-${t.id}`, sumber: 'evaluasi', judul: `Tindak lanjut ${mk.kode_mk || 'evaluasi'}: ${t.rencana}`, mulai: iso(t.tenggat),
        ket: [t.masalah, mk.tahun_akademik ? `${mk.tahun_akademik} ${mk.semester}` : ''].filter(Boolean).join('\n'),
        href: mk.tahun_akademik ? `evaluasi-pembelajaran.html?ta=${encodeURIComponent(mk.tahun_akademik)}&sm=${mk.semester}` : 'evaluasi-pembelajaran.html' });
    }

  return out.sort((a, b) => a.mulai.localeCompare(b.mulai) || String(a.jamMulai || '').localeCompare(String(b.jamMulai || ''))
    || a.judul.localeCompare(b.judul));
}

/** Acara yang berlangsung pada tanggal ISO (acara beberapa hari ikut di tiap harinya). */
export const acaraPada = (acara, t) => acara.filter(a => a.mulai <= t && t <= a.selesai);

const pad = n => String(n).padStart(2, '0');
export const isoTanggal = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

/** Kisi bulan (m = 1..12), minggu mulai Senin: 6 baris x 7 [{ iso, bulanIni }]. */
export function kisiBulan(y, m){
  const awal = new Date(Date.UTC(y, m - 1, 1));
  const geser = (awal.getUTCDay() + 6) % 7;            // Senin = 0
  return Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, i) => {
    const t = new Date(Date.UTC(y, m - 1, 1 - geser + w * 7 + i));
    return { iso: t.toISOString().slice(0, 10), bulanIni: t.getUTCMonth() === m - 1 };
  }));
}

// --- .ics (RFC 5545) -----------------------------------------------------------
const teksIcs = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// Lipat baris > 75 oktet (UTF-8) dengan CRLF + spasi, tanpa memotong karakter.
function lipat(baris){
  const enc = new TextEncoder();
  if (enc.encode(baris).length <= 75) return baris;
  const potong = []; let cur = '', n = 0, batas = 75;
  for (const ch of baris) {
    const b = enc.encode(ch).length;
    if (n + b > batas) { potong.push(cur); cur = ''; n = 0; batas = 74; }
    cur += ch; n += b;
  }
  potong.push(cur);
  return potong.join('\r\n ');
}
const tglIcs = t => t.replace(/-/g, '');
const tambahHari = (t, n) => new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10) + n)).toISOString().slice(0, 10);
// WIB -> UTC: 'YYYY-MM-DD' + 'HH:MM' -> 'YYYYMMDDTHHMMSSZ'.
function utc(t, j, tambahMenit = 0){
  const [h, mi] = j.split(':').map(Number);
  const x = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10), h - 7, mi + tambahMenit));
  return x.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/**
 * Berkas .ics dari daftar acara. o = { nama: nama kalender, domain: untuk UID, kini: Date, situs: URL dasar }.
 * Acara tanpa jam = sepanjang hari (DTEND eksklusif); berjam tanpa jam selesai = 1 jam.
 */
export function keIcs(acara, { nama = 'Kalender prodi', domain = 'cv-prodi', kini = new Date(), situs = '' } = {}){
  const stamp = kini.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//cv-prodi//Kalender kegiatan//ID', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${teksIcs(nama)}`, 'X-WR-TIMEZONE:Asia/Jakarta'];
  for (const a of acara) {
    L.push('BEGIN:VEVENT', `UID:${a.uid}@${domain}`, `DTSTAMP:${stamp}`);
    if (a.jamMulai) {
      L.push(`DTSTART:${utc(a.mulai, a.jamMulai)}`,
        `DTEND:${a.jamSelesai ? utc(a.selesai, a.jamSelesai) : utc(a.selesai, a.jamMulai, 60)}`);
    } else {
      L.push(`DTSTART;VALUE=DATE:${tglIcs(a.mulai)}`, `DTEND;VALUE=DATE:${tglIcs(tambahHari(a.selesai, 1))}`);
    }
    L.push(`SUMMARY:${teksIcs(a.judul)}`);
    if (a.tempat) L.push(`LOCATION:${teksIcs(a.tempat)}`);
    const ket = [a.ket, a.href && !/^https?:/i.test(a.href) && situs ? situs + a.href : ''].filter(Boolean).join('\n');
    if (ket) L.push(`DESCRIPTION:${teksIcs(ket)}`);
    if (/^https?:\/\//i.test(a.href)) L.push(`URL:${a.href}`);
    else if (a.href && situs) L.push(`URL:${situs}${a.href}`);
    L.push(`CATEGORIES:${teksIcs(JENIS_ACARA[a.sumber]?.label || a.sumber)}`, 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(lipat).join('\r\n') + '\r\n';
}
