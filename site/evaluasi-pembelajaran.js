// Evaluasi pembelajaran per semester (pemilik 2026-11-12; instal-lengkap.sql).
// EDOM per dosen per mata kuliah (skala 0-4, rekap dari kampus), capaian CPL kelas dari ringkasan
// CPL, refleksi dosen (kesesuaian RPS, metode), dan tindak lanjut. Bukti butir 16 komponen II.

export const SEMESTER = ['Ganjil', 'Genap'];
export const AMBANG_BAWAAN = 3;                      // pengaturan.ambang_edom (patch 68), pemilik 2026-11-12
export const RPS = [['sesuai', 'Sesuai RPS'], ['sebagian', 'Sebagian sesuai'], ['tidak', 'Tidak sesuai']];
export const STATUS_TINDAK = [['terbuka', 'Terbuka'], ['proses', 'Dalam proses'], ['selesai', 'Selesai']];
const norm = s => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9@.]+/g, ' ').trim();
export const angka = v => v == null || v === '' ? '—' : (+v).toFixed(2).replace('.', ',');

/** Semester berjalan: Ganjil September–Februari, Genap Maret–Agustus. */
export function semesterKini(kini = new Date()){
  const y = kini.getFullYear(), m = kini.getMonth() + 1;
  if (m >= 9) return { ta: `${y}/${y + 1}`, sm: 'Ganjil' };
  if (m <= 2) return { ta: `${y - 1}/${y}`, sm: 'Ganjil' };
  return { ta: `${y - 1}/${y}`, sm: 'Genap' };
}
export const kunciSemester = (ta, sm) => `${ta} ${sm}`;
/** Urutan semester terbaru dulu: 2025/2026 Genap, 2025/2026 Ganjil, 2024/2025 Genap, ... */
export const urutSemester = (a, b) => b.ta.localeCompare(a.ta) || SEMESTER.indexOf(b.sm) - SEMESTER.indexOf(a.sm);
/** TS (tahun akhir) dari "2025/2026". */
export const tsDariTA = ta => { const m = String(ta || '').match(/^(\d{4})\/(\d{4})$/); return m ? +m[2] : null; };

// ---- Tempel rekap EDOM: kolom kode_mk, dosen (email, NIDN, atau nama), nilai, [responden], [nama_mk].
const POLA_KOLOM = [['kode_mk', /^kode|^kd|kode.?mk/], ['nama_mk', /nama.?mk|mata.?kuliah|^mk$/], ['dosen', /dosen|email|nidn|nama/],
  ['edom', /edom|nilai|indeks|ipk|skor|rata/], ['responden', /respon|jumlah|^n$/]];
const pisah = baris => baris.includes('\t') ? baris.split('\t') : baris.includes(';') ? baris.split(';') : baris.split(',');

/**
 * Baris rekap EDOM dari teks tempelan (Excel/CSV). dosen = baris dosen {id, nama, email, nidn}.
 * Hasil [{ baris, kode_mk, nama_mk, dosen_id, dosen_nama, edom, responden, galat: [] }].
 */
export function bacaTempelEDOM(teks, dosen){
  const rows = String(teks || '').replace(/\r/g, '').split('\n').filter(s => s.trim()).map(s => pisah(s).map(x => x.trim().replace(/^"|"$/g, '')));
  if (!rows.length) return [];
  const kepala = rows[0].map(norm);
  const adaKepala = kepala.some(k => /kode|dosen|edom|nilai|nidn|email/.test(k)) && !rows[0].some(x => /^\d+([.,]\d+)?$/.test(x));
  let kol = { kode_mk: 0, dosen: 1, edom: 2, responden: 3, nama_mk: 4 };
  if (adaKepala) {
    kol = {};
    kepala.forEach((k, i) => { const p = POLA_KOLOM.find(([nama, re]) => kol[nama] == null && re.test(k)); if (p) kol[p[0]] = i; });
  }
  const perEmail = new Map(), perNidn = new Map(), perNama = new Map();
  for (const d of dosen || []) {
    if (d.email) perEmail.set(String(d.email).toLowerCase(), d);
    if (d.nidn) perNidn.set(String(d.nidn).trim(), d);
    if (d.nama) perNama.set(norm(d.nama), d);
  }
  const dilihat = new Set();
  return rows.slice(adaKepala ? 1 : 0).map((sel, i) => {
    const ambil = k => kol[k] == null ? '' : String(sel[kol[k]] ?? '').trim();
    const galat = [];
    const kode = ambil('kode_mk').toUpperCase().replace(/\s+/g, '');
    if (!kode || kode.length > 20) galat.push('kode MK kosong atau lebih dari 20 karakter');
    const kd = ambil('dosen');
    const d = perEmail.get(kd.toLowerCase()) || perNidn.get(kd) || perNama.get(norm(kd)) || null;
    if (!d) galat.push(`dosen "${kd}" tidak dikenal (pakai email, NIDN, atau nama persis seperti di Kelola dosen)`);
    const v = ambil('edom').replace(',', '.');
    const edom = v === '' ? null : Number(v);
    if (edom == null || !Number.isFinite(edom) || edom < 0 || edom > 4) galat.push(`nilai EDOM "${ambil('edom')}" harus 0–4`);
    const rs = ambil('responden');
    const responden = rs === '' ? null : Number(rs);
    if (responden != null && !(Number.isInteger(responden) && responden >= 0)) galat.push('responden harus bilangan bulat');
    const k = `${kode}|${d?.id}`;
    if (!galat.length && dilihat.has(k)) galat.push('MK dan dosen yang sama sudah ada di atas');
    dilihat.add(k);
    return { baris: i + (adaKepala ? 2 : 1), kode_mk: kode, nama_mk: ambil('nama_mk') || null, dosen_id: d?.id || null, dosen_nama: d?.nama || kd,
             edom: galat.length ? null : Math.round(edom * 100) / 100, responden, galat };
  });
}

// ---- CPL kelas dari ringkasan CPL (cpl_ringkasan.data.kelas; term "2025/2026 Ganjil").
const cocokTerm = (term, ta, sm) => { const m = String(term || '').match(/(\d{4})\s*\/\s*(\d{4})\s*(ganjil|genap)/i);
  return !!m && `${m[1]}/${m[2]}` === ta && m[3].toLowerCase() === String(sm).toLowerCase(); };
/** Map kode_mk -> { kelas: [..], belum: ['CPL1 kelas A', ...], terendah } untuk satu semester. */
export function cplPerMK(ringkasan, ta, sm){
  const per = new Map();
  for (const r of ringkasan?.kelas || []) {
    if (!cocokTerm(r.term, ta, sm)) continue;
    const kode = String(r.course_code || '').toUpperCase();
    const x = per.get(kode) || { kelas: new Set(), belum: [], terendah: null };
    x.kelas.add(r.class_name);
    if (r.status === 'BELUM') x.belum.push(`${r.cpl} kelas ${r.class_name}`);
    if (typeof r.share === 'number') x.terendah = x.terendah == null ? r.share : Math.min(x.terendah, r.share);
    per.set(kode, x);
  }
  return per;
}

/**
 * Status satu baris evaluasi. Hasil { alasan: [teks], perlu, tl: 'tidak_perlu' | 'belum' | 'proses' | 'selesai' }.
 * tindak = baris evaluasi_tindak untuk baris ini.
 */
export function statusEvaluasi(e, cpl, ambang = AMBANG_BAWAAN, tindak = []){
  const alasan = [];
  if (e.edom != null && +e.edom < +ambang) alasan.push(`EDOM ${angka(e.edom)} di bawah ${angka(ambang)}`);
  if (cpl?.belum?.length) alasan.push(`CPL belum tercapai: ${cpl.belum.join(', ')}`);
  if (e.rps_sesuai === 'tidak') alasan.push('pelaksanaan tidak sesuai RPS');
  const perlu = alasan.length > 0;
  const tl = !tindak.length ? (perlu ? 'belum' : 'tidak_perlu') : tindak.every(t => t.status === 'selesai') ? 'selesai' : 'proses';
  return { alasan, perlu, tl };
}

/** Rekap satu semester dari baris yang terbaca (admin/pimpinan: semua). */
export function rekapSemester(rows, cplMap, ambang, tindakPer){
  const s = rows.map(e => statusEvaluasi(e, cplMap.get(String(e.kode_mk).toUpperCase()), ambang, tindakPer.get(e.id) || []));
  const edom = rows.filter(e => e.edom != null).map(e => +e.edom);
  return { jumlah: rows.length, berEdom: edom.length, rerata: edom.length ? edom.reduce((a, b) => a + b, 0) / edom.length : null,
    bawah: rows.filter(e => e.edom != null && +e.edom < +ambang).length, rpsTerisi: rows.filter(e => e.rps_sesuai).length,
    perlu: s.filter(x => x.perlu).length, perluBelumTL: s.filter(x => x.tl === 'belum').length, tlSelesai: s.filter(x => x.tl === 'selesai').length };
}

/**
 * Butir Tugas saya dari evaluasi pembelajaran. d = { saya, evaluasi: baris evaluasi_mk milik sendiri,
 * tindakEval: evaluasi_tindak dengan evaluasi_mk {kode_mk, tahun_akademik, semester},
 * perluTL: evaluasi_perlu_tl() (101; milik sendiri, atau semua bagi GKM/admin/pimpinan),
 * tanpaBaris: cpl_belum_tanpa_evaluasi() (101; GKM/admin/pimpinan) }, kini.
 * Hasil [{ jenis, judul, rinci, href, hari }] (hari = ke tenggat; negatif = lewat).
 */
export function tugasEvaluasi(d, kini = new Date()){
  const out = [];
  const milik = (d.evaluasi || []).filter(e => e.dosen_id === d.saya?.id);
  const terbaru = milik.map(e => ({ ta: e.tahun_akademik, sm: e.semester })).sort(urutSemester)[0];
  if (terbaru) {
    const kosong = milik.filter(e => e.tahun_akademik === terbaru.ta && e.semester === terbaru.sm && !e.rps_sesuai);
    if (kosong.length) out.push({ jenis: 'evaluasi', judul: `Evaluasi pembelajaran ${terbaru.ta} ${terbaru.sm}: ${kosong.length} mata kuliah belum diisi`,
      rinci: `${kosong.map(e => e.kode_mk).join(', ')}: kesesuaian dengan RPS dan catatan metode.`,
      href: `evaluasi-pembelajaran.html?ta=${encodeURIComponent(terbaru.ta)}&sm=${terbaru.sm}`, hari: null });
  }
  // OBE O1 (instal-lengkap.sql, pemilik 2026-11-17): mata kuliah saya yang perlu tindak lanjut tetapi belum punya.
  const perlu = d.perluTL || [];
  for (const r of perlu.filter(r => r.dosen_id === d.saya?.id))
    out.push({ jenis: 'evaluasi', judul: `Tindak lanjut evaluasi ${r.kode_mk}${r.nama_mk ? ' ' + r.nama_mk : ''} (${r.tahun_akademik} ${r.semester})`,
      rinci: `${(r.alasan || []).join('; ')}. Isi masalah, penyebab, dan rencana perbaikan.`,
      href: `evaluasi-pembelajaran.html?ta=${encodeURIComponent(r.tahun_akademik)}&sm=${r.semester}`, hari: null });
  // GKM/admin/pimpinan: satu butir ringkas untuk mata kuliah dosen lain dan MK tanpa baris evaluasi.
  const lain = perlu.filter(r => r.dosen_id !== d.saya?.id), tanpa = d.tanpaBaris || [];
  if (lain.length || tanpa.length) out.push({ jenis: 'evaluasi', judul: 'Pantau evaluasi pembelajaran',
    rinci: [lain.length ? `${lain.length} mata kuliah × dosen perlu tindak lanjut tetapi belum punya` : '',
            tanpa.length ? `${tanpa.length} mata kuliah dengan CPL belum tercapai belum punya baris evaluasi (${tanpa.slice(0, 5).map(x => x.kode_mk).join(', ')}${tanpa.length > 5 ? ', …' : ''}); jalankan "Siapkan baris"` : '']
      .filter(Boolean).join('; ') + '.',
    href: 'evaluasi-pembelajaran.html', hari: null });
  const hariIni = Date.UTC(kini.getFullYear(), kini.getMonth(), kini.getDate());
  for (const t of (d.tindakEval || []).filter(t => t.pj_id === d.saya?.id && t.status !== 'selesai')) {
    const [y, m, h] = String(t.tenggat || '').split('-').map(Number);
    const hari = y ? Math.round((Date.UTC(y, m - 1, h) - hariIni) / 864e5) : null;
    const mk = t.evaluasi_mk || {};
    // PJ yang bukan pengampu tidak membaca baris evaluasinya (RLS): kode MK kosong.
    out.push({ jenis: 'evaluasi', judul: `Tindak lanjut${mk.kode_mk ? ' ' + mk.kode_mk : ' evaluasi pembelajaran'}: ${t.rencana}`,
      rinci: `${t.masalah}${mk.tahun_akademik ? ` (${mk.tahun_akademik} ${mk.semester})` : ''}${t.tenggat ? `; tenggat ${t.tenggat.split('-').reverse().join('/')}` : '; tanpa tenggat'}`,
      href: mk.tahun_akademik ? `evaluasi-pembelajaran.html?ta=${encodeURIComponent(mk.tahun_akademik)}&sm=${mk.semester}` : 'evaluasi-pembelajaran.html', hari });
  }
  return out;
}

// ---- Pengingat email (pengingat.html; pemilik 2026-11-12). Aturan tenggat sama dengan tindak lanjut rapat:
// mulai 14 hari sebelum tenggat, berhenti setahun setelah lewat (rapat.js HARI_TINDAK, HARI_LEWAT).
export const HARI_TINDAK_EVAL = 14, HARI_LEWAT_EVAL = 365;
const dituju = d => d && d.email && d.aktif !== false && d.peran !== 'asesor';
const tglID = iso => String(iso || '').slice(0, 10).split('-').reverse().join('/');
const hariKe = (iso, kini) => { const [y, m, h] = String(iso || '').split('-').map(Number);
  return y ? Math.round((Date.UTC(y, m - 1, h) - Date.UTC(kini.getFullYear(), kini.getMonth(), kini.getDate())) / 864e5) : null; };

/** Refleksi belum diisi pada semester terbaru yang punya baris. Hasil { semester: {ta, sm} | null, penerima: [{nama, email, rinci}] }. */
export function penerimaRefleksi(dosen, evaluasi){
  const sem = (evaluasi || []).map(e => ({ ta: e.tahun_akademik, sm: e.semester })).sort(urutSemester)[0] || null;
  if (!sem) return { semester: null, penerima: [] };
  const kosong = (evaluasi || []).filter(e => e.tahun_akademik === sem.ta && e.semester === sem.sm && !e.rps_sesuai);
  const penerima = (dosen || []).filter(dituju).map(d => ({ d, xs: kosong.filter(e => e.dosen_id === d.id) })).filter(x => x.xs.length)
    .map(({ d, xs }) => ({ nama: d.nama, email: d.email, rinci: xs.map(e => `- ${e.kode_mk}${e.nama_mk ? ` ${e.nama_mk}` : ''}`).join('\n') }));
  return { semester: sem, penerima };
}

/** Tindak lanjut evaluasi yang dekat atau lewat tenggat, ke PJ. Hasil { penerima, tanpaPJ: [tindak] }. */
export function penerimaTindakEval(dosen, tindak, kini = new Date()){
  const perId = new Map((dosen || []).map(d => [d.id, d])), per = new Map(), tanpaPJ = [];
  for (const t of tindak || []) {
    if (t.status === 'selesai' || !t.tenggat) continue;
    const h = hariKe(t.tenggat, kini);
    if (h > HARI_TINDAK_EVAL || h < -HARI_LEWAT_EVAL) continue;
    const d = perId.get(t.pj_id);
    if (!dituju(d)) { tanpaPJ.push(t); continue; }
    const mk = t.evaluasi_mk || {};
    if (!per.has(d.email)) per.set(d.email, { nama: d.nama, email: d.email, b: [] });
    per.get(d.email).b.push(`- ${t.rencana}${mk.kode_mk ? ` (${mk.kode_mk} ${mk.tahun_akademik} ${mk.semester})` : ''}; tenggat ${tglID(t.tenggat)}, `
      + (h < 0 ? `lewat ${-h} hari` : h === 0 ? 'hari ini' : `${h} hari lagi`));
  }
  return { penerima: [...per.values()].map(({ b, ...p }) => ({ ...p, rinci: b.join('\n') })), tanpaPJ };
}

/**
 * Baris evaluasi dari Penyusunan kelas (pemilik 2026-11-28): satu baris per MK dan dosen untuk semua dosen kelas
 * (koordinator, anggota team teaching, dan dosen luar DTPS tanpa email), dikenali lewat dosen_id.
 * kelas: kelas_kuliah semester itu; kd: kelas_dosen; mk: ref_mata_kuliah; ada: Set 'KODE|dosen_id' yang sudah punya baris.
 * -> { baru: [{tahun_akademik, semester, kode_mk, nama_mk, dosen_id}], kelas, tanpaDosen: ['KODE kelas'] }
 */
export function barisEvaluasiDariKelas({ ta, sm, kelas = [], kd = [], mk = [], ada = new Set() } = {}){
  const M = new Map(mk.map(m => [`${m.kurikulum}|${m.kode}`, m])), per = new Map(), tanpaDosen = [];
  for (const k of kelas) {
    const ds = kd.filter(x => x.kelas_id === k.id && x.dosen_id);
    if (!ds.length) { tanpaDosen.push(`${k.kode_mk} ${k.kelas}`); continue; }
    const kode = String(k.kode_mk).toUpperCase();
    for (const x of ds) {
      const kunci = `${kode}|${x.dosen_id}`;
      if (ada.has(kunci) || per.has(kunci)) continue;
      per.set(kunci, { tahun_akademik: ta, semester: sm, kode_mk: kode, nama_mk: M.get(`${k.kurikulum}|${k.kode_mk}`)?.nama || null, dosen_id: x.dosen_id });
    }
  }
  return { baru: [...per.values()], kelas: kelas.length, tanpaDosen };
}
