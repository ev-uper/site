// Cek DOI terdaftar (pemilik 2026-11-29, "kerjakan nomor 1"): pemeriksaan kesehatan situs 28-29 November menemukan 6 DOI yang
// tidak terdaftar di doi.org, sehingga tautan di halaman dosen mati. Sumber: API handle doi.org (CORS terbuka, dicoba dari situs
// terbit 2026-11-29): responseCode 1 = terdaftar, 100 = tidak terdaftar; status lain/galat jaringan = tidak bisa diperiksa
// (bukan berarti salah). Penerbit yang memblokir bot tidak berpengaruh, karena yang dibaca hanya registri DOI.
import { doiBaku } from './tautan-publikasi.js?v=f518b06a';

export const URL_HANDLE = 'https://doi.org/api/handles/';

/** Satu DOI -> { status: 'terdaftar'|'tidak'|'gagal'|'bukan', doi }. ambil = fetch (disuntikkan untuk uji). */
export async function cekDoi(doi, ambil = globalThis.fetch){
  const d = doiBaku(doi);
  if (!d) return { status: String(doi ?? '').trim() ? 'bukan' : 'kosong', doi: '' };
  try {
    const r = await ambil(URL_HANDLE + encodeURI(d));
    const j = await r.json();
    return { status: j?.responseCode === 1 ? 'terdaftar' : j?.responseCode === 100 ? 'tidak' : 'gagal', doi: d };
  } catch {
    return { status: 'gagal', doi: d };
  }
}

/** Pesan di bawah kolom DOI: { kelas: 'ok'|'err'|'', teks }. */
export function pesanDoi(h){
  if (h.status === 'terdaftar') return { kelas: 'ok', teks: `DOI ${h.doi} terdaftar di doi.org.` };
  if (h.status === 'tidak') return { kelas: 'err', teks: `DOI ${h.doi} TIDAK terdaftar di doi.org: tautannya akan mati di situs. `
    + 'Periksa salah ketik (salin dari halaman artikel), atau kosongkan DOI bila jurnal belum mendaftarkannya dan isi Tautan saja.' };
  if (h.status === 'bukan') return { kelas: 'err', teks: 'Isian DOI tidak berbentuk DOI (diawali 10.xxxx/…). Tautan halaman artikel diisi di kolom Tautan.' };
  if (h.status === 'gagal') return { kelas: '', teks: 'DOI belum bisa diperiksa ke doi.org (jaringan); boleh disimpan, periksa lagi nanti.' };
  return { kelas: '', teks: '' };
}

/**
 * Periksa banyak karya berurutan (admin, Karya prodi). xs = [{ id, doi, ... }]; jeda antar-permintaan (ms) supaya tidak
 * membebani doi.org; progres(i, n) dipanggil tiap langkah. -> { tidak: [x + {doi_baku}], bukan: [...], gagal: n, diperiksa: n }.
 */
export async function periksaBanyak(xs, { ambil = globalThis.fetch, jeda = 150, progres = () => {}, tunggu = ms => new Promise(r => setTimeout(r, ms)) } = {}){
  const ada = (xs || []).filter(x => String(x.doi ?? '').trim());
  const out = { tidak: [], bukan: [], gagal: 0, diperiksa: ada.length };
  for (const [i, x] of ada.entries()) {
    progres(i + 1, ada.length);
    const h = await cekDoi(x.doi, ambil);
    if (h.status === 'tidak') out.tidak.push({ ...x, doi_baku: h.doi });
    else if (h.status === 'bukan') out.bukan.push(x);
    else if (h.status === 'gagal') out.gagal++;
    if (i < ada.length - 1 && jeda) await tunggu(jeda);
  }
  return out;
}
