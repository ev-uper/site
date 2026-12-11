// Daftar tarif layanan pengujian satu laboratorium sebagai PDF (pemilik 2026-12-04: halaman lab publik + komersialisasi).
// Data dari <script id="dataTarif"> di halaman lab-<id>-<nama>.html (halaman_publik.halaman_lab_satu); PDF dirangkai di
// peramban dengan pdf-lib (versi sama dengan insentif-pdf.js), dimuat hanya saat tombol ditekan. modelTarif murni dan
// diuji di tests/js/tarif-lab-pdf.test.mjs; gambar PDF diperiksa di peramban.

export const PDFLIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';

/** 1250000 -> 'Rp 1.250.000' (sama dengan halaman_publik.rupiah). */
export function rupiah(n) {
  return 'Rp ' + String(Math.trunc(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Nama berkas: 'Daftar_Tarif_Mekanika_Tanah.pdf' (kata "Laboratorium" di depan dibuang). */
export function namaPdfTarif(lab) {
  const inti = String(lab || '').replace(/^\s*laboratorium\s+/i, '').normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
  return `Daftar_Tarif_${inti || 'Laboratorium'}.pdf`;
}

// Huruf PDF standar (Helvetica) hanya memuat WinAnsi: karakter lain diganti padanan aman agar pembuatan PDF tidak gagal.
const GANTI = { '≥': '>=', '≤': '<=', '≠': '!=', '±': '±', '×': 'x', '−': '-', '‐': '-', '‑': '-', '→': '->', '←': '<-',
  '°': '°', '√': 'akar ', 'Ø': 'Ø', 'ø': 'ø', 'φ': 'phi', 'Φ': 'Phi', 'σ': 'sigma', 'τ': 'tau', 'γ': 'gamma', 'μ': 'mikro',
  'µ': 'µ', '₂': '2', '₃': '3', '⁲': '2', ' ': ' ', '\t': ' ' };
const WIN_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
export function aman(t) {
  return Array.from(String(t ?? '')).map(c => {
    if (GANTI[c] !== undefined) return GANTI[c];
    const k = c.codePointAt(0);
    if ((k >= 0x20 && k <= 0x7e) || (k >= 0xa0 && k <= 0xff) || WIN_EXTRA.includes(c)) return c;
    if (c === '\n' || c === '\r') return ' ';
    return '?';
  }).join('');
}

/**
 * Model daftar tarif dari data halaman lab: {lab, prodi, institusi, kontak, alamat, diperbarui, layanan:[{nama, metode,
 * satuan, lama_kerja, syarat_contoh, keterangan, tarif}]}. Kolom Satuan/Lama/Tarif hanya bila ada isinya (seperti tabel
 * di halaman); tarif kosong -> 'hubungi lab'.
 */
export function modelTarif(d) {
  const ly = (d.layanan || []).filter(s => s && String(s.nama || '').trim());
  const ada = k => ly.some(s => s[k] !== undefined && s[k] !== null && String(s[k]).trim() !== '');
  const kolom = [{ kunci: 'no', judul: 'No.' }, { kunci: 'nama', judul: 'Jenis uji' }];
  if (ada('satuan')) kolom.push({ kunci: 'satuan', judul: 'Satuan' });
  if (ada('lama_kerja')) kolom.push({ kunci: 'lama', judul: 'Lama' });
  const adaTarif = ada('tarif');
  if (adaTarif) kolom.push({ kunci: 'tarif', judul: 'Tarif' });
  const baris = ly.map((s, i) => ({
    no: `${i + 1}.`,
    nama: String(s.nama).trim(),
    rinci: [s.metode, s.syarat_contoh ? `Benda uji: ${s.syarat_contoh}` : '', s.keterangan].map(x => String(x || '').trim()).filter(Boolean),
    satuan: String(s.satuan || '').trim(),
    lama: String(s.lama_kerja || '').trim(),
    tarif: s.tarif !== undefined && s.tarif !== null && s.tarif !== '' ? rupiah(s.tarif) : 'hubungi lab',
  }));
  const catatan = [];
  if (adaTarif) catatan.push('Tarif dalam rupiah dan dapat berubah; pastikan kepada laboratorium saat mengajukan permintaan.');
  if (d.alamat) catatan.push(`Permintaan pengujian dan informasi terbaru: ${d.alamat}`);
  if (d.kontak) catatan.push(`Kontak laboratorium: ${d.kontak}`);
  return {
    judul: 'Daftar Tarif Layanan Pengujian',
    lab: String(d.lab || 'Laboratorium'),
    unit: [d.prodi, d.institusi].map(x => String(x || '').trim()).filter(Boolean).join(', '),
    diperbarui: String(d.diperbarui || '').trim(),
    kolom, baris, catatan,
  };
}

/** Pecah teks menjadi baris selebar w (pt) dengan huruf f ukuran n; kata yang terlalu panjang dipotong paksa. */
function bungkus(teks, f, n, w) {
  const out = [];
  for (const kata of aman(teks).split(/\s+/).filter(Boolean)) {
    let k = kata;
    while (f.widthOfTextAtSize(k, n) > w && k.length > 1) {   // kata lebih lebar dari kolom
      let i = k.length - 1;
      while (i > 1 && f.widthOfTextAtSize(k.slice(0, i), n) > w) i--;
      if (out.length && f.widthOfTextAtSize(`${out[out.length - 1]} ${k.slice(0, i)}`, n) <= w) out[out.length - 1] += ` ${k.slice(0, i)}`;
      else out.push(k.slice(0, i));
      k = k.slice(i);
    }
    const akhir = out[out.length - 1];
    if (akhir !== undefined && f.widthOfTextAtSize(`${akhir} ${k}`, n) <= w) out[out.length - 1] = `${akhir} ${k}`;
    else out.push(k);
  }
  return out.length ? out : [''];
}

/** PDF A4 (Uint8Array). L = modul pdf-lib; m = modelTarif(...). */
export async function buatPdfTarif(L, m) {
  const { PDFDocument, StandardFonts, rgb } = L;
  const doc = await PDFDocument.create();
  doc.setTitle(aman(`${m.judul} - ${m.lab}`));
  doc.setAuthor(aman(m.unit || m.lab));
  const f = await doc.embedFont(StandardFonts.Helvetica), fb = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 48, LEBAR = W - 2 * M;
  const BIRU = rgb(0, 0.157, 0.333), ABU = rgb(0.42, 0.45, 0.5), GARIS = rgb(0.85, 0.87, 0.9), AKSEN = rgb(0.0, 0.62, 0.86);
  const tetap = { no: 24, satuan: 84, lama: 84, tarif: 86 };
  const lebar = Object.fromEntries(m.kolom.map(k => [k.kunci, tetap[k.kunci] || 0]));
  lebar.nama = LEBAR - Object.values(lebar).reduce((a, b) => a + b, 0);
  const PAD = 6, UK = 9.5, UK_KECIL = 8.2, SPASI = 12.5, SPASI_KECIL = 10.5;

  let hal, y;
  const halamanBaru = (pertama) => {
    hal = doc.addPage([W, H]);
    y = H - M;
    if (pertama) {
      hal.drawRectangle({ x: M, y: y - 4, width: 60, height: 4, color: AKSEN });
      y -= 22;
      hal.drawText(aman(m.judul).toUpperCase(), { x: M, y, size: 9, font: fb, color: ABU });
      y -= 22;
      for (const b of bungkus(m.lab, fb, 17, LEBAR)) { hal.drawText(b, { x: M, y, size: 17, font: fb, color: BIRU }); y -= 21; }
      if (m.unit) { hal.drawText(aman(m.unit), { x: M, y: y + 3, size: 10, font: f, color: ABU }); y -= 14; }
      y -= 10;
    }
    // Judul kolom (diulang di tiap halaman).
    let x = M;
    hal.drawRectangle({ x: M, y: y - 6, width: LEBAR, height: 20, color: BIRU });
    for (const k of m.kolom) {
      const t = aman(k.judul);
      const tx = k.kunci === 'tarif' ? x + lebar[k.kunci] - PAD - fb.widthOfTextAtSize(t, 8.5) : x + PAD;
      hal.drawText(t, { x: tx, y: y, size: 8.5, font: fb, color: rgb(1, 1, 1) });
      x += lebar[k.kunci];
    }
    y -= 6 + 4;
  };
  halamanBaru(true);

  for (const r of m.baris) {
    const sel = {};
    for (const k of m.kolom) {
      const w = lebar[k.kunci] - 2 * PAD;
      sel[k.kunci] = k.kunci === 'nama'
        ? { utama: bungkus(r.nama, fb, UK, w), kecil: r.rinci.flatMap(t => bungkus(t, f, UK_KECIL, w)) }
        : { utama: bungkus(r[k.kunci], f, UK, w), kecil: [] };
    }
    const tinggi = Math.max(...Object.values(sel).map(s => s.utama.length * SPASI + s.kecil.length * SPASI_KECIL)) + 2 * PAD;
    if (y - tinggi < M + 40) halamanBaru(false);
    let x = M;
    const atas = y;
    for (const k of m.kolom) {
      const s = sel[k.kunci];
      let ty = atas - PAD - UK;
      for (const b of s.utama) {
        const tebal = k.kunci === 'nama';
        const font = tebal ? fb : f;
        const tx = k.kunci === 'tarif' ? x + lebar[k.kunci] - PAD - font.widthOfTextAtSize(b, UK) : x + PAD;
        hal.drawText(b, { x: tx, y: ty, size: UK, font, color: k.kunci === 'tarif' && r.tarif === 'hubungi lab' ? ABU : rgb(0.1, 0.1, 0.12) });
        ty -= SPASI;
      }
      for (const b of s.kecil) {
        hal.drawText(b, { x: x + PAD, y: ty + 1.5, size: UK_KECIL, font: f, color: ABU });
        ty -= SPASI_KECIL;
      }
      x += lebar[k.kunci];
    }
    y = atas - tinggi;
    hal.drawLine({ start: { x: M, y }, end: { x: M + LEBAR, y }, thickness: 0.6, color: GARIS });
  }

  y -= 16;
  for (const c of m.catatan) {
    const baris = bungkus(c, f, 8.8, LEBAR);
    if (y - baris.length * 12 < M + 20) { halamanBaru(false); y -= 10; }
    for (const b of baris) { hal.drawText(b, { x: M, y, size: 8.8, font: f, color: ABU }); y -= 12; }
    y -= 3;
  }

  const semua = doc.getPages();
  semua.forEach((p, i) => {
    const kiri = aman([m.lab, m.diperbarui ? `diperbarui ${m.diperbarui}` : ''].filter(Boolean).join(' - '));
    p.drawText(kiri.length > 95 ? kiri.slice(0, 94) + '…' : kiri, { x: M, y: 26, size: 7.8, font: f, color: ABU });
    const kanan = `Halaman ${i + 1} dari ${semua.length}`;
    p.drawText(kanan, { x: W - M - f.widthOfTextAtSize(kanan, 7.8), y: 26, size: 7.8, font: f, color: ABU });
  });
  return doc.save();
}
