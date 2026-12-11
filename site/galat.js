/* Pencatat galat halaman (instal-lengkap.sql, pemilik 2026-12-02).
   Skrip klasik (bukan modul), dimuat tepat sesudah config.js, supaya tetap berjalan ketika modul halaman gagal dimuat
   atau gagal diurai (mis. deklarasi ganda). Mengirim galat JavaScript, janji gagal tanpa penanganan, dan skrip/gaya
   yang gagal dimuat ke galat_catat(); admin melihatnya di Dasbor (Kesehatan sistem dan daftar Galat halaman).
   Privasi: halaman tanpa query/hash, tanpa identitas pengguna. Tidak pernah melempar galat sendiri.
   Logika murni (galatHalaman.saring) dites di Node: tests/js/galat.test.mjs. */
(function (w) {
  'use strict';
  var MAKS_PER_HALAMAN = 5;
  var ABAIKAN = [
    /^script error\.?$/i,                                   // galat lintas asal tanpa rincian
    /resizeobserver loop/i,                                 // peringatan tata letak peramban, bukan kerusakan
    /^(typeerror: )?(failed to fetch|load failed|networkerror when attempting to fetch resource\.?)$/i,  // koneksi putus
    /^aborterror\b|the (user|operation) aborted/i,          // permintaan dibatalkan (pindah halaman)
  ];

  function tanpaQuery(s) { return String(s || '').replace(/[?#][^\s:)]*/g, ''); }

  // Sumber diterima bila dari situs sendiri, CDN pustaka (jsdelivr), atau kosong (galat urai skrip sebaris).
  function sumberSendiri(berkas, asal) {
    var f = String(berkas || '');
    if (!f) return true;
    if (asal && f.indexOf(asal) === 0) return true;
    return /^https:\/\/cdn\.jsdelivr\.net\//.test(f);
  }

  /** Isian galat_catat, atau null bila dilewati. g = {jenis, pesan, berkas, baris, kolom, tumpukan}; lok = {origin, pathname, hostname}. */
  function saring(g, lok, ua) {
    g = g || {}; lok = lok || {};
    var host = String(lok.hostname || '');
    if (/^(localhost|127\.0\.0\.1|\[::1\])$|\.localhost$|\.test$/.test(host)) return null;   // situs coba / uji lokal
    if (/bot|crawl|spider|headless|lighthouse/i.test(String(ua || ''))) return null;
    var jenis = g.jenis === 'janji' || g.jenis === 'muat' ? g.jenis : 'galat';
    var pesan = String(g.pesan || '').replace(/\s+/g, ' ').trim().slice(0, 500);
    if (!pesan) return null;
    for (var i = 0; i < ABAIKAN.length; i++) if (ABAIKAN[i].test(pesan)) return null;
    var asal = String(lok.origin || '');
    var sumber = '';
    if (jenis === 'galat') {
      if (!sumberSendiri(g.berkas, asal)) return null;               // ekstensi peramban, skrip situs lain
      sumber = g.berkas ? tanpaQuery(String(g.berkas).replace(asal, '')) + ':' + (g.baris || 0) + ':' + (g.kolom || 0) : '';
    } else if (jenis === 'janji') {
      var baris = String(g.tumpukan || '').split('\n');
      for (var j = 0; j < baris.length; j++) {
        if (/^\s*at\s|@/.test(baris[j]) && baris[j].indexOf('chrome-extension://') < 0 && baris[j].indexOf('moz-extension://') < 0) {
          sumber = tanpaQuery(baris[j].trim().replace(asal, '')); break;
        }
      }
      if (/chrome-extension:\/\/|moz-extension:\/\/|safari-web-extension:\/\//.test(String(g.tumpukan || ''))
          && !sumber) return null;
    } else {
      if (!sumberSendiri(g.berkas, asal)) return null;
      sumber = tanpaQuery(String(g.berkas || '').replace(asal, ''));
    }
    return { p_halaman: tanpaQuery(lok.pathname || '/') || '/', p_pesan: pesan, p_sumber: sumber.slice(0, 300),
      p_jenis: jenis, p_peramban: String(ua || '').slice(0, 200) };
  }

  w.galatHalaman = { saring: saring, MAKS_PER_HALAMAN: MAKS_PER_HALAMAN };
  if (!w.addEventListener || !w.location) return;

  var terkirim = 0, sudah = {};
  function kirim(g) {
    try {
      if (!w.SB_URL || !w.SB_KEY || !w.fetch || terkirim >= MAKS_PER_HALAMAN) return;
      var isi = saring(g, w.location, w.navigator && w.navigator.userAgent);
      if (!isi) return;
      var k = isi.p_pesan + '|' + isi.p_sumber;
      if (sudah[k]) return;
      sudah[k] = 1; terkirim++;
      w.fetch(w.SB_URL + '/rest/v1/rpc/galat_catat', { method: 'POST', keepalive: true,
        headers: { apikey: w.SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(isi) })
        .catch(function () {});
    } catch (e) { /* pencatat tidak boleh mengganggu halaman */ }
  }

  // Fase tangkap: juga menerima galat muat <script>/<link> (tidak menggelembung ke window).
  w.addEventListener('error', function (e) {
    var t = e && e.target;
    if (t && t !== w && t.tagName) {
      var tag = String(t.tagName).toUpperCase();
      if (tag === 'SCRIPT' || (tag === 'LINK' && /stylesheet|modulepreload/i.test(t.rel || ''))) {
        var url = t.src || t.href || '';
        kirim({ jenis: 'muat', pesan: 'Gagal memuat ' + tanpaQuery(String(url).replace(w.location.origin, '')), berkas: url });
      }
      return;
    }
    kirim({ jenis: 'galat', pesan: (e && e.message) || (e && e.error && e.error.message) || '',
      berkas: e && e.filename, baris: e && e.lineno, kolom: e && e.colno });
  }, true);

  w.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    var pesan = r && r.message ? (r.name && r.name !== 'Error' ? r.name + ': ' : '') + r.message : String(r);
    kirim({ jenis: 'janji', pesan: pesan, tumpukan: r && r.stack });
  });
})(typeof window !== 'undefined' ? window : globalThis);
