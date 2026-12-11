// 273 (pemilik 2026-12-08): sidik SHA-256 berkas PDF bertanda tangan QR.
// Pembuat berkas (peramban) mencatat sidik sebelum berkas disimpan/diunduh (sidik_catat); halaman verifikasi menghitung
// sidik berkas yang diterima di peramban pemeriksa (berkas tidak diunggah) dan mencocokkannya (sidik_cek, publik).

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** SHA-256 heksadesimal huruf kecil dari Uint8Array/ArrayBuffer. */
export async function sidikBytes(bytes){
  const h = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export const b64KeBytes = b64 => Uint8Array.from(atob(String(b64 || '')), c => c.charCodeAt(0));
/** Galat karena patch 273 belum dijalankan (fungsi belum ada): berkas tetap dibuat, tanpa sidik. */
export const belumAda273 = e => /sidik_catat|sidik_cek|schema cache|could not find the function/i.test(e?.message || '');

/** Catat sidik berkas (sumber 'ttd' | 'mhs' | 'yudisium'). Hasil: sidik, atau null bila patch 273 belum ada. Galat lain dilempar. */
export async function catatSidik(sb, sumber, kode, bytes){
  const sidik = await sidikBytes(bytes);
  const { error } = await sb.rpc('sidik_catat', { p_sumber: sumber, p_kode: String(kode || '').toLowerCase(), p_sidik: sidik });
  if (error && !belumAda273(error)) throw new Error('Sidik berkas gagal dicatat: ' + error.message);
  return error ? null : sidik;
}

export const KET_SIDIK = {
  insentif: 'lampiran insentif publikasi', dokumen: 'dokumen bertanda tangan Kaprodi', wali: 'formulir yang dibubuhi QR dosen wali',
  kaprodi: 'formulir yang dibubuhi QR Kaprodi', hapus_mk: 'form penghapusan mata kuliah', fpi: 'form pengumpulan draft publikasi',
};
const waktu = w => (w ? new Date(w).toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  timeZone: 'Asia/Jakarta' }) + ' WIB' : '');

/** Teks hasil pemeriksaan (murni, untuk diuji). r = hasil sidik_cek. tambahan(r) = kalimat khusus halaman (boleh kosong). */
export function teksHasilSidik(r, tambahan = () => ''){
  if (r?.cocok) return { ok: true, judul: 'Berkas asli',
    isi: `Isi berkas ini sama persis dengan ${KET_SIDIK[r.ket] || 'berkas'} yang dibuat sistem pada ${waktu(r.dibuat)}. ${tambahan(r) || ''}`.trim() };
  if (r?.ada) return { ok: false, judul: 'Bukan berkas asli',
    isi: 'Isi berkas ini berbeda dari berkas yang dibuat sistem untuk kode ini: mungkin sudah diubah, dipotong atau ditempel, digabung, '
      + 'atau disimpan ulang dengan aplikasi lain. Mintalah berkas asli dari pengirimnya.' };
  return { ok: false, judul: 'Belum bisa diperiksa',
    isi: 'Belum ada sidik berkas tercatat untuk kode ini (berkas dibuat sebelum pemeriksaan berkas tersedia, 8 Desember 2026). '
      + 'Cocokkan isinya dengan data di atas.' };
}

/** Kotak "Periksa berkas PDF" di bawah hasil verifikasi. el = elemen wadah; kode = kode QR. */
export function pasangPeriksaBerkas(el, sb, kode, tambahan){
  const kotak = document.createElement('div');
  kotak.className = 'periksa-berkas';
  kotak.style.cssText = 'margin-top:14px;padding:12px 14px;border:1px solid #c9d3df;border-radius:8px;background:#fff';
  kotak.innerHTML = `<h3 style="margin:0 0 4px;font-size:1rem">Periksa berkas PDF</h3>
    <p class="ket" style="margin:0 0 8px">Punya berkas PDF-nya? Pilih berkas itu untuk memastikan isinya sama persis dengan yang dibuat sistem
      (tidak dipotong, ditempel, atau diubah). Berkas diperiksa di peramban Anda dan <b>tidak diunggah</b>. Berkas cetak atau hasil pindai
      tidak bisa diperiksa dengan cara ini; cocokkan isinya dengan data di atas.</p>
    <input type="file" accept="application/pdf,.pdf" aria-label="Pilih berkas PDF untuk diperiksa">
    <div class="hasil-sidik" role="status" aria-live="polite" style="margin-top:8px"></div>`;
  el.appendChild(kotak);
  const masukan = kotak.querySelector('input'), out = kotak.querySelector('.hasil-sidik');
  masukan.onchange = async () => {
    const f = masukan.files[0];
    if (!f) return;
    out.textContent = 'Memeriksa…';
    try {
      const sidik = await sidikBytes(await f.arrayBuffer());
      const { data, error } = await sb.rpc('sidik_cek', { p_kode: String(kode).toLowerCase(), p_sidik: sidik });
      if (error) throw new Error(belumAda273(error) ? 'Pemeriksaan berkas belum tersedia.' : error.message);
      const t = teksHasilSidik(data, tambahan);
      out.innerHTML = `<div class="hasil ${t.ok ? 'ok' : 'tidak'}" style="margin:0"><b>${esc(t.judul)}</b>: ${esc(t.isi)}
        <div class="ket">Berkas: ${esc(f.name)}</div></div>`;
    } catch (e) { out.innerHTML = `<div class="hasil tidak" style="margin:0">${esc(e.message)}</div>`; }
  };
  return kotak;
}
