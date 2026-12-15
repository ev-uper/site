// Jadwal berhalangan dosen (instal-lengkap.sql, pemilik 2026-11-20): logika murni halaman
// jadwal-berhalangan.html, dites di Node (tests/js/jadwal_berhalangan.test.mjs).

export const HARI = [[1, 'Senin'], [2, 'Selasa'], [3, 'Rabu'], [4, 'Kamis'], [5, 'Jumat'], [6, 'Sabtu'], [7, 'Minggu']];
export const namaHari = h => (HARI.find(x => x[0] === +h) || [, ''])[1];
/** Jenis berhalangan; termasuk jadwal di luar prodi (pemilik 2026-11-20). */
export const JENIS_HALANGAN = [['prodi_lain', 'Mengajar/tugas di prodi lain'], ['institusi', 'Tugas fakultas/universitas'],
  ['luar', 'Kegiatan di luar kampus'], ['lainnya', 'Lainnya']];
export const namaJenis = j => (JENIS_HALANGAN.find(x => x[0] === j) || [, j || ''])[1];
const jam = t => String(t || '').slice(0, 5);
export const labelSlot = s => (s ? `${s.label} (${jam(s.mulai)}–${jam(s.selesai)})` : 'Sepanjang hari');

/** Hari ISO (1 = Senin ... 7 = Minggu) dari 'YYYY-MM-DD' (tanpa geser zona waktu). */
export function hariISO(tgl){
  const m = String(tgl || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay();
  return d === 0 ? 7 : d;
}

/** Periksa daftar slot sebelum disimpan admin: [{label, mulai, selesai, aktif}] -> daftar pesan galat ([] = baik). */
export function cekSlot(slot = []){
  const g = [], menit = t => { const m = String(t || '').match(/^(\d{1,2})[.:](\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
  slot.forEach((s, i) => {
    const n = `Slot ${i + 1}`, a = menit(s.mulai), b = menit(s.selesai);
    if (!String(s.label || '').trim()) g.push(`${n}: label kosong.`);
    if (a == null || b == null) g.push(`${n}: jam mulai dan selesai diisi (mis. 07.30).`);
    else if (b <= a) g.push(`${n}: jam selesai harus setelah jam mulai.`);
  });
  const aktif = slot.map((s, i) => ({ i, a: menit(s.mulai), b: menit(s.selesai), aktif: s.aktif !== false }))
    .filter(x => x.aktif && x.a != null && x.b != null).sort((x, y) => x.a - y.a);
  for (let k = 1; k < aktif.length; k++) if (aktif[k].a < aktif[k - 1].b) g.push(`Slot ${aktif[k - 1].i + 1} dan ${aktif[k].i + 1} tumpang-tindih.`);
  return g;
}

/** Kelompokkan baris mingguan per sel: Map 'hari|slot_id' -> [baris]. */
export function perSel(mingguan = []){
  const m = new Map();
  for (const r of mingguan) { const k = `${r.hari}|${r.slot_id}`; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  return m;
}

/**
 * Cari slot kosong untuk sekelompok dosen (mis. pembimbing + penguji sidang). Hasil Map 'hari|slot_id' -> [{ dosen_id, jenis,
 * alasan, sumber: 'mingguan'|'tanggal' }] untuk dosen terpilih yang berhalangan; sel tanpa isi = semua bisa.
 * tanggal 'YYYY-MM-DD' (opsional): hanya hari itu, ditambah berhalangan tanggal itu (slot_id null = sepanjang hari).
 */
export function cariSlotKosong({ slot = [], hari = [], mingguan = [], tanggalan = [], dosen = [], tanggal = null } = {}){
  const pilih = new Set(dosen), out = new Map();
  const hs = tanggal ? [hariISO(tanggal)].filter(h => hari.includes(h)) : hari;
  for (const h of hs) for (const s of slot) out.set(`${h}|${s.id}`, []);
  for (const r of mingguan) {
    const k = `${r.hari}|${r.slot_id}`;
    if (pilih.has(r.dosen_id) && out.has(k)) out.get(k).push({ dosen_id: r.dosen_id, jenis: r.jenis, alasan: r.alasan || '', sumber: 'mingguan' });
  }
  if (tanggal) for (const r of tanggalan) {
    if (!pilih.has(r.dosen_id) || r.tanggal !== tanggal) continue;
    for (const s of slot) if (r.slot_id == null || r.slot_id === s.id) {
      const k = `${hs[0]}|${s.id}`;
      if (out.has(k) && !out.get(k).some(x => x.dosen_id === r.dosen_id && x.sumber === 'tanggal'))
        out.get(k).push({ dosen_id: r.dosen_id, jenis: r.jenis, alasan: r.alasan || '', sumber: 'tanggal' });
    }
  }
  return out;
}

// ---------- Rentang tanggal + hari + slot (instal-lengkap.sql, pemilik 2026-11-21) ----------
const tglID = s => String(s || '').split('-').reverse().map(x => x.replace(/^0/, '')).join('/');
export const RENTANG_MAKS_HARI = 366;   // sama dengan batas di patch 135
const selisihHari = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);

/** Periksa isian rentang sebelum disimpan: { mulai, selesai, hari: [..], slot: [..] } -> daftar pesan galat ([] = baik). */
export function cekRentang({ mulai, selesai, hari = [], slot = [] } = {}){
  const g = [], ok = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  if (!ok(mulai)) g.push('Isi tanggal mulai.');
  const akhir = selesai || mulai;
  if (ok(mulai) && !ok(akhir)) g.push('Tanggal selesai tidak sah.');
  if (ok(mulai) && ok(akhir)) {
    const n = selisihHari(mulai, akhir);
    if (n < 0) g.push('Tanggal selesai harus sama atau setelah tanggal mulai.');
    else if (n > RENTANG_MAKS_HARI) g.push(`Rentang paling lama ${RENTANG_MAKS_HARI} hari; isi jadwal semesteran di Jadwal mingguan.`);
    else if (hari.length) {
      const ada = new Set();
      for (let i = 0; i <= Math.min(n, 6); i++) ada.add(hariISO(new Date(Date.parse(mulai + 'T00:00:00Z') + i * 864e5).toISOString().slice(0, 10)));
      if (!hari.some(h => ada.has(+h))) g.push('Hari yang dipilih tidak ada di dalam rentang tanggal itu.');
    }
  }
  if (hari.some(h => !(+h >= 1 && +h <= 7))) g.push('Hari tidak sah.');
  if (slot.length > 30) g.push('Paling banyak 30 slot.');
  return g;
}

/** "1/12/2026–15/1/2027 · Selasa, Kamis · Jam 1, Jam 2" (satu tanggal: tanpa tanda hubung; tanpa hari/slot: semua hari/sepanjang hari). */
export function labelRentang(r = {}, slot = []){
  const tgl = r.mulai === r.selesai || !r.selesai ? tglID(r.mulai) : `${tglID(r.mulai)}–${tglID(r.selesai)}`;
  const hari = r.hari?.length ? r.hari.map(namaHari).join(', ') : (r.mulai === r.selesai || !r.selesai ? namaHari(hariISO(r.mulai)) : 'setiap hari');
  const jam = r.slot_ids?.length ? r.slot_ids.map(id => slot.find(s => s.id === id)?.label || `slot ${id}`).join(', ') : 'sepanjang hari';
  return `${tgl} · ${hari} · ${jam}`;
}

/** Rentang yang berlaku pada satu tanggal, diuraikan seperti baris dosen_berhalangan_tgl: [{dosen_id, tanggal, slot_id|null, jenis, alasan}]. */
export function rentangPadaTanggal(rentang = [], tanggal){
  const h = hariISO(tanggal), out = [];
  if (!h) return out;
  for (const r of rentang) {
    if (!(r.mulai <= tanggal && tanggal <= (r.selesai || r.mulai))) continue;
    if (r.hari?.length && !r.hari.map(Number).includes(h)) continue;
    for (const s of r.slot_ids?.length ? r.slot_ids : [null])
      out.push({ dosen_id: r.dosen_id, tanggal, slot_id: s, jenis: r.jenis, alasan: r.alasan || '', rentang: r.id });
  }
  return out;
}

/** Slot berurutan dari jam awal sampai jam akhir tiap n menit (tombol "Buat slot otomatis", admin; pemilik 2026-11-21:
 *  jam 07-17 per 1 jam). Hasil [{label, mulai, selesai, aktif}] atau galat { galat: '...' }. Nilai jam tidak ditanam di kode. */
export function buatSlot(dari, sampai, menit){
  const ke = t => { const m = String(t || '').match(/^(\d{1,2})[.:](\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
  const ff = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
  const a = ke(dari), b = ke(sampai), d = +menit;
  if (a == null || b == null) return { galat: 'Isi jam awal dan jam akhir (mis. 07:00 dan 17:00).' };
  if (!(d >= 15 && d <= 240)) return { galat: 'Lama slot 15–240 menit.' };
  if (b - a < d) return { galat: 'Jam akhir harus setelah jam awal, paling sedikit satu slot.' };
  const out = [];
  for (let t = a; t + d <= b; t += d) out.push({ label: `Jam ${ff(t).slice(0, 2)}${t % 60 ? '.' + ff(t).slice(3) : ''}`, mulai: ff(t), selesai: ff(t + d), aktif: true });
  return out.length > 30 ? { galat: 'Paling banyak 30 slot; perbesar lama slot.' } : out;
}

// ---------- Kalender bertanggal (pemilik 2026-11-21): seret untuk blok jam pada tanggal tertentu, judul wajib + jenis,
// opsi "ulangi tiap minggu sampai ...". Disimpan sebagai baris dosen_berhalangan_rentang (135): satu tanggal = mulai = selesai,
// berulang = mulai..sampai dengan hari = [hari tanggal itu]. Judul disimpan di kolom alasan. Tanpa SQL baru. ----------

/** 'YYYY-MM-DD' + n hari (tanpa geser zona waktu). */
export const tambahHari = (tgl, n) => new Date(Date.parse(tgl + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

/** Tanggal Senin..Minggu pada minggu yang memuat tgl. */
export function mingguDari(tgl){
  const h = hariISO(tgl);
  if (!h) return [];
  const senin = tambahHari(tgl, 1 - h);
  return [0, 1, 2, 3, 4, 5, 6].map(i => tambahHari(senin, i));
}

/** Id slot berurutan dari a sampai b (urutan daftar slot aktif; arah seret bebas). */
export function slotAntara(slot = [], a, b){
  const i = slot.findIndex(s => s.id === +a), j = slot.findIndex(s => s.id === +b);
  if (i < 0 || j < 0) return [];
  return slot.slice(Math.min(i, j), Math.max(i, j) + 1).map(s => s.id);
}

/**
 * Baris rentang dari blok kalender (pemilik 2026-11-21: juga jam yang sama pada setiap hari terpilih dalam rentang tanggal).
 * { tanggal, sampai, hari: [1..7], slot_ids, judul, jenis } -> { baris: {mulai, selesai, hari, slot_ids, jenis, alasan} } atau
 * { galat: [..] }. Satu tanggal (sampai kosong/sama) = hari null. Rentang: hari wajib dipilih (minimal satu, ada di rentang).
 */
export function blokBaru({ tanggal, sampai = '', hari = [], slot_ids = [], judul = '', jenis = 'lainnya', sepanjang = false } = {}){
  const galat = [], j = String(judul || '').trim(), akhir = sampai || tanggal;
  const rentang = !!sampai && sampai !== tanggal, hs = [...new Set(hari.map(Number))].sort((x, y) => x - y);
  if (!hariISO(tanggal)) galat.push('Tanggal tidak sah.');
  if (!sepanjang && !slot_ids.length) galat.push('Pilih jam dengan menyeret pada kalender, atau centang Sepanjang hari.');
  if (!j) galat.push('Isi judul, mis. "Mengajar Teknik Lingkungan".');
  if (j.length > 200) galat.push('Judul paling panjang 200 huruf.');
  if (!JENIS_HALANGAN.some(([k]) => k === jenis)) galat.push('Jenis tidak sah.');
  if (rentang && !hs.length) galat.push('Centang minimal satu hari.');
  if (hariISO(tanggal)) galat.push(...cekRentang({ mulai: tanggal, selesai: akhir, hari: rentang ? hs : [], slot: sepanjang ? [] : slot_ids })
    .map(g => g.replace('isi jadwal semesteran di Jadwal mingguan', 'pecah menjadi beberapa blok')));
  if (galat.length) return { galat: [...new Set(galat)] };
  // Sepanjang hari (pemilik 2026-11-21) = slot_ids null, sama dengan isian formulir tanpa jam dicentang.
  return { baris: { mulai: tanggal, selesai: akhir, hari: rentang ? hs : null, slot_ids: sepanjang ? null : [...slot_ids], jenis, alasan: j } };
}

/**
 * Isi kalender: Map 'tanggal|slot_id' -> [{ sumber: 'blok'|'tanggal'|'mingguan', id, judul, jenis, ulang }] untuk tanggal dan slot
 * yang diberikan. rentang (135) dan tanggalan (132, slot_id null = sepanjang hari) per tanggal; mingguan (132) dipakai bila
 * semesterDari(tanggal) cocok dengan {ta, sm} barisnya.
 */
export function isiKalender({ tanggal = [], slot = [], rentang = [], tanggalan = [], mingguan = [], semesterDari = null } = {}){
  const out = new Map();
  const tambah = (t, sid, x) => { const k = `${t}|${sid}`; if (!out.has(k)) out.set(k, []); out.get(k).push(x); };
  for (const t of tanggal) {
    for (const r of rentang) {
      if (!(r.mulai <= t && t <= (r.selesai || r.mulai))) continue;
      if (r.hari?.length && !r.hari.map(Number).includes(hariISO(t))) continue;
      const ulang = (r.selesai || r.mulai) !== r.mulai;
      for (const s of slot) if (!r.slot_ids?.length || r.slot_ids.includes(s.id))
        tambah(t, s.id, { sumber: 'blok', id: r.id, judul: r.alasan || '', jenis: r.jenis, ulang, mulai: r.mulai, selesai: r.selesai || r.mulai });
    }
    for (const r of tanggalan) if (r.tanggal === t)
      for (const s of slot) if (r.slot_id == null || r.slot_id === s.id) tambah(t, s.id, { sumber: 'tanggal', id: r.id, judul: r.alasan || '', jenis: r.jenis });
    const sem = semesterDari ? semesterDari(t) : null;
    if (sem) for (const r of mingguan)
      if (r.tahun_akademik === sem.ta && r.semester === sem.sm && +r.hari === hariISO(t))
        for (const s of slot) if (r.slot_id === s.id) tambah(t, s.id, { sumber: 'mingguan', id: r.id, judul: r.alasan || '', jenis: r.jenis });
  }
  return out;
}

/**
 * Semua dosen dalam satu pekan bertanggal (pemilik 2026-12-02: "per pekannya bisa cek jadwal dosen berhalangan ... difilter
 * berdasarkan dosen"). Untuk tiap dosen di `dosen` (id), isiKalender atas isiannya sendiri; satu entri per dosen per sel, sumber
 * terkuat dulu (blok > tanggal > mingguan). Hasil Map 'tanggal|slot_id' -> [{ dosen_id, sumber, ket }] dalam urutan `dosen`.
 */
export function isiPekanSemua({ tanggal = [], slot = [], dosen = [], mingguan = [], tanggalan = [], rentang = [], semesterDari = null } = {}){
  const URUT = { blok: 0, tanggal: 1, mingguan: 2 }, out = new Map();
  const per = (xs, id) => xs.filter(r => r.dosen_id === id);
  for (const id of dosen) {
    const m = isiKalender({ tanggal, slot, rentang: per(rentang, id), tanggalan: per(tanggalan, id), mingguan: per(mingguan, id), semesterDari });
    for (const [k, xs] of m) {
      const ys = [...xs].sort((a, b) => URUT[a.sumber] - URUT[b.sumber]);
      const ket = [...new Set(ys.map(y => `${namaJenis(y.jenis)}${y.judul ? ': ' + y.judul : ''}`))].join('; ');
      if (!out.has(k)) out.set(k, []);
      out.get(k).push({ dosen_id: id, sumber: ys[0].sumber, ket });
    }
  }
  return out;
}

// ---------- Ekspor Excel berhalangan untuk pengatur jadwal (pemilik 2026-11-21, tahap 1 penyusunan jadwal) ----------
export const EKSPOR_MAKS_HARI = 200;
const jam5 = t => String(t || '').slice(0, 5);

/**
 * Isi lembar Excel. dosen [{id, nama}], slot aktif berurutan, mingguan (132, satu semester), tanggalan (132), rentang (135),
 * dari..sampai 'YYYY-MM-DD' (paling lama EKSPOR_MAKS_HARI hari), hariAktif [1..7]. Hasil { mingguan: [[..]], tanggal: [[..]], galat }.
 * Lembar Tanggal: slot bersambung dengan isian yang sama digabung menjadi satu baris jam mulai-selesai.
 */
export function barisEkspor({ dosen = [], slot = [], mingguan = [], tanggalan = [], rentang = [], dari, sampai, hariAktif = [1, 2, 3, 4, 5] } = {}){
  const nama = id => dosen.find(d => d.id === id)?.nama || '?';
  const urutSlot = new Map(slot.map((s, i) => [s.id, i]));
  const M = [['Dosen', 'Hari', 'Slot', 'Mulai', 'Selesai', 'Jenis', 'Judul/alasan']];
  [...mingguan].filter(r => urutSlot.has(r.slot_id))
    .sort((a, b) => nama(a.dosen_id).localeCompare(nama(b.dosen_id)) || a.hari - b.hari || urutSlot.get(a.slot_id) - urutSlot.get(b.slot_id))
    .forEach(r => { const s = slot[urutSlot.get(r.slot_id)];
      M.push([nama(r.dosen_id), namaHari(r.hari), s.label, jam5(s.mulai), jam5(s.selesai), namaJenis(r.jenis), r.alasan || '']); });
  const T = [['Dosen', 'Tanggal', 'Hari', 'Mulai', 'Selesai', 'Jenis', 'Judul/alasan', 'Sumber']];
  if (!hariISO(dari) || !hariISO(sampai) || sampai < dari) return { mingguan: M, tanggal: T, galat: 'Isi rentang tanggal ekspor.' };
  if (selisihHari(dari, sampai) > EKSPOR_MAKS_HARI) return { mingguan: M, tanggal: T, galat: `Rentang ekspor paling lama ${EKSPOR_MAKS_HARI} hari.` };
  const tgl = [];
  for (let t = dari; t <= sampai; t = tambahHari(t, 1)) if (hariAktif.includes(hariISO(t))) tgl.push(t);
  const SUMBER = { blok: 'Kalender/rentang', tanggal: 'Isian tanggal' };
  for (const d of [...dosen].sort((a, b) => a.nama.localeCompare(b.nama))) {
    const isi = isiKalender({ tanggal: tgl, slot, rentang: rentang.filter(r => r.dosen_id === d.id), tanggalan: tanggalan.filter(r => r.dosen_id === d.id) });
    for (const t of tgl) {
      let kini = null;
      const tutup = () => { if (kini) T.push([d.nama, t, namaHari(hariISO(t)), jam5(kini.mulai), jam5(kini.selesai), namaJenis(kini.jenis), kini.judul, SUMBER[kini.sumber]]); kini = null; };
      for (const s of slot) {
        const x = (isi.get(`${t}|${s.id}`) || [])[0];
        if (x && kini && kini.sumber === x.sumber && kini.id === x.id) { kini.selesai = s.selesai; continue; }
        tutup();
        if (x) kini = { ...x, mulai: s.mulai, selesai: s.selesai };
      }
      tutup();
    }
  }
  return { mingguan: M, tanggal: T, galat: '' };
}

/**
 * Ringkasan sebelum disimpan (pemilik 2026-11-21: blok "Senin saja tiap pekan" sempat tersimpan untuk setiap hari).
 * { tanggal, sampai, hari: [1..7], slot_ids, sepanjang } + slot -> "setiap Senin, 07:00–08:30, 30/11/2026 s.d. 18/1/2027 (8 kali)".
 * Satu tanggal: "Senin 30/11/2026, 07:00–08:30". Hari kosong pada rentang: "SETIAP HARI ..." (huruf besar sebagai peringatan).
 */
export function ringkasBlok({ tanggal, sampai = '', hari = [], slot_ids = [], sepanjang = false } = {}, slot = []){
  if (!hariISO(tanggal)) return '';
  const ss = slot.filter(s => (slot_ids || []).includes(s.id));
  const jam = sepanjang || !ss.length ? 'sepanjang hari' : `${jam5(ss[0].mulai)}–${jam5(ss[ss.length - 1].selesai)}`;
  const akhir = sampai || tanggal;
  if (akhir <= tanggal) return `${namaHari(hariISO(tanggal))} ${tglID(tanggal)}, ${jam}`;
  const hs = [...new Set(hari.map(Number))].sort((a, b) => a - b);
  let n = 0;
  for (let t = tanggal; t <= akhir && n < 400; t = tambahHari(t, 1)) if (!hs.length || hs.includes(hariISO(t))) n++;
  const siapa = hs.length ? `setiap ${hs.map(namaHari).join(', ')}` : 'SETIAP HARI (termasuk Sabtu dan Minggu)';
  return `${siapa}, ${jam}, ${tglID(tanggal)} s.d. ${tglID(akhir)} (${n} kali)`;
}

// ---------- Kelengkapan isian per dosen (instal-lengkap.sql, pemilik 2026-11-21) ----------
/** Rentang tanggal semester (sama dengan semester_tanggal di 138): Ganjil 1 Sep - akhir Feb, Genap 1 Mar - 31 Agu. */
export function tanggalSemester(ta, sm){
  const m = String(ta || '').match(/^(\d{4})\/(\d{4})$/);
  if (!m) return null;
  const b = +m[2];
  if (sm === 'Genap') return { dari: `${b}-03-01`, sampai: `${b}-08-31` };
  const kabisat = (b % 4 === 0 && b % 100 !== 0) || b % 400 === 0;
  return { dari: `${m[1]}-09-01`, sampai: `${b}-02-${kabisat ? 29 : 28}` };
}
/** Semester sesudah { ta, sm }. */
export function semesterBerikut({ ta, sm }){
  const a = +String(ta).slice(0, 4);
  return sm === 'Ganjil' ? { ta, sm: 'Genap' } : { ta: `${a + 1}/${a + 2}`, sm: 'Ganjil' };
}
/** Dosen yang diminta mengisi: DTPS aktif (pemilik 2026-12-16: staf dan non-DTPS tidak), bukan asesor atau pimpinan di luar prodi. */
export const wajibIsi = d => d && d.aktif !== false && d.dtps !== false && !['asesor', 'pimpinan'].includes(d.peran);
export const LABEL_KELENGKAPAN = { lengkap: 'lengkap', diisi: 'diisi, belum ditandai lengkap', belum: 'belum ada isian' };

/**
 * Status isian berhalangan tiap dosen untuk semester { ta, sm }: lengkap (ditandai, 140) | diisi (ada isian mingguan semester
 * itu, atau isian tanggal/rentang yang jatuh di semester itu) | belum. -> { baris: [{ dosen, status, mingguan, tanggal,
 * dikonfirmasi_pada }], ringkas: { lengkap, diisi, belum, n } }; urut belum, diisi, lengkap, lalu nama.
 */
export function kelengkapanBerhalangan({ dosen = [], mingguan = [], tanggalan = [], rentang = [], konfirmasi = [], ta, sm } = {}){
  const s = tanggalSemester(ta, sm);
  const di = t => s && t >= s.dari && t <= s.sampai;
  const kena = (a, b) => s && a <= s.sampai && (b || a) >= s.dari;
  const urut = { belum: 0, diisi: 1, lengkap: 2 };
  const baris = dosen.filter(wajibIsi).map(d => {
    const k = konfirmasi.find(x => x.dosen_id === d.id && x.tahun_akademik === ta && x.semester === sm);
    const nMg = mingguan.filter(r => r.dosen_id === d.id && r.tahun_akademik === ta && r.semester === sm).length;
    const nTg = tanggalan.filter(r => r.dosen_id === d.id && di(r.tanggal)).length
      + rentang.filter(r => r.dosen_id === d.id && kena(r.mulai, r.selesai)).length;
    return { dosen: d, status: k ? 'lengkap' : nMg + nTg ? 'diisi' : 'belum', mingguan: nMg, tanggal: nTg, dikonfirmasi_pada: k?.dikonfirmasi_pada || null };
  }).sort((a, b) => urut[a.status] - urut[b.status] || String(a.dosen.nama || '').localeCompare(String(b.dosen.nama || '')));
  const hit = st => baris.filter(x => x.status === st).length;
  return { baris, ringkas: { lengkap: hit('lengkap'), diisi: hit('diisi'), belum: hit('belum'), n: baris.length } };
}

/** Penerima pengingat: dosen yang belum lengkap dan punya email. -> [{ nama, email, rinci }] */
export function penerimaBerhalangan(kel, { ta, sm } = {}){
  return (kel?.baris || []).filter(x => x.status !== 'lengkap' && x.dosen.email)
    .map(x => ({ nama: x.dosen.nama, email: x.dosen.email,
      rinci: `- Semester ${sm} ${ta}: ${x.status === 'diisi' ? `${x.mingguan + x.tanggal} isian, belum ditandai lengkap` : 'belum ada isian dan belum ditandai lengkap'}` }));
}
