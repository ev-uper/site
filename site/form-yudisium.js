// Tiga form yudisium dibuat otomatis sebagai PDF di peramban (instal-lengkap.sql, pemilik 2026-12-04).
// Susunan mengikuti berkas Word pemilik (Downloads, 2026-12-04):
//   daftar   = "1. Form Pendaftaran Yudisium": ditandatangani mahasiswa (spesimen) + paraf staf tendik prodi (spesimen paraf
//              admin, 254); tabel "Berkas lampiran" dicentang dari status berkas yudisium yang benar.
//   hapus_mk = "2. Form Penghapusan Mata Kuliah pada Transkrip Nilai": Pemohon (spesimen), Mengetahui Dosen Wali dan
//              Ketua Program Studi (QR verifikasi).
//   fpi      = "3. Form FPI Pengumpulan Draft Publikasi": Dosen Pembimbing I dan II TA (QR verifikasi).
// QR membuka verifikasi-yudisium.html?k=<kode> (yudisium_form_verifikasi). Fungsi murni di atas diuji tests/js/form_yudisium.test.mjs;
// buatPdfForm memuat pdf-lib (versi sama dengan stempel-pdf.js) hanya saat dipakai.

const PDFLIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
// Kop: teks fakultas dan kota dari form pemilik 2026-12-04 (config header.faculty masih kosong); prodi dan institusi dari data.json.
export const KOP_BAWAAN = { fakultas: 'Fakultas Perencanaan Infrastruktur', kota: 'Jakarta' };
export const JUDUL_FORM = {
  daftar: 'Form Pendaftaran Yudisium',
  hapus_mk: 'Formulir Penghapusan Mata Kuliah Pilihan pada Transkrip Nilai',
  fpi: 'Form Pengumpulan Draft Publikasi',
};

/** Teks untuk huruf standar PDF (WinAnsi): huruf beraksen dilepas aksennya, tanda kutip miring jadi lurus, sisanya '?'. */
export function teksAman(s){
  return String(s ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-')
    .replace(/…/g, '...').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
}

/** Bungkus teks menjadi baris selebar `lebar` (ukur = fungsi lebar teks); kata yang lebih panjang dari satu baris dipotong. */
export function bungkus(teks, lebar, ukur){
  const kata = teksAman(teks).split(' ').filter(Boolean), baris = [];
  let kini = '';
  for (let k of kata) {
    while (ukur(k) > lebar && k.length > 1) {   // kata sangat panjang (mis. tautan)
      let n = k.length; while (n > 1 && ukur(k.slice(0, n)) > lebar) n--;
      if (kini) { baris.push(kini); kini = ''; }
      baris.push(k.slice(0, n)); k = k.slice(n);
    }
    const coba = kini ? kini + ' ' + k : k;
    if (ukur(coba) <= lebar) kini = coba; else { if (kini) baris.push(kini); kini = k; }
  }
  if (kini) baris.push(kini);
  return baris.length ? baris : [''];
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
/** Tanggal Indonesia, mis. 4 Desember 2026 (zona WIB). */
export function tanggalForm(t = new Date()){
  const d = typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t) ? new Date(t + 'T12:00:00+07:00') : new Date(t);
  if (Number.isNaN(+d)) return '';
  const w = new Date(d.getTime() + 7 * 3600e3);
  return `${w.getUTCDate()} ${BULAN[w.getUTCMonth()]} ${w.getUTCFullYear()}`;
}

/** Baris tabel "Berkas lampiran" Form Pendaftaran Yudisium (teks dari form pemilik) dan butir yudisium yang mencentangnya.
 *  Tanpa butir = dicentang tendik di kertas (Bukti lunas SPP, foto cetak). */
export const LAMPIRAN_DAFTAR = [
  ['Softfile naskah Tugas Akhir', ['yud_laporan_ta']],
  ['Transkrip nilai resmi mata kuliah minimal 144 sks lulus (nilai minimum C) dengan IPK minimal 2,00', ['yud_transkrip']],
  ['Formulir permohonan penghapusan mata kuliah pilihan', ['yud_hapus_mk']],
  ['Bukti Penilaian Ekstrakurikuler Mahasiswa (PEM) sudah mencapai 1300', ['yud_pem']],
  ['Sertifikat TOEFL dengan nilai minimum 475', ['yud_toefl']],
  ['Bukti bebas pustaka', ['yud_bebas_pustaka']],
  ['Bukti bebas pinjam alat-alat laboratorium', ['yud_bebas_alat_lab']],
  ['Bukti lunas SPP', ['yud_spp']],                                       // 260
  ['Foto Ukuran 4 x 6 sebanyak 4 lembar Hitam Putih dan Warna', ['yud_foto_bw', 'yud_foto_warna']],
  ['Bukti bebas pinjam fasilitas Universitas Lainnya (misalnya: bebas pinjam loker)', ['yud_bebas_fasilitas']],
  ['Bukti mengumpulkan Draft Publikasi', ['yud_form_fpi']],
  ['Foto Ukuran 4 x 6 sebanyak 4 lembar (hard copy), dengan ketentuan: Jenis pas foto hitam putih; Latar belakang warna putih; '
    + 'Bagi wanita memakai blazer warna gelap polos (tanpa motif) dan blus putih; Bagi pria memakai jas warna gelap polos (tanpa motif) '
    + 'dan kemeja putih yang dilengkapi dengan dasi panjang (bukan dasi kupu kupu). Warna dan motif dasi bebas; Memakai kerudung hitam '
    + 'bagi wanita yang memakai kerudung; Fokus pas foto pada wajah sampai dengan setengah dada; Pas foto dikumpulkan diberi nama, NIM, '
    + 'dan nama prodi di bagian belakang; Mahasiswa wajib memperbaharui data pribadi (alamat, email dan nomor telepon aktif) di SIUP '
    + 'dan mengunggah pas foto ke SIUP dengan ukuran (4x6) cm', ['foto_hardcopy']],   // 260: dicentang admin (data.foto_hardcopy)
];

/** Keterangan tiap baris lampiran: 'centang' (semua butirnya benar), 'tidak ada' (penghapusan MK tidak diajukan), atau ''. */
export function keteranganLampiran(statusButir = {}, adaHapusMK = false){
  return LAMPIRAN_DAFTAR.map(([, kode]) => {
    if (!kode.length) return '';
    if (kode[0] === 'yud_hapus_mk' && !adaHapusMK) return 'tidak ada';
    return kode.every(k => statusButir[k] === 'benar') ? 'centang' : '';
  });
}

/** Baris isian identitas Form Pendaftaran Yudisium (label, nilai) dari data.form. */
export function barisDaftar(f = {}, prodi = ''){
  const tl = [f.tempat_lahir, f.tanggal_lahir ? tanggalForm(f.tanggal_lahir) : ''].filter(Boolean).join(', ');
  return {
    identitas: [['Nama Lengkap (sesuai ijazah)', f.nama_ijazah], ['NIM', f.nim], ['Program Studi', prodi], ['Tempat/Tanggal Lahir', tl]],
    ta: [['Judul Tugas Akhir', f.judul], ['Judul Tugas Akhir (dalam Bahasa Inggris)', f.judul_en],
      ['Tempat Penelitian Tugas Akhir', f.tempat_penelitian], ['Dosen Pembimbing I', f.pembimbing_1], ['Dosen Pembimbing II', f.pembimbing_2 || '-'],
      ['Dosen Penguji I', f.penguji_1], ['Dosen Penguji II', f.penguji_2],
      ['Tanggal Sidang Tugas Akhir', f.tanggal_sidang ? tanggalForm(f.tanggal_sidang) : ''],
      ['Nilai Sidang Tugas Akhir', f.nilai_sidang ? `${f.nilai_sidang} (dalam indeks huruf)` : ''],
      ['Tahun Masuk', f.tahun_masuk], ['Lama Studi', f.lama_studi ? `${f.lama_studi} semester` : '']],
  };
}

/** Isian form pendaftaran yang belum diisi mahasiswa (label), untuk peringatan sebelum disimpan/dibuat. */
export const WAJIB_DAFTAR = [['nama_ijazah', 'Nama lengkap (sesuai ijazah)'], ['tempat_lahir', 'Tempat lahir'], ['tanggal_lahir', 'Tanggal lahir'],
  ['judul', 'Judul TA'], ['judul_en', 'Judul TA (Inggris)'], ['tempat_penelitian', 'Tempat penelitian'], ['pembimbing_1', 'Dosen Pembimbing I'],
  ['penguji_1', 'Dosen Penguji I'], ['penguji_2', 'Dosen Penguji II'], ['tanggal_sidang', 'Tanggal sidang'], ['nilai_sidang', 'Nilai sidang'],
  ['tahun_masuk', 'Tahun masuk'], ['lama_studi', 'Lama studi']];
export const kurangDaftar = (f = {}) => WAJIB_DAFTAR.filter(([k]) => !String(f[k] ?? '').trim()).map(([, l]) => l);

/** Data URL gambar -> { bytes, png }. */
export function dariDataUrl(u){
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(String(u || ''));
  if (!m) return null;
  return { png: m[1] === 'png', bytes: Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)) };
}

// ---------- Penggambar PDF ----------
const MARGIN = 56, LEBAR = 595.28, TINGGI = 841.89;

class Kanvas {
  constructor(L, doc, f, fb){ Object.assign(this, { L, doc, f, fb, hal: null, y: 0 }); }
  baru(){ this.hal = this.doc.addPage([LEBAR, TINGGI]); this.y = TINGGI - MARGIN; return this.hal; }
  perlu(h){ if (this.y - h < MARGIN) this.baru(); }
  teks(s, x, y, o = {}){ this.hal.drawText(teksAman(s), { x, y, size: o.size || 10.5, font: o.tebal ? this.fb : this.f, color: this.L.rgb(0, 0, 0) }); }
  lebar(s, o = {}){ return (o.tebal ? this.fb : this.f).widthOfTextAtSize(teksAman(s), o.size || 10.5); }
  paragraf(s, o = {}){
    const x = o.x ?? MARGIN, w = o.w ?? (LEBAR - 2 * MARGIN), size = o.size || 10.5, lh = size * 1.35;
    for (const b of bungkus(s, w, t => this.lebar(t, o))) { this.perlu(lh); this.y -= lh; this.teks(b, x, this.y, o); }
    this.y -= o.spasi ?? 4;
  }
  /** label : nilai (nilai dibungkus di kolom kanan). */
  isian(label, nilai, kolom = 190){
    const size = 10.5, lh = size * 1.35, x2 = MARGIN + kolom + 10, w = LEBAR - MARGIN - x2;
    const bl = bungkus(label, kolom - 4, t => this.lebar(t)), bn = bungkus(nilai || '', w, t => this.lebar(t));
    const n = Math.max(bl.length, bn.length);
    this.perlu(n * lh + 2);
    for (let i = 0; i < n; i++) {
      this.y -= lh;
      if (bl[i]) this.teks(bl[i], MARGIN, this.y);
      if (i === 0) this.teks(':', MARGIN + kolom, this.y);
      if (bn[i]) this.teks(bn[i], x2, this.y);
    }
    this.y -= 3;
  }
  garis(x1, y1, x2, y2, t = 0.7){ this.hal.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: t, color: this.L.rgb(0, 0, 0) }); }
  centang(x, y, s = 9){   // tanda centang digambar (WinAnsi tidak punya ✓)
    this.garis(x, y + s * 0.5, x + s * 0.35, y + s * 0.1, 1.4); this.garis(x + s * 0.35, y + s * 0.1, x + s, y + s * 0.95, 1.4);
  }
  async gambar(img, x, y, wMaks, hMaks){
    if (!img) return;
    const g = img.png ? await this.doc.embedPng(img.bytes) : await this.doc.embedJpg(img.bytes);
    const k = Math.min(wMaks / g.width, hMaks / g.height);
    this.hal.drawImage(g, { x, y, width: g.width * k, height: g.height * k });
  }
}

async function kop(K, judul, o){
  const h = K.baru(), top = TINGGI - 40;
  if (o.logo) await K.gambar({ png: true, bytes: o.logo }, MARGIN, top - 52, 74, 52);
  const xT = MARGIN + 90;
  K.teks(judul, xT, top - 16, { tebal: true, size: 13 });
  K.teks(String(o.fakultas || '').toUpperCase(), xT, top - 32, { size: 9.5 });
  K.teks(('Program Studi ' + (o.prodi || '')).toUpperCase(), xT, top - 45, { size: 9.5 });
  K.garis(MARGIN, top - 60, LEBAR - MARGIN, top - 60, 1.2);
  K.y = top - 74;
  return h;
}

/** Kotak tanda tangan: judul di atas, gambar (spesimen) atau QR, nama, baris kecil (NIM./NIP.). */
async function kotakTtd(K, x, w, judul, o){
  let y = K.y;
  for (const b of [].concat(judul)) { y -= 14; K.teks(b, x, y); }
  const tinggi = 62;
  if (o.qr) { o.gambarQR(K.hal, o.qr, x, y - tinggi - 4, tinggi, K.L.rgb); K.teks('Ditandatangani elektronik', x + tinggi + 6, y - 22, { size: 7.5 });
    if (o.waktu) K.teks(tanggalForm(o.waktu), x + tinggi + 6, y - 32, { size: 7.5 }); }
  else if (o.img) await K.gambar(o.img, x, y - tinggi - 4, Math.min(w, 150), tinggi);
  y -= tinggi + 18;
  K.teks(o.nama ? `(${o.nama})` : '(....................................)', x, y, { tebal: !!o.nama });
  if (o.bawah != null) { y -= 14; K.teks(o.bawah, x, y); }
  return y;
}

/**
 * Buat PDF satu form. Hasil: Uint8Array.
 * jenis: 'daftar' | 'hapus_mk' | 'fpi'
 * d: { nama, nim, prodi, institusi, fakultas?, kota?, logo?: Uint8Array PNG, tanggal?,
 *      daftar: form (data.form), ttd_mhs (data URL), status (kode butir -> status; foto_hardcopy = centang admin), ada_hapus_mk,
 *              paraf (data URL), paraf_nama, foto (data URL foto warna, 260)
 *      hapus_mk: isi (data.hapus_mk)    fpi: isi (data.fpi), judul_ta
 *      qr: { url, matriks(teks) -> Promise<boolean[][]>, gambar(page, m, x, y, s, rgb) } untuk hapus_mk/fpi }
 */
export async function buatPdfForm(jenis, d, lib = null){
  const L = lib || await import(PDFLIB);
  const doc = await L.PDFDocument.create();
  doc.setTitle(teksAman(`${JUDUL_FORM[jenis]} - ${d.nama} (${d.nim})`)); doc.setCreator('Situs program studi');
  const K = new Kanvas(L, doc, await doc.embedFont(L.StandardFonts.Helvetica), await doc.embedFont(L.StandardFonts.HelveticaBold));
  const o = { logo: d.logo, fakultas: d.fakultas || KOP_BAWAAN.fakultas, prodi: d.prodi };
  const kota = d.kota || KOP_BAWAAN.kota, tgl = tanggalForm(d.tanggal || new Date());
  await kop(K, JUDUL_FORM[jenis], o);
  const kiri = MARGIN, kanan = LEBAR / 2 + 20, wKol = LEBAR / 2 - MARGIN - 20;

  if (jenis === 'daftar') {
    const b = barisDaftar({ ...d.form, nim: d.nim }, d.prodi);
    K.paragraf('Yang bertanda tangan di bawah ini:');
    b.identitas.forEach(([l, v]) => K.isian(l, v));
    K.y -= 4; K.paragraf('Informasi Penyusunan Tugas Akhir', { tebal: true });
    b.ta.forEach(([l, v]) => K.isian(l, v));
    K.y -= 4; K.paragraf('Berkas lampiran :');
    const ket = keteranganLampiran(d.status, d.ada_hapus_mk);
    const xNo = MARGIN, xU = MARGIN + 28, xK = LEBAR - MARGIN - 70, wU = xK - xU - 8, lh = 12.5;
    const kepala = () => { K.perlu(20); const yA = K.y; K.y -= lh;
      K.teks('No.', xNo + 2, K.y, { tebal: true }); K.teks('Uraian Kelengkapan', xU + 2, K.y, { tebal: true }); K.teks('Keterangan*', xK + 4, K.y, { tebal: true });
      K.y -= 5; K.garis(MARGIN, yA, LEBAR - MARGIN, yA); K.garis(MARGIN, K.y, LEBAR - MARGIN, K.y); return yA; };
    let yAwal = kepala();
    const tutup = yA => [MARGIN, xU, xK, LEBAR - MARGIN].forEach(x => K.garis(x, yA, x, K.y));
    for (let i = 0; i < LAMPIRAN_DAFTAR.length; i++) {
      const bs = bungkus(LAMPIRAN_DAFTAR[i][0], wU, t => K.lebar(t, { size: 9.5 }));
      const h = bs.length * lh + 5;
      if (K.y - h < MARGIN) { tutup(yAwal); K.baru(); yAwal = kepala(); }
      const yB = K.y;
      K.teks(`${i + 1}.`, xNo + 4, yB - lh, { size: 9.5 });
      bs.forEach((t, j) => K.teks(t, xU + 3, yB - lh * (j + 1), { size: 9.5 }));
      if (ket[i] === 'centang') K.centang(xK + 28, yB - lh - 1);
      else if (ket[i]) K.teks(ket[i], xK + 6, yB - lh, { size: 9 });
      K.y = yB - h; K.garis(MARGIN, K.y, LEBAR - MARGIN, K.y);
    }
    tutup(yAwal);
    K.y -= 4; K.paragraf('(* beri tanda centang jika sudah ada oleh Tenaga Kependidikan Program Studi)', { size: 8.5 });
    K.perlu(175);
    const yT = K.y;
    // Dua kotak pas foto 3 x 4 (seperti form). 260: foto warna yang diunggah mahasiswa (d.foto, data URL PNG/JPEG) ditempel di
    // keduanya, utuh dan di tengah kotak; tanpa foto (atau gambar rusak) kotak berisi teks seperti form kertas.
    let foto = null;
    const f = dariDataUrl(d.foto);
    if (f) try { foto = f.png ? await doc.embedPng(f.bytes) : await doc.embedJpg(f.bytes); } catch { foto = null; }
    [0, 1].forEach(i => { const x = kiri + i * 92, y = yT - 120, w = 80, h = 105;
      if (foto) { const k = Math.min((w - 2) / foto.width, (h - 2) / foto.height), fw = foto.width * k, fh = foto.height * k;
        K.hal.drawImage(foto, { x: x + (w - fw) / 2, y: y + (h - fh) / 2, width: fw, height: fh }); }
      K.hal.drawRectangle({ x, y, width: w, height: h, borderColor: K.L.rgb(0, 0, 0), borderWidth: 0.7 });
      if (!foto) ['Pas foto', '3 x 4', 'Berwarna,', 'background biru'].forEach((t, j) => K.teks(t, x + 6, y + 70 - j * 11, { size: 8 })); });
    K.y = yT; K.teks(`${kota}, ${tgl}`, kanan, K.y - 14);
    K.y -= 14;
    await kotakTtd(K, kanan, wKol, [], { img: dariDataUrl(d.ttd_mhs), nama: d.form?.nama_ijazah || d.nama, bawah: `NIM. ${d.nim}` });
    K.y = yT - 140;
    K.teks('Paraf Staf Tenaga Kependidikan Program Studi:', kiri, K.y, { size: 9 });
    await K.gambar(dariDataUrl(d.paraf), kiri, K.y - 36, 90, 30);
    if (d.paraf_nama) K.teks(d.paraf_nama, kiri, K.y - 46, { size: 8 });
    return doc.save();
  }

  if (jenis === 'hapus_mk') {
    const h = d.isi || {};
    K.paragraf(`Kepada Yth. Dekan ${o.fakultas}`, { spasi: 0 });
    K.paragraf(`${d.institusi || ''},`, { spasi: 0 }); K.paragraf(kota, { spasi: 10 });
    K.paragraf('Dengan hormat, yang bertanda tangan di bawah ini saya :');
    K.isian('Nama', d.nama, 150); K.isian('NIM', d.nim, 150); K.isian('Program Studi', d.prodi, 150);
    K.paragraf(`terkait mata kuliah pilihan yang tercantum pada transkrip nilai kelulusan program Sarjana ${d.institusi || ''}, saya mengajukan `
      + 'permohonan penghapusan mata kuliah pilihan dengan rincian sebagai berikut:');
    [['Jumlah SKS sebelum penghapusan', h.sks_sebelum], ['Jumlah SKS yang dihapus', h.sks_dihapus], ['Jumlah SKS setelah penghapusan', h.sks_sesudah],
      ['IPK sebelum penghapusan', h.ipk_sebelum], ['IPK setelah penghapusan', h.ipk_sesudah]].forEach(([l, v]) => K.isian(l, v == null ? '' : String(v), 190));
    K.paragraf('Berikut daftar mata kuliah yang saya ajukan untuk dihapus');
    const kol = [['No.', 28], ['Kode Mata Kuliah', 80], ['Mata Kuliah Pilihan', 170], ['Semester Mengambil', 90], ['SKS', 40], ['Nilai Index', 0]];
    kol[5][1] = LEBAR - 2 * MARGIN - kol.slice(0, 5).reduce((a, [, w]) => a + w, 0);
    const xs = kol.reduce((a, [, w]) => [...a, a[a.length - 1] + w], [MARGIN]);
    const lh = 12.5, baris = r => {
      const isi = r.map((t, i) => bungkus(t, kol[i][1] - 6, s => K.lebar(s, { size: 9 })));
      const hh = Math.max(...isi.map(x => x.length)) * lh + 5;
      K.perlu(hh); const yB = K.y;
      isi.forEach((ls, i) => ls.forEach((t, j) => K.teks(t, xs[i] + 3, yB - lh * (j + 1), { size: 9 })));
      K.y = yB - hh; K.garis(MARGIN, K.y, LEBAR - MARGIN, K.y); xs.forEach(x => K.garis(x, yB, x, K.y));
    };
    K.perlu(30); K.garis(MARGIN, K.y, LEBAR - MARGIN, K.y);
    baris(kol.map(([t]) => t));
    (h.mk || []).forEach((m, i) => baris([`${i + 1}`, m.kode, m.nama, m.semester, String(m.sks ?? ''), m.nilai]));
    K.y -= 8;
    K.paragraf('Demikian permohonan penghapusan mata kuliah pilihan ini saya buat. Atas perhatian dan kerja samanya saya ucapkan terima kasih.');
    K.perlu(300);
    K.y -= 6; K.teks(`${kota}, ${tgl}`, kanan, K.y - 12); K.y -= 4;
    // Judul dua baris di kedua kolom (kanan: baris kosong) supaya QR wali dan spesimen pemohon sejajar dan tidak bertumpuk.
    const qr = d.qr ? await d.qr.matriks(d.qr.url) : null, yT = K.y;
    const y1 = await kotakTtd(K, kiri, wKol, ['Mengetahui,', 'Dosen Wali'], { qr, gambarQR: d.qr?.gambar, nama: h.sah_wali?.nama, waktu: h.sah_wali?.waktu,
      bawah: `NIP. ${h.sah_wali?.nip || ''}` });
    K.y = yT;
    const y2 = await kotakTtd(K, kanan, wKol, ['', 'Pemohon'], { img: dariDataUrl(d.ttd_mhs), nama: d.nama, bawah: `NIM. ${d.nim}` });
    K.y = Math.min(y1, y2) - 10;
    const xT = LEBAR / 2 - 80;
    await kotakTtd(K, xT, wKol, 'Ketua Program Studi', { qr, gambarQR: d.qr?.gambar, nama: h.sah_kaprodi?.nama, waktu: h.sah_kaprodi?.waktu,
      bawah: `NIP. ${h.sah_kaprodi?.nip || ''}` });
    return doc.save();
  }

  if (jenis === 'fpi') {
    const h = d.isi || {};
    K.paragraf('Yang bertandatangan dibawah ini, Dosen Pembimbing Tugas Akhir dari mahasiswa/i dengan identitas sebagai berikut:');
    [['Nama', d.nama], ['NIM', d.nim], ['Program Studi', d.prodi], ['Fakultas', o.fakultas], ['Judul TA', h.judul_ta || d.judul_ta],
      ['Judul Publikasi', h.judul_publikasi]].forEach(([l, v]) => K.isian(l, v, 110));
    K.y -= 4;
    K.paragraf('telah mengumpulkan draft publikasi dari laporan Tugas Akhir (TA), sesuai dengan format YANG DITENTUKAN OLEH FAKULTAS kepada Dosen Pembimbing.');
    K.paragraf('Demikian surat keterangan ini dibuat untuk dapat dipergunakan sebagaimana mestinya. Atas perhatiannya kami ucapkan terima kasih.');
    K.perlu(190);
    K.y -= 8; K.teks(`${kota}, ${tgl}`, kiri, K.y - 12); K.y -= 16;
    const qr = d.qr ? await d.qr.matriks(d.qr.url) : null, yT = K.y;
    await kotakTtd(K, kiri, wKol, 'Dosen Pembimbing I Tugas Akhir,', { qr, gambarQR: d.qr?.gambar, nama: h.sah_pb1?.nama, waktu: h.sah_pb1?.waktu,
      bawah: `NIP. ${h.sah_pb1?.nip || ''}` });
    K.y = yT;
    await kotakTtd(K, kanan, wKol, 'Dosen Pembimbing II Tugas Akhir,', h.sah_pb2
      ? { qr, gambarQR: d.qr?.gambar, nama: h.sah_pb2.nama, waktu: h.sah_pb2.waktu, bawah: `NIP. ${h.sah_pb2.nip || ''}` }
      : { nama: '-', bawah: '' });
    return doc.save();
  }
  throw new Error('Jenis form tidak dikenal: ' + jenis);
}

/** Muat logo situs (logo.png) sebagai bytes; null bila gagal. */
export async function muatLogo(url = 'logo.png'){
  try { const r = await fetch(url); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; } catch { return null; }
}

/** Uint8Array -> base64 (untuk unggah lewat Apps Script). */
export function keB64Pdf(bytes){
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
