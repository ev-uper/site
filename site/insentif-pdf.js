// Lampiran insentif publikasi sebagai satu PDF (instal-lengkap.sql, pemilik 2026-12-04): formulir pengajuan
// (model yang sama dengan Word, insentif-formulir.js) dengan spesimen tanda tangan pengaju, lalu artikel dan, bila pengaju
// penulis korespondensi, bukti korespondensi. Isi berkas diambil Apps Script (kind insentif_lampiran, hanya dari Drive prodi);
// PDF dirangkai di peramban dengan pdf-lib (versi sama dengan form-yudisium.js). Berkas yang tidak bisa digabung (Word,
// di luar Drive prodi, terlalu besar) menjadi halaman pengganti berisi tautannya. susunLampiranPdf diuji di
// tests/js/insentif-pdf.test.mjs; PDF-nya diperiksa di situs coba.
// 272 (pemilik 2026-12-08, semua tanda tangan = QR): tanda tangan pengaju = QR ke verifikasi-ttd.html (ttd_insentif) dengan nama dan
// tanggal; paraf = "Kode verifikasi XXXXXXXX · hal. n/N" di kaki setiap halaman lampiran. Spesimen gambar (baris 'ttd') diabaikan.
import { teksAman, bungkus } from './form-yudisium.js?v=7e82b731';
import { gambarQR, bubuhkanKaki, QR_TTD_PT } from './stempel-pdf.js?v=f9953f94';
import { tanggalTtd, teksKaki } from './tanda-tangan.js?v=b17de87d';
import { namaBerkasFormulir } from './insentif-formulir.js?v=0ae9ecd2';

export const PDFLIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
export const LABEL_LAMPIRAN = { naskah: 'Artikel', korespondensi: 'Bukti korespondensi' };
const ALASAN = { 'bukan berkas Drive prodi': 'berkas tidak tersimpan di Drive prodi', 'melebihi batas ukuran zip': 'berkas terlalu besar untuk digabung' };

/** Nama berkas: Lampiran_Insentif_<Nama dosen>_<judul singkat>.pdf */
export const namaPdfLampiran = (dosen, judul) => namaBerkasFormulir(dosen, judul).replace(/^Formulir_Insentif/, 'Lampiran_Insentif').replace(/\.docx$/, '.pdf');

const jenisIsi = b => (!b.data ? null : b.mime === 'application/pdf' ? 'pdf' : /^image\/(png|jpeg)$/.test(b.mime || '') ? 'gambar' : null);
const ekstensi = b => ((String(b.name || '').match(/\.(\w{2,5})$/) || [])[1] || '').toUpperCase();

/**
 * Susunan PDF. berkas = hasil Apps Script insentif_lampiran ([{jenis, judul, url, name?, mime?, data?, alasan?}], urut dari
 * insentif_lampiran_url: naskah, korespondensi, lalu 'ttd' = spesimen lama yang diabaikan sejak 272); kurang = jenis wajib yang
 * belum diunggah. Hasil { bagian: [{label, judul, url, jenis: 'pdf'|'gambar'|null, data, alasan}], kurang: [label] }.
 */
export function susunLampiranPdf(berkas = [], kurang = []){
  const bagian = [];
  for (const b of berkas) {
    if (b.jenis === 'ttd') continue;
    const j = jenisIsi(b);
    bagian.push({ label: LABEL_LAMPIRAN[b.jenis] || b.jenis, judul: b.judul || '', url: b.url || '', jenis: j, data: j ? b.data : null,
      alasan: j ? '' : b.data ? `berkas ${ekstensi(b) || 'ini'} tidak bisa digabung ke PDF; unggah versi PDF di bukti karya`
        : ALASAN[b.alasan] || b.alasan || 'berkas tidak bisa diambil' });
  }
  return { bagian, kurang: kurang.map(j => LABEL_LAMPIRAN[j] || j) };
}

const keBytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

// ---------- Penggambar (A4, Helvetica) ----------
const LEBAR = 595.28, TINGGI = 841.89, M = 56, W = LEBAR - 2 * M, WL = Math.round(W * 0.27), PAD = 5, UK = 10, LH = 13;
const INDEN = [0, 18, 30];
// Kotak centang (pemilik 2026-12-08: "bagian checklist dibuat lebih besar"): sisi 10 pt (dulu 7,5), jarak ke teks, tinggi barisnya.
export const KOTAK = { sisi: 10, jarak: 14, baris: LH + 3 };

class Kanvas {
  constructor(L, doc, f, fb){ Object.assign(this, { L, doc, f, fb, hal: null, y: 0 }); }
  baru(){ this.hal = this.doc.addPage([LEBAR, TINGGI]); this.y = TINGGI - M; return this.hal; }
  hitam(){ return this.L.rgb(0, 0, 0); }
  teks(s, x, y, o = {}){ this.hal.drawText(teksAman(s), { x, y, size: o.size || UK, font: o.b ? this.fb : this.f, color: this.hitam() }); }
  lebar(s, o = {}){ return (o.b ? this.fb : this.f).widthOfTextAtSize(teksAman(s), o.size || UK); }
  garis(x1, y1, x2, y2, t = 0.6){ this.hal.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: t, color: this.L.rgb(0.5, 0.5, 0.5) }); }
  // Kotak centang ☐/☒ digambar (WinAnsi tidak punya huruf kotak); y = garis dasar teks.
  kotak(x, y, isi){
    const s = KOTAK.sisi, b = y - 2, t = 1.8;
    this.hal.drawRectangle({ x, y: b, width: s, height: s, borderColor: this.hitam(), borderWidth: 0.9 });
    if (isi) { this.hal.drawLine({ start: { x: x + t, y: b + t }, end: { x: x + s - t, y: b + s - t }, thickness: 1.2, color: this.hitam() });
      this.hal.drawLine({ start: { x: x + t, y: b + s - t }, end: { x: x + s - t, y: b + t }, thickness: 1.2, color: this.hitam() }); }
  }
  paragraf(s, o = {}){
    const size = o.size || UK, lh = size * 1.35;
    for (const t of bungkus(s, o.w ?? W, x => this.lebar(x, o))) { if (this.y - lh < M) this.baru(); this.y -= lh; this.teks(t, o.x ?? M, this.y, o); }
  }
}

// Butir kolom kanan -> potongan baris { h, gambar(x, garisDasar) }; h termasuk jarak sebelum butir.
function potongan(K, isi, w){
  const out = [];
  for (const it of isi) {
    const before = (it.before || 0) / 20, ind = INDEN[it.ind || 0];
    if (it.pilihan) {
      const baris = [[]]; let dx = 0;
      for (const [l, c] of it.pilihan) {
        const lw = KOTAK.jarak + K.lebar(l) + 16;
        if (dx + lw > w - ind && baris.at(-1).length) { baris.push([]); dx = 0; }
        baris.at(-1).push([l, c, dx]); dx += lw;
      }
      baris.forEach((bs, i) => out.push({ h: KOTAK.baris + (i ? 0 : before), gambar: (x, y) => bs.forEach(([l, c, d]) => { K.kotak(x + ind + d, y, c); K.teks(l, x + ind + d + KOTAK.jarak, y); }) }));
    } else if ('kotak' in it) {
      bungkus(it.t, w - KOTAK.jarak, t => K.lebar(t)).forEach((t, i) => out.push({ h: (i ? LH : KOTAK.baris) + (i ? 0 : before), gambar: (x, y) => { if (!i) K.kotak(x, y, it.kotak); K.teks(t, x + KOTAK.jarak, y); } }));
    } else {
      const ls = bungkus(it.t, w - ind, t => K.lebar(t, it));
      (ls.length ? ls : ['']).forEach((t, i) => out.push({ h: LH + (i ? 0 : before), gambar: (x, y) => K.teks(t, x + ind, y, it) }));
    }
  }
  return out;
}

// Satu baris tabel (label | isi). Seperti Word (cantSplit): pindah halaman utuh bila muat di halaman baru; baris yang lebih
// tinggi dari satu halaman dipotong per baris teks.
function barisTabel(K, r){
  const wR = W - WL - 2 * PAD, ps = potongan(K, r.isi, wR);
  const label = bungkus(r.label, WL - 2 * PAD, t => K.lebar(t, { b: true }));
  const hLabel = label.length * LH + 2 * PAD, total = Math.max(hLabel, ps.reduce((s, p) => s + p.h, 0) + 2 * PAD);
  if (K.y - total < M && total <= TINGGI - 2 * M) K.baru();
  let i = 0, pertama = true;
  while (pertama || i < ps.length) {
    let h = 2 * PAD, j = i;
    while (j < ps.length && K.y - (h + ps[j].h) >= M) { h += ps[j].h; j++; }
    if (j === i && i < ps.length) { K.baru(); continue; }
    const tinggi = Math.max(h, pertama ? hLabel : 0), atas = K.y, bawah = atas - tinggi;
    K.garis(M, atas, M + W, atas); K.garis(M, bawah, M + W, bawah);
    K.garis(M, atas, M, bawah); K.garis(M + WL, atas, M + WL, bawah); K.garis(M + W, atas, M + W, bawah);
    if (pertama) label.forEach((t, n) => K.teks(t, M + PAD, atas - PAD - (n + 1) * LH + 3, { b: true }));
    let y = atas - PAD;
    for (let n = i; n < j; n++) { ps[n].gambar(M + WL + PAD, y - ps[n].h + 3); y -= ps[n].h; }
    K.y = bawah; i = j; pertama = false;
  }
}

// ttd = { kode, nama, waktu, matriks } (272) atau null = belum ditandatangani (ruang tanda tangan kosong).
function gambarFormulir(K, model, ttd){
  K.baru();
  const ukJ = 12; K.y -= ukJ;
  K.teks(model.judul, (LEBAR - K.lebar(model.judul, { b: true, size: ukJ })) / 2, K.y, { b: true, size: ukJ });
  K.y -= 18;
  for (const r of model.baris) barisTabel(K, r);
  // Tempat, tanggal, pengaju (tanda tangan QR), lalu catatan; dipindah utuh ke halaman baru bila tidak muat.
  if (K.y - 215 < M) K.baru();
  const kanan = LEBAR - M, nama = `( ${model.pengaju || '..............................'} )`, wN = K.lebar(nama);
  K.y -= 28; K.teks(model.tempat, kanan - K.lebar(model.tempat), K.y);
  K.y -= LH; K.teks('Pengaju', kanan - K.lebar('Pengaju'), K.y);
  const tinggiTtd = ttd ? QR_TTD_PT + 4 : 58, dasarNama = K.y - tinggiTtd - LH;   // QR 20 mm (pemilik 2026-12-08)
  if (ttd) {
    const s = QR_TTD_PT;
    gambarQR(K.hal, ttd.matriks, kanan - wN / 2 - s / 2, dasarNama + LH - 3, s, K.L.rgb);
  }
  K.y = dasarNama; K.teks(nama, kanan - wN, K.y);
  if (ttd) {
    const t = `Ditandatangani secara elektronik, ${tanggalTtd(ttd.waktu)}`, wT = K.lebar(t, { size: 7.5 });
    K.y -= 11; K.teks(t, Math.min(kanan - wN / 2 - wT / 2, kanan - wT), K.y, { size: 7.5 });   // tidak melewati margin kanan
  }
  K.y -= 24; K.teks('Catatan:', M, K.y, { b: true, size: 9 });
  for (const c of model.catatan) K.paragraf(c, { size: 9 });
}

function halamanPengganti(K, judul, baris){
  K.baru(); K.y -= 14;
  K.teks(judul, M, K.y, { b: true, size: 13 }); K.y -= 10;
  for (const b of baris) { K.paragraf(b); K.y -= 6; }
}

/**
 * PDF lampiran (Uint8Array). L = modul pdf-lib; model = modelFormulir(...); s = susunLampiranPdf(...);
 * ttd = { kode, nama, waktu, matriks: matriksQR(alamat verifikasi) } atau null (272).
 * PDF sumber yang gagal dibaca (rusak, terkunci) juga menjadi halaman pengganti.
 */
export const AWALAN_KAKI = 'Lampiran insentif publikasi';
export async function buatLampiranPdf(L, model, s, ttd = null){
  const doc = await L.PDFDocument.create();
  doc.setTitle(`Lampiran insentif publikasi: ${model.baris.find(r => r.label === 'Judul Publikasi')?.isi[0]?.t || ''}`);
  const K = new Kanvas(L, doc, await doc.embedFont(L.StandardFonts.Helvetica), await doc.embedFont(L.StandardFonts.HelveticaBold));
  gambarFormulir(K, model, ttd);
  for (const b of s.bagian) {
    const sebut = `Lampiran: ${b.label}${b.judul && b.judul !== b.label ? ` (${b.judul})` : ''}`;
    if (b.jenis === 'pdf') {
      try {
        const src = await L.PDFDocument.load(keBytes(b.data), { ignoreEncryption: true });
        for (const p of await doc.copyPages(src, src.getPageIndices())) doc.addPage(p);
        continue;
      } catch (e) { b.alasan = 'PDF tidak bisa dibaca atau terkunci'; }
    }
    if (b.jenis === 'gambar' && !b.alasan) {
      K.baru(); K.y -= 12; K.teks(sebut, M, K.y, { b: true, size: 11 });
      const g = b.data.startsWith('iVBOR') ? await doc.embedPng(keBytes(b.data)) : await doc.embedJpg(keBytes(b.data));
      const k = Math.min(W / g.width, (K.y - 12 - M) / g.height, 1.5), w = g.width * k, h = g.height * k;
      K.hal.drawImage(g, { x: M + (W - w) / 2, y: K.y - 12 - h, width: w, height: h });
      continue;
    }
    halamanPengganti(K, sebut, [`Berkas ini tidak ikut digabung: ${b.alasan}.`, b.url ? `Buka berkas: ${b.url}` : ''].filter(Boolean));
  }
  for (const k of s.kurang) halamanPengganti(K, `Lampiran: ${k}`, ['Belum diunggah di bukti karya.']);
  await bubuhkanKaki(doc, L, (i, n) => teksKaki(ttd?.kode, i, n, AWALAN_KAKI));   // 272: kode verifikasi + nomor halaman
  return doc.save();
}
