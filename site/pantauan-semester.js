// Pantauan semester per kelas (pemilik 2026-11-29, "kerjakan nomor 1, pakai opsi a"): satu baris per kelas Penyusunan kelas
// dengan status RPS, jurnal dibandingkan jadwal kuliah, validasi soal, berkas nilai CPL, dan refleksi evaluasi. Fungsi murni;
// halaman pantauan-semester.html memuat datanya dengan hak baca yang sudah ada (tanpa patch SQL).
//
// Jurnal tertinggal (opsi a): pertemuan yang seharusnya sudah lewat = tanggal kuliah kelas itu sampai hari ini menurut jadwal
// kuliah (hari kelas, masa kuliah Kalender akademik atau seluruh semester, tanpa hari libur; aturan pertemuanKuliah), dibatasi
// rencana pertemuan RPS. Tertinggal bila kurangnya >= TOLERANSI_PERTEMUAN (satu pekan keterlambatan mengisi masih wajar, dan
// pekan UTS/UAS dapat tercatat atau tidak). Kelas tanpa jadwal terbaca (opsi b): tertinggal bila pertemuan terakhir (atau awal
// masa kuliah bila belum ada) lebih dari BATAS_HARI_TANPA_JADWAL hari lalu. BAP yang diunggah di Portofolio atau jurnal lengkap
// = selesai (jurnal tidak wajib, 206).
import { pertemuanKuliah, masaDariKalender, rentangSemester } from './jadwal-kuliah.js?v=720065d1';

export const TOLERANSI_PERTEMUAN = 2;
export const BATAS_HARI_TANPA_JADWAL = 14;

const atas = s => String(s ?? '').trim().toUpperCase();
const tglPanjang = t => new Date(t + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const selisihHari = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);

/** Status RPS satu MK dari baris mk_rps: { kode: 'sah'|'revisi'|'diajukan'|'draf'|'dikembalikan'|'belum', label, ok }. */
export function statusRps(r){
  if (!r) return { kode: 'belum', label: 'belum ada', ok: false };
  if (r.status === 'disahkan' && r.sah) return { kode: 'sah', label: 'disahkan', ok: true };
  if (r.sah) return { kode: 'revisi', label: 'disahkan (versi baru sedang disusun)', ok: true };
  const st = r.status || 'draf';
  return { kode: st, label: st === 'diajukan' ? 'diajukan, menunggu Kaprodi' : st === 'dikembalikan' ? 'dikembalikan' : 'draf', ok: false };
}

/**
 * Status jurnal satu kelas. o = { isi: [baris kelas_pertemuan], rencana: jumlah pertemuan RPS, jadwal: [tanggal kuliah kelas itu]
 * atau null bila tanpa jadwal terbaca, mulai: awal masa kuliah, hariIni, bap: berkas BAP Portofolio ada,
 * batal: baris kelas_batal kelas itu [{tanggal, pengganti}] (213) }.
 * Pertemuan batal (213, pemilik 2026-11-29): tanggal batal tidak dihitung, tanggal pengganti dihitung; tanpa jadwal, pembatalan
 * yang sudah lewat dianggap kegiatan terakhir (pengajar sudah melapor).
 * -> { kode: 'selesai'|'tertinggal'|'sesuai'|'belum_mulai', isi, rencana, seharusnya, kurang, dasar: 'jadwal'|'batas', terakhir, batal }.
 */
export function statusJurnal({ isi = [], rencana = 0, jadwal = null, mulai = null, hariIni, bap = false, batal = [] }){
  const n = isi.length;
  const tgl = t => (t ? String(t).slice(0, 10) : null);
  const terakhir = isi.map(x => tgl(x.tanggal)).sort().pop() || null;
  const dasar = jadwal ? 'jadwal' : 'batas';
  let seharusnya = null;
  if (jadwal) {
    // Pengganti hanya dihitung bila tanggal batalnya memang hari kuliah terjadwal (tinjauan kode 2026-11-29): batal yang salah
    // tanggal (bukan hari kuliah) tidak mengurangi apa pun, jadi penggantinya pun tidak boleh menambah target.
    const J = new Set(jadwal), sah = batal.filter(b => J.has(tgl(b.tanggal)));
    const B = new Set(sah.map(b => tgl(b.tanggal)));
    const T = new Set([...jadwal.filter(t => !B.has(t)), ...sah.map(b => tgl(b.pengganti)).filter(Boolean)]);
    seharusnya = [...T].filter(t => t <= hariIni).length;
    if (rencana) seharusnya = Math.min(seharusnya, rencana);
  }
  const out = { isi: n, rencana, seharusnya, kurang: seharusnya == null ? null : Math.max(0, seharusnya - n), dasar, terakhir, batal: batal.length };
  if (bap || (rencana && n >= rencana)) return { ...out, kode: 'selesai' };
  if (jadwal) {
    if (!seharusnya) return { ...out, kode: 'belum_mulai' };
    return { ...out, kode: out.kurang >= TOLERANSI_PERTEMUAN ? 'tertinggal' : 'sesuai' };
  }
  const lapor = batal.map(b => tgl(b.tanggal)).filter(t => t <= hariIni).sort().pop() || null;
  const acuan = [terakhir, lapor].filter(Boolean).sort().pop() || mulai;
  if (!acuan || acuan > hariIni) return { ...out, kode: 'belum_mulai' };
  return { ...out, kode: selisihHari(acuan, hariIni) > BATAS_HARI_TANPA_JADWAL ? 'tertinggal' : 'sesuai' };
}

/** Status validasi soal satu MK dari baris soal_validasi: { kode: 'layak'|'revisi'|'diajukan'|'belum', label, butir: [{asesmen,status}] }. */
export function statusSoal(rows = []){
  const butir = rows.map(r => ({ asesmen: r.asesmen, status: r.status })).sort((a, b) => a.asesmen.localeCompare(b.asesmen));
  if (!butir.length) return { kode: 'belum', label: 'belum diajukan', butir };
  const n = s => butir.filter(b => b.status === s).length;
  const label = [['layak', 'layak'], ['diajukan', 'diajukan'], ['revisi', 'perlu revisi']].filter(([s]) => n(s)).map(([s, l]) => `${n(s)} ${l}`).join(', ');
  return { kode: n('revisi') ? 'revisi' : n('diajukan') ? 'diajukan' : 'layak', label, butir };
}

/** Akhir masa kuliah semester itu (Kalender akademik, atau akhir semester). */
export function akhirMasa(kalender, ta, sm){
  const masa = masaDariKalender(kalender, ta, sm);
  return masa.length ? masa.map(m => m.selesai).sort().pop() : rentangSemester(ta, sm).selesai;
}

/**
 * Baris pantauan satu semester. d = { ta, sm, hariIni, kelas: kelas_kuliah (dengan kelas_dosen), mk: ref_mata_kuliah, rps: mk_rps,
 * rencana: (kurikulum, kode) -> jumlah pertemuan RPS, jadwal: jadwal_kuliah terbaca, sah: jadwal_kuliah_sah, kalender, libur,
 * jurnal: kelas_pertemuan, soal: soal_validasi, ujian: ujian_jadwal, cpl: portofolio_ringkas.kelas, evaluasi: portofolio_ringkas.evaluasi,
 * bap: portofolio_berkas komponen bap, batal: kelas_batal (213), nama: dosen_id -> nama }.
 * -> { baris: [...], akhir: akhir masa kuliah, selesaiMasa: bool }.
 */
export function pantauanSemester(d){
  const { ta, sm, hariIni } = d;
  const kelas = (d.kelas || []).filter(k => k.tahun_akademik === ta && k.semester === sm);
  const M = new Map((d.mk || []).map(m => [`${m.kurikulum}|${m.kode}`, m]));
  const R = new Map((d.rps || []).map(r => [`${r.kurikulum}|${r.kode_mk}`, r]));
  const masa = masaDariKalender(d.kalender || [], ta, sm);
  const mulai = masa.length ? masa[0].mulai : rentangSemester(ta, sm).mulai;
  const akhir = akhirMasa(d.kalender || [], ta, sm), selesaiMasa = hariIni > akhir;
  const jadwalAda = new Set((d.jadwal || []).map(j => j.kelas_id));
  const periodeSah = (d.sah || []).some(s => s.tahun_akademik === ta && s.semester === sm);
  // Jadwal yang belum disahkan pun dipakai untuk pemantauan (pengatur kelas dapat membacanya); tandanya ikut ditampilkan.
  const tanggal = new Map();
  for (const p of pertemuanKuliah({ kelas, kd: [], mk: d.mk || [], jadwal: d.jadwal || [], sah: [{ tahun_akademik: ta, semester: sm }],
    kalender: d.kalender || [], libur: d.libur || [] })) {
    if (!tanggal.has(p.kelas_id)) tanggal.set(p.kelas_id, []);
    tanggal.get(p.kelas_id).push(p.tanggal);
  }
  const nama = d.nama || (id => id);
  const baris = kelas.map(k => {
    const kunci = `${k.kurikulum}|${k.kode_mk}`, m = M.get(kunci) || {};
    const rps = statusRps(R.get(kunci));
    const isi = (d.jurnal || []).filter(j => j.kelas_id === k.id);
    const bap = (d.bap || []).some(b => b.tahun_akademik === ta && b.semester === sm && atas(b.kode_mk) === atas(k.kode_mk) && b.kelas === k.kelas);
    const jurnal = statusJurnal({ isi, rencana: d.rencana ? d.rencana(k.kurikulum, k.kode_mk) : 0,
      jadwal: jadwalAda.has(k.id) ? (tanggal.get(k.id) || []) : null, mulai, hariIni, bap, batal: (d.batal || []).filter(b => b.kelas_id === k.id) });
    const soal = statusSoal((d.soal || []).filter(s => s.tahun_akademik === ta && s.semester === sm && s.kurikulum === k.kurikulum
      && atas(s.kode_mk) === atas(k.kode_mk)));
    const ujian = (d.ujian || []).filter(u => u.kelas_id === k.id).sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)));
    const c = (d.cpl || []).find(x => x.tahun_akademik === ta && x.semester === sm && atas(x.kode_mk) === atas(k.kode_mk) && x.kelas === k.kelas);
    const nilai = !c ? 'tidak_disalin' : c.nilai ? 'ada' : 'belum';
    const refleksi = (d.evaluasi || []).some(e => e.tahun_akademik === ta && e.semester === sm && atas(e.kode_mk) === atas(k.kode_mk) && e.refleksi);
    const pengajar = [...(k.kelas_dosen || [])].sort((a, b) => (a.peran === 'koordinator' ? 0 : 1) - (b.peran === 'koordinator' ? 0 : 1)
      || (a.urutan || 0) - (b.urutan || 0)).map(x => ({ id: x.dosen_id, nama: nama(x.dosen_id), koordinator: x.peran === 'koordinator' }));
    const perhatian = [];
    if (!rps.ok) perhatian.push('RPS belum disahkan');
    if (jurnal.kode === 'tertinggal') perhatian.push('jurnal tertinggal');
    if (soal.kode === 'revisi') perhatian.push('soal perlu revisi');
    const ujianDekat = ujian.find(u => u.tanggal >= hariIni && selisihHari(hariIni, u.tanggal) <= 7);
    if (ujianDekat && soal.kode !== 'layak') perhatian.push(`${ujianDekat.jenis.toUpperCase()} ≤ 7 hari, soal belum layak`);
    if (selesaiMasa && nilai !== 'ada') perhatian.push('nilai CPL belum diunggah');
    if (selesaiMasa && !refleksi) perhatian.push('refleksi evaluasi belum diisi');
    return { id: k.id, kurikulum: k.kurikulum, kode_mk: k.kode_mk, nama_mk: m.nama || '', kelas: k.kelas, pengajar, rps, jurnal,
      jadwalSah: jadwalAda.has(k.id) && periodeSah, soal, ujian, nilai, refleksi, perhatian };
  }).sort((a, b) => a.kode_mk.localeCompare(b.kode_mk) || a.kelas.localeCompare(b.kelas));
  return { baris, akhir, mulai, selesaiMasa };
}

/** Ringkasan angka di atas tabel. */
export function ringkasPantauan(baris = []){
  const mk = new Map();
  for (const b of baris) mk.set(`${b.kurikulum}|${b.kode_mk}`, b);
  const n = f => baris.filter(f).length;
  return { kelas: baris.length, mk: mk.size, rpsSah: [...mk.values()].filter(b => b.rps.ok).length,
    tertinggal: n(b => b.jurnal.kode === 'tertinggal'), jurnalSelesai: n(b => b.jurnal.kode === 'selesai'),
    soalLayak: [...mk.values()].filter(b => b.soal.kode === 'layak').length,
    nilai: n(b => b.nilai === 'ada'), refleksi: [...mk.values()].filter(b => b.refleksi).length, perhatian: n(b => b.perhatian.length) };
}

export const LABEL_JURNAL = { selesai: 'selesai', tertinggal: 'tertinggal', sesuai: 'sesuai jadwal', belum_mulai: 'belum mulai' };
export const LABEL_NILAI = { ada: 'terunggah', belum: 'belum', tidak_disalin: 'belum disalin ke nilai CPL' };

/** Teks jurnal satu baris: "9 dari 16 (seharusnya 11)". */
export function teksJurnal(j){
  const dari = j.rencana ? ` dari ${j.rencana}` : '';
  const harus = j.dasar === 'jadwal' && j.seharusnya ? ` · seharusnya ${j.seharusnya}` : '';
  return `${j.isi}${dari}${harus}${j.batal ? ` · ${j.batal} batal` : ''}`;
}

/** CSV pantauan (pemisah ;) untuk rapat/AMI. */
export function csvPantauan(baris = [], ta = '', sm = ''){
  const sel = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const kepala = ['tahun_akademik', 'semester', 'kurikulum', 'kode_mk', 'nama_mk', 'kelas', 'pengajar', 'rps', 'jurnal_isi', 'jurnal_rencana',
    'jurnal_seharusnya', 'jurnal_status', 'jurnal_dasar', 'soal', 'nilai_cpl', 'refleksi', 'perlu_perhatian', 'jurnal_batal'];
  const rows = baris.map(b => [ta, sm, b.kurikulum, b.kode_mk, b.nama_mk, b.kelas, b.pengajar.map(p => p.nama).join(' | '), b.rps.label,
    b.jurnal.isi, b.jurnal.rencana || '', b.jurnal.seharusnya ?? '', LABEL_JURNAL[b.jurnal.kode], b.jurnal.dasar === 'jadwal' ? 'jadwal kuliah' : `batas ${BATAS_HARI_TANPA_JADWAL} hari`,
    b.soal.label, LABEL_NILAI[b.nilai], b.refleksi ? 'ada' : 'belum', b.perhatian.join(' | '), b.jurnal.batal || '']);
  return [kepala, ...rows].map(r => r.map(sel).join(';')).join('\n');
}

/**
 * Tugas saya: jurnal tertinggal (pemilik 2026-11-29, "kerjakan nomor 2"). d = data pantauanSemester semester berjalan (kelas boleh
 * hanya kelas saya) + { saya, pemantau: admin/Kaprodi/GKM }. Pengajar kelas: satu butir per kelas yang tertinggal; pemantau: satu
 * butir ringkas ke Pantauan semester. Pengingat soal (ujian.js tugasUjian) dan nilai CPL (tugas-saya.js) sudah ada, tidak diulang.
 * Butir per kelas untuk pengajar hanya bila jadwal periode itu sudah disahkan (d.sah; tinjauan kode 2026-11-29): jadwal yang belum
 * sah tidak terbaca dosen (RLS 150), sehingga hitungannya akan berbeda dengan Pantauan admin/Kaprodi.
 * -> [{ jenis: 'jurnal', judul, rinci, href }].
 */
export function tugasJurnal(d){
  const s = d.saya;
  if (!s) return [];
  const { baris } = pantauanSemester(d);
  const tertinggal = baris.filter(b => b.jurnal.kode === 'tertinggal');
  const out = [];
  const periodeSah = (d.sah || []).some(x => x.tahun_akademik === d.ta && x.semester === d.sm);
  for (const b of periodeSah ? tertinggal.filter(b => b.pengajar.some(p => p.id === s.id)) : []) {
    const j = b.jurnal;
    const sebab = j.dasar === 'jadwal'
      ? `${j.isi} pertemuan tercatat, menurut jadwal kuliah seharusnya ${j.seharusnya}`
      : j.terakhir ? `pertemuan terakhir tercatat ${tglPanjang(j.terakhir)}` : 'belum ada pertemuan tercatat';
    out.push({ jenis: 'jurnal', judul: `Jurnal ${b.kode_mk} kelas ${b.kelas} tertinggal`,
      rinci: `${b.nama_mk || b.kode_mk}, ${d.sm} ${d.ta}: ${sebab}. Isi pertemuan yang terlewat, catat pertemuan yang batal, atau unggah BAP di Portofolio.`,
      href: `jurnal-kuliah.html?kelas=${b.id}` });
  }
  if (d.pemantau && tertinggal.length)
    out.push({ jenis: 'jurnal', judul: `${tertinggal.length} kelas jurnal tertinggal`,
      rinci: `${d.sm} ${d.ta}: ${tertinggal.slice(0, 3).map(b => `${b.kode_mk} ${b.kelas}`).join(', ')}${tertinggal.length > 3 ? ', …' : ''}. Lihat Pantauan semester.`,
      href: 'pantauan-semester.html?tampil=perhatian' });
  return out;
}
