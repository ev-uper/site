// Supabase tiruan untuk "python coba_lokal.py" (pemilik 2026-11-12; asalnya alat rekaman video
// 2026-11-07): data fiktif seed.json (coba/seed.py), perubahan tersimpan di localStorage peramban.
// Disalin ke folder coba-lokal/ (mode coba) dan, oleh tools/buat_latihan.py, ke site/latihan/ (mode latihan di situs
// terbit; salinan itu harus identik, tests/test_latihan.py). Peran (mode coba): localStorage.mockSaya =
// email, atau 'tamu' untuk pengunjung umum; diganti lewat bilah MODE COBA di bawah halaman.
// Mode latihan (pemilik 2026-11-24): salinan berkas ini di site/latihan/ dipakai pengajuan.html?latihan=1 di situs terbit untuk
// sosialisasi; window.LATIHAN = true. Bedanya: seed.json dibaca dari folder berkas ini, penyimpanan memakai kunci latihan*
// (tidak bercampur dengan mode coba), peran selalu tamu (mahasiswa), dan bilah MODE COBA tidak dipasang.
const LATIHAN = !!window.LATIHAN;
const KDB = LATIHAN ? 'latihanDB' : 'mockDB', KN = LATIHAN ? 'latihanN' : 'mockN';
const res = await fetch(new URL('seed.json', import.meta.url));
const SEED = await res.json();
let DB = JSON.parse(localStorage[KDB] || 'null') || SEED;
// Situs coba dibangun ulang (seed baru): data lama di peramban diganti.
if (DB._versi !== SEED._versi) { DB = SEED; localStorage.removeItem(KN); }
const simpan = () => { try { localStorage[KDB] = JSON.stringify(DB); } catch (e) { /* cukup di memori */ } };
// 238: Koordinator (jabatan, bukan peran admin) aktif dan sudah menunggu > 7 hari = boleh menggantikan pembimbing.
const penggantiBoleh = (saya, jabatan, sejak) => !!saya && (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === jabatan && !k.selesai)
  && Date.parse(sejak || '') <= Date.now() - 7 * 864e5;
const email = () => (LATIHAN ? 'tamu' : localStorage.mockSaya || 'tamu');
window.__DB = () => DB;
// 110: pasangan KK berdekatan untuk pembimbing TA (sama dengan isi awal ta_kk_dekat di patch 110).
// 258: daftar berkas yudisium (label, urut, tautan informasi/templat) sama dengan instal-lengkap.sql.
// 260: tautan informasi contoh (yang asli diisi patch 260 di basis data).
const YUD_INFO_260 = { yud_bebas_pustaka: 'https://contoh.ac.id/info/bebas-pustaka', yud_bebas_alat_lab: 'https://contoh.ac.id/info/bebas-lab',
  yud_toefl: 'https://contoh.ac.id/info/toefl', yud_foto_warna: 'https://contoh.ac.id/info/pas-foto', yud_foto_bw: 'https://contoh.ac.id/info/pas-foto' };
if (!DB.yudisium_berkas) DB.yudisium_berkas = [['yud_form_pendaftaran', 'Form Pendaftaran Yudisium', true], ['yud_laporan_ta', 'Laporan TA', true],
  ['yud_transkrip', 'Transkrip Nilai', true], ['yud_hapus_mk', 'Form Penghapusan Mata Kuliah', false], ['yud_pem', 'PEM', true], ['yud_toefl', 'TOEFL', true],
  ['yud_bebas_pustaka', 'SKET BEBAS PUSTAKA', true], ['yud_repository', 'SKET REPOSITORY', true], ['yud_bebas_alat_lab', 'Bebas Pinjam Alat Laboratorium', true],
  ['yud_foto_warna', 'Foto Warna', true], ['yud_foto_bw', 'Foto BW', true], ['yud_bebas_fasilitas', 'Bebas Pinjam Fasilitas Universitas', true],
  ['yud_bebas_plagiasi', 'Bebas Plagiasi', true], ['yud_form_fpi', 'Form Pengumpulan Draft Publikasi', true], ['yud_artikel', 'Artikel Ilmiah', true],
  ['yud_spp', 'Bukti Lunas SPP', true],   // 260
  ['yud_bukti_tambahan', 'Bukti tambahan', false]].map(([kode, label, wajib], i) => ({ kode, label, wajib, urut: kode === 'yud_bukti_tambahan' ? 99 : i + 1,
    aktif: true, keterangan: null, info_url: YUD_INFO_260[kode] || null, templat_url: null }));
// 260: situs coba yang sudah punya daftar lama mendapat butir SPP.
if (!DB.yudisium_berkas.some(y => y.kode === 'yud_spp')) DB.yudisium_berkas.push({ kode: 'yud_spp', label: 'Bukti Lunas SPP', wajib: true, urut: 16,
  aktif: true, keterangan: null, info_url: null, templat_url: null });
if (!DB.ta_kk_dekat) DB.ta_kk_dekat = [{ kk_a: 'GEO', kk_b: 'STR' }, { kk_a: 'MRK', kk_b: 'STR' }, { kk_a: 'AIR', kk_b: 'GEO' }, { kk_a: 'GEO', kk_b: 'TRN' }];

// Bilah MODE COBA: berganti peran dan mengembalikan data contoh.
const PERAN_COBA = [['admin@contoh.ac.id', 'Admin'], ['pimpinan@contoh.ac.id', 'Pimpinan'], ['adi@contoh.ac.id', 'Dosen (Adi)'],
  ['budi@contoh.ac.id', 'Koordinator TA (Budi)'],   // 249: penguji seminar/sidang
  ['asesor@contoh.ac.id', 'Asesor'], ['tamu', 'Tamu']];
function pasangBilah(){
  if (document.getElementById('bilah-coba')) return;
  const b = document.createElement('div');
  b.id = 'bilah-coba';
  b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#7A4B00;color:#fff;'
    + 'font:13px/1.4 system-ui,sans-serif;padding:6px 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap';
  const tombol = 'background:#fff;color:#7A4B00;border:0;border-radius:3px;padding:2px 9px;font:inherit;cursor:pointer';
  b.innerHTML = `<b>MODE COBA</b><span>data fiktif, perubahan hanya di peramban ini · masuk sebagai:</span>`
    + PERAN_COBA.map(([e, l]) => `<button type="button" data-peran="${e}" style="${tombol}${email() === e ? ';font-weight:700;outline:2px solid #fff' : ''}">${l}</button>`).join('')
    + `<button type="button" id="atur-ulang-coba" style="${tombol};margin-left:auto">Atur ulang data</button>`;
  b.querySelectorAll('[data-peran]').forEach(x => { x.onclick = () => { localStorage.mockSaya = x.dataset.peran; location.reload(); }; });
  b.querySelector('#atur-ulang-coba').onclick = () => {
    if (!confirm('Kembalikan semua data ke contoh awal?')) return;
    ['mockDB', 'mockN'].forEach(k => localStorage.removeItem(k)); location.reload();
  };
  document.body.appendChild(b);
  document.body.style.paddingBottom = '44px';
}
if (!LATIHAN) { if (document.body) pasangBilah(); else addEventListener('DOMContentLoaded', pasangBilah); }
let n = Number(localStorage[KN] || 500000);
const baru = () => { n += 1; localStorage[KN] = n; return n; };
const uuid = () => '00000000-0000-4000-8000-' + String(baru()).padStart(12, '0');
const TABEL_UUID = new Set(['karya', 'dosen', 'karya_mitra', 'karya_mahasiswa', 'hibah_ajuan']);
const KUNCI = { pengaturan: ['kunci'], led_narasi: ['kunci'], led_penugasan: ['kelompok'], hibah_tim: ['ajuan_id', 'dosen_id'] };
// Relasi anak selain lewat karya_id (instal-lengkap.sql).
// 202: asisten_lamaran; 136, 195 (uji alur semester 2026-11-28): kelas_dosen, ujian_pengawas. Satu baris (dibaca tests/js/mock_sb_relasi.test.mjs).
const FK_ANAK = { hibah_tim: 'ajuan_id', pengajuan_berkas: 'pengajuan_id', pengajuan_riwayat: 'pengajuan_id', asisten_lamaran: 'rekrutmen_id', kelas_dosen: 'kelas_id', ujian_pengawas: 'ujian_id' };

// Pengajuan mahasiswa (instal-lengkap.sql), tiruan ringkas: token disimpan apa adanya,
// tautan "email" dicetak ke konsol. Aturan lengkap diuji di tests/test_pengajuan_mahasiswa.py.
const PM = () => (DB.pengajuan_mahasiswa ||= []);
// 257: yudisium per berkas (tiruan). Wajib = daftar bawaan patch 122 (14 berkas).
const YUD_WAJIB = ['yud_form_pendaftaran', 'yud_laporan_ta', 'yud_transkrip', 'yud_pem', 'yud_toefl', 'yud_bebas_pustaka', 'yud_repository',
  'yud_bebas_alat_lab', 'yud_foto_warna', 'yud_foto_bw', 'yud_bebas_fasilitas', 'yud_bebas_plagiasi', 'yud_form_fpi', 'yud_artikel',
  'yud_spp'];   // 260
const yudLengkap = p => YUD_WAJIB.every(k => (DB.pengajuan_berkas || []).some(b => b.pengajuan_id === p.id && b.jenis === k && b.periksa === 'benar' && b.url));
// 259: form yudisium ber-QR (tiruan; aturan sama dengan instal-lengkap.sql).
const YUD_KODE_FORM = { daftar: 'yud_form_pendaftaran', hapus_mk: 'yud_hapus_mk', fpi: 'yud_form_fpi' };
const YUD_FORM_OTOMATIS = Object.values(YUD_KODE_FORM);
const yudKaprodi = saya => !!saya && (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'kaprodi' && !k.selesai);
const yudDosen = id => (DB.dosen || []).find(d => d.id === id) || null;
const yudNamaDosen = id => { const d = yudDosen(id); return d ? (d.nama_gelar || d.nama) : null; };
const yudPenanda = d => ({ nama: d.nama_gelar || d.nama, nip: d.nip || null, waktu: new Date().toISOString() });
const yudAdaBerkas = (p, kode, syarat = () => true) => (DB.pengajuan_berkas || []).some(b => b.pengajuan_id === p.id && b.jenis === kode && b.url && syarat(b));
const yudFormSelesai = (h, f) => !!h && (f === 'hapus_mk' ? !!(h.sah_wali && h.sah_kaprodi) : f === 'fpi' ? !!(h.sah_pb1 && (!h.pb2_id || h.sah_pb2)) : false);
function yudPeranForm(p, f, saya){
  const h = p.data?.[f];
  if (!h?.diajukan || !saya) return null;
  if (f === 'hapus_mk') {
    if (!h.sah_wali && h.wali_id === saya.id) return 'wali';
    if (h.sah_wali && !h.sah_kaprodi && yudKaprodi(saya)) return 'kaprodi';
  } else if (f === 'fpi') {
    if (!h.sah_pb1 && h.pb1_id === saya.id) return 'pb1';
    if (h.pb2_id && !h.sah_pb2 && h.pb2_id === saya.id) return 'pb2';
  }
  return null;
}
const yudTaTerakhir = nim => PM().filter(o => o.nim === nim && o.jenis === 'ta' && o.pembimbing_id && !['ditolak', 'dibatalkan'].includes(o.status))
  .sort((x, y) => ((y.status === 'disetujui') - (x.status === 'disetujui')) || String(y.dibuat).localeCompare(String(x.dibuat)))[0] || null;
const yudWali = nim => (DB.mahasiswa_semester || []).filter(x => x.nim === nim && x.wali_id)
  .sort((x, y) => (y.ts - x.ts) || String(y.semester).localeCompare(String(x.semester)))[0]?.wali_id || null;
function yudBolehSimpan(p, f, saya){
  if (!p || p.jenis !== 'yudisium') return 'Pengajuan yudisium tidak ditemukan.';
  if (!['draf', 'admin', 'dikembalikan', 'disetujui'].includes(p.status)) return 'Pengajuan yudisium ini sudah ditutup.';
  const admin = saya?.peran === 'admin';
  if (f === 'daftar') {
    if (!admin) return 'Form pendaftaran dibuat admin prodi.';
    if (!p.data?.ttd_mhs || !p.data?.form) return 'Mahasiswa belum mengisi form pendaftaran dan spesimen tanda tangan.';
    if ((DB.yudisium_berkas || []).some(y => y.aktif && y.wajib && y.kode !== 'yud_form_pendaftaran' && !yudAdaBerkas(p, y.kode, b => b.periksa === 'benar')))
      return 'Semua berkas wajib lain harus benar dulu.';
    if (p.data?.hapus_mk && !yudAdaBerkas(p, 'yud_hapus_mk', b => b.periksa === 'benar')) return 'Form penghapusan MK diajukan mahasiswa; periksa (benar) dulu.';
    if (!p.data?.foto_hardcopy) return 'Centang dulu "Foto hard copy diterima".';   // 260
    return '';
  }
  if (!['hapus_mk', 'fpi'].includes(f)) return 'Form tidak dikenal.';
  if (!yudFormSelesai(p.data?.[f], f)) return 'Form belum disetujui lengkap.';
  if (admin || (f === 'hapus_mk' && yudKaprodi(saya)) || (f === 'fpi' && [p.data.fpi.pb1_id, p.data.fpi.pb2_id].includes(saya?.id))) return '';
  return 'Anda tidak berhak menyimpan form ini.';
}
function yudTolakUnggah(p, jenis){
  if (p.jenis !== 'yudisium') return '';
  if (YUD_FORM_OTOMATIS.includes(jenis)) return 'Form ini dibuat otomatis oleh sistem dari isian Anda; tidak diunggah.';   // 259
  if (p.status === 'disetujui') return 'Berkas yudisium Anda sudah lengkap dan benar; tidak ada yang perlu diunggah lagi.';
  if (jenis !== 'yud_bukti_tambahan' && (DB.pengajuan_berkas || []).some(b => b.pengajuan_id === p.id && b.jenis === jenis && b.periksa === 'benar'))
    return 'Berkas itu sudah diperiksa benar; tidak perlu diunggah lagi.';
  return '';
}
function yudSesudahUnggah(p, jenis, bid){
  if (p.jenis !== 'yudisium') return;
  if (jenis !== 'yud_bukti_tambahan')
    DB.pengajuan_berkas = DB.pengajuan_berkas.filter(b => !(b.pengajuan_id === p.id && b.jenis === jenis && b.id !== bid && b.periksa !== 'benar'));
  if (['draf', 'dikembalikan'].includes(p.status)) { p.status = 'admin'; pmRiwayat(p, 'admin', 'mahasiswa', 'Berkas mulai diunggah; tiap berkas diperiksa admin prodi.'); }
  p.diperbarui = new Date().toISOString();
}
function yudSalinCoba(q){
  const y = (DB.yudisium_periode || []).find(x => x.id === q.periode);
  if (!y?.folder_tujuan) return { ok: false, error: 'Isi tautan folder Google Drive fakultas untuk periode ini dulu.' };
  const S = (DB.yudisium_salinan ||= []); let disalin = 0;
  for (const p of PM().filter(x => x.jenis === 'yudisium' && String(x.data?.periode_id) === String(y.id)))
    for (const b of (DB.pengajuan_berkas || []).filter(b => b.pengajuan_id === p.id && b.periksa === 'benar' && b.url))
      if (!S.some(s => s.berkas_id === b.id)) { S.push({ id: baru(), periode_id: y.id, pengajuan_id: p.id, berkas_id: b.id, jenis: b.jenis,
        folder_id: 'coba', salinan_url: b.url, disalin: new Date().toISOString(), dibuang: null }); disalin++; }
  let dibuang = 0;
  for (const s of S) if (s.periode_id === y.id && !s.dibuang && !(DB.pengajuan_berkas || []).some(b => b.id === s.berkas_id && b.periksa === 'benar')) { s.dibuang = new Date().toISOString(); dibuang++; }
  const rekap = Array.isArray(q.rekap) && q.rekap.length > 1
    ? { status: y.rekap_coba ? 'diperbarui' : 'dibuat', url: 'https://docs.google.com/spreadsheets/d/coba-rekap/edit' } : null;
  if (rekap) y.rekap_coba = q.rekap;
  simpan(); return { ok: true, disalin, dibuang, gagal: [], sisa: 0, rekap };
}
const pmToken = t => PM().find(p => p.token === t);
// 259: PDF form yudisium disimpan (tiruan yudFormSimpan_ di Apps Script + yudisium_form_catat). Isi PDF di DB.berkas_isi.
function yudFormSimpanCoba(q){
  const saya = (DB.dosen || []).find(d => d.email === email()), p = PM().find(x => x.id === +q.id);
  const galat = yudBolehSimpan(p, q.form, saya);
  if (galat) return { ok: false, error: galat };
  if (!String(q.data || '').startsWith('JVBER')) return { ok: false, error: 'Berkas bukan PDF.' };
  const kode = YUD_KODE_FORM[q.form], label = (DB.yudisium_berkas || []).find(y => y.kode === kode)?.label || 'Berkas';
  const nama = `${label}_${p.nama}_${p.nim}.pdf`, bid = baru();
  DB.pengajuan_berkas = (DB.pengajuan_berkas || []).filter(b => !(b.pengajuan_id === p.id && b.jenis === kode));
  DB.pengajuan_berkas.push({ id: bid, pengajuan_id: p.id, jenis: kode, nama, url: `https://drive.google.com/file/d/contohform${bid}abcdefghij/view`,
    oleh: 'prodi', dibuat: new Date().toISOString(), ...(q.form === 'daftar' ? { periksa: 'benar', diperiksa: new Date().toISOString() } : {}) });
  (DB.berkas_isi ||= {})[bid] = q.data;
  if (p.status === 'draf') p.status = 'admin';
  const lengkap = yudLengkap(p);
  if (lengkap && p.status === 'admin') { p.status = 'disetujui'; pmRiwayat(p, 'disetujui', 'sistem', 'Semua berkas wajib yudisium benar.'); }
  p.diperbarui = new Date().toISOString(); simpan();
  return { ok: true, id: bid, lengkap, nama };
}
// 250: lomba/luaran: NIM pengaju dan anggota dicocokkan dengan data mahasiswa (tiruan pengajuan_tandai_sipil dan
// pengajuan_lkps_hanya_sipil; mock tidak membuat baris LKPS, jadi hanya tanda dan catatan riwayat).
const nimB = s => String(s ?? '').replace(/\D/g, '');
const pmOrang = p => [{ nim: p.nim || '', nama: p.nama || '' }, ...(Array.isArray(p.data?.anggota) ? p.data.anggota : [])
  .filter(x => !nimB(x.nim) || nimB(x.nim) !== nimB(p.nim)).map(x => ({ nim: x.nim || '', nama: x.nama || '' }))];
const pmSipil = n => !!nimB(n) && (DB.mahasiswa || []).some(m => m.nim === nimB(n));
const pmTandaiSipil = p => { if (['lomba', 'luaran'].includes(p.jenis)) p.data = { ...(p.data || {}), bukan_sipil: pmOrang(p).filter(x => !pmSipil(x.nim)) }; };
const pmKetSipil = p => {
  if (!(p.jenis === 'lomba' || (p.jenis === 'luaran' && !p.data?.bersama_dosen))) return null;
  const o = pmOrang(p), luar = o.filter(x => !pmSipil(x.nim));
  if (!luar.length) return null;
  if (luar.length === o.length) return 'Tidak ada mahasiswa prodi ini (NIM tidak ada di data mahasiswa); baris LKPS tetap dibuat apa adanya, periksa di Data prodi.';
  return 'Tidak dimasukkan ke tabel LKPS (bukan mahasiswa prodi ini): ' + luar.map(x => x.nama + (x.nim ? ` (${x.nim})` : ' (tanpa NIM)')).join(', ') + '.';
};
const pmRiwayat = (p, status, oleh, catatan = null) => (DB.pengajuan_riwayat ||= []).push({ id: baru(), pengajuan_id: p.id, status, oleh, catatan,
  tahap: p.tahap || 'pengajuan', waktu: new Date().toISOString() });
const pmGagal = message => ({ data: null, error: { message } });
// 253: formulir bertanda tangan (PDF pindaian) cuti/undur diri; isinya disimpan di peramban (DB.berkas_isi) supaya bisa
// ditampilkan dan dibubuhi QR di situs coba. Peran pembubuh QR sama dengan formulir_peran (SQL).
const pmFormulir = p => (DB.pengajuan_berkas || []).find(b => b.pengajuan_id === p.id && b.jenis === 'formulir_ttd') || null;
const pmPeranQR = (p, saya) => !saya ? null : p.jenis === 'cuti' && p.status === 'pembimbing' && p.pembimbing_id === saya.id ? 'wali'
  : ['cuti', 'undur_diri'].includes(p.jenis) && p.status === 'admin' && (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'kaprodi' && !k.selesai) ? 'kaprodi' : null;
const PM_ISIAN = ['semester_cuti', 'ta_cuti', 'alasan', 'angkatan', 'semester_mulai', 'ta_mulai'];
const pmTanpaQR = p => { if (p?.data) { delete p.data.stempel_wali; delete p.data.stempel_kaprodi; } };
// 175: pembimbing TA (penetapan disetujui, atau pengajuan TA terakhir yang dikirim), sah = dikonfirmasi atau 14 hari, syarat per tahap.
function pmPembimbingNim(nim){
  const xs = PM().filter(o => o.nim === nim && o.jenis === 'ta' && o.pembimbing_id && !['draf', 'ditolak', 'dibatalkan'].includes(o.status));
  const o = xs.find(x => x.data?.tahap_ta === 'penetapan_pembimbing' && x.status === 'disetujui') || xs.at(-1);
  if (!o) return [];
  const d = id => (DB.dosen || []).find(x => x.id === id);
  return [[o.pembimbing_id, 1], [o.data?.pembimbing_2, 2]].filter(([id], i) => id && d(id) && (i === 0 || id !== o.pembimbing_id))
    .map(([id, ke]) => ({ id, nama: d(id).nama, ke }));
}
// 178: lulus = sidang akhir selesai, lulus atau lulus dengan revisi yang sudah selesai.
function pmArsipSiap(){
  const g = new Map();
  for (const t of (DB.jadwal_ta || []).filter(t => t.nim && t.tahap === 'sidang_akhir' && t.status === 'selesai'
      && (t.hasil === 'lulus' || (t.hasil === 'lulus_revisi' && t.revisi_selesai))).sort((a, b) => a.tanggal.localeCompare(b.tanggal))) {
    const a = (DB.ta_arsip || []).find(x => x.nim === t.nim);
    g.set(t.nim, { nim: t.nim, nama: t.nama_mahasiswa, judul: t.judul, lulus: t.tanggal, arsip_url: a?.url || null, arsip_dibuat: a?.dibuat || null, arsip_oleh: a?.oleh || null });
  }
  return [...g.values()];
}
const pmBimbSah = b => b.status === 'dikonfirmasi' || (b.status === 'menunggu' && +new Date(b.diajukan) <= Date.now() - 14 * 864e5);
function pmSyaratBimb(nim, tahap){
  const minimal = (DB.ta_syarat_bimbingan || []).find(s => s.tahap === tahap)?.minimal ?? 0;
  const sebelum = { seminar_kemajuan: 'seminar_proposal', sidang_akhir: 'seminar_kemajuan' }[tahap];
  const sejak = sebelum ? (DB.jadwal_ta || []).filter(t => t.nim === nim && t.tahap === sebelum && t.status === 'selesai' && ['lulus', 'lulus_revisi'].includes(t.hasil))
    .map(t => t.tanggal).sort().at(-1) || null : null;
  const terhitung = (DB.ta_bimbingan || []).filter(b => b.nim === nim && pmBimbSah(b) && (!sejak || b.tanggal > sejak)).length;
  return { tahap, minimal, terhitung, sejak, cukup: terhitung >= minimal };
}
function pmRpc(nama, a){
  // 174: berkas pendaftaran seminar/sidang TA per tahap (daftar aktif, urut seperti ta_berkas_daftar).
  if (nama === 'ta_berkas_daftar') return { data: (DB.ta_berkas || []).filter(t => t.aktif)
    .sort((a, b) => a.tahap.localeCompare(b.tahap) || a.urut - b.urut || a.kode.localeCompare(b.kode))
    .map(({ tahap, kode, label, keterangan, wajib }) => ({ tahap, kode, label, keterangan, wajib })), error: null };
  // 178: mahasiswa lulus sidang akhir + status arsip (koordinator TA/admin), tiruan.
  if (nama === 'ta_arsip_siap') {
    const saya = (DB.dosen || []).find(d => d.email === email());
    const koor = !!saya && (saya.peran === 'admin' || (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'koordinator_ta' && !k.selesai));
    return { data: koor ? pmArsipSiap() : [], error: null };
  }
  if (nama === 'pembimbing_pilihan') return { data: (DB.dosen || []).filter(d => d.aktif && d.peran !== 'asesor' && (d.dtps || d.kategori) && !d.tugas_belajar)
    .map(d => ({ id: d.id, nama: d.nama, dtps: !!d.dtps })).sort((x, y) => x.nama.localeCompare(y.nama)), error: null };   // 217: dtps
  // Kuota dan penetapan pembimbing KP (107), tiruan: "koordinator" = admin.
  const tsDari = t => { const m = String(t || '').match(/^(\d{4})-(\d{2})/); return m ? (+m[2] >= 9 ? +m[1] + 1 : +m[1]) : 0; };
  // 223: semester SKS KP (Ganjil = 1 Sep tahun pertama, Genap = 1 Feb tahun kedua) didahulukan.
  const tsKP = p => tsDari(pmAcuanSks(p.data) || pmGeserLibur(p.data_selesai?.tanggal_mulai || p.data?.tanggal_mulai || p.data?.rencana_mulai || '') || p.dibuat);
  const sayaAdmin = () => (DB.dosen || []).find(d => d.email === email() && d.peran === 'admin');
  // 186: perwalian, tiruan (aturan sama dengan instal-lengkap.sql).
  if (nama.startsWith('perwalian_') || nama === 'wali_riwayat_mahasiswa') {   // 235
    const saya = (DB.dosen || []).find(d => d.email === email());
    const semua = !!saya && (saya.peran === 'admin' || saya.peran === 'pimpinan'
      || (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'kaprodi' && !k.selesai));
    const MS = (DB.mahasiswa_semester ||= []), MH = (DB.mahasiswa ||= []), CT = (DB.perwalian_catatan ||= []);
    const ke = (ts, sm) => ts * 2 + (sm === 'Genap' ? 1 : 0);
    const minimal = () => +((DB.pengaturan || []).find(x => x.kunci === 'perwalian_minimal')?.nilai ?? 2);
    const lihat = s => semua || s.wali_id === saya?.id;
    const nCat = s => CT.filter(c => c.nim === s.nim && c.ts === s.ts && c.semester === s.semester);
    if (nama === 'perwalian_semester') {
      const g = new Map();
      for (const s of MS.filter(lihat)) { const k = `${s.ts}|${s.semester}`; const x = g.get(k) || { ts: s.ts, semester: s.semester, jumlah: 0, tanpa_wali: 0 };
        x.jumlah++; if (!s.wali_id) x.tanpa_wali++; g.set(k, x); }
      return { data: [...g.values()].sort((x, y) => ke(y.ts, y.semester) - ke(x.ts, x.semester)), error: null };
    }
    // 235: riwayat akademik satu mahasiswa untuk dosen wali (tiruan; aturan sama dengan SQL: wali mahasiswa itu atau admin/Kaprodi).
    if (nama === 'wali_riwayat_mahasiswa') {
      if (!(semua || MS.some(s => s.nim === a.p_nim && s.wali_id === saya?.id)))
        return pmGagal('Riwayat ini hanya untuk dosen wali mahasiswa tersebut, Kaprodi, atau admin prodi.');
      const nmD = id => (DB.dosen || []).find(d => d.id === id)?.nama || null;
      const pj = PM().filter(p => p.nim === a.p_nim && p.status !== 'dibatalkan');
      const jd = (DB.jadwal_ta || []).filter(j => String(j.nim || '').trim() === a.p_nim);
      const lulus = jd.filter(j => j.tahap === 'sidang_akhir' && j.status === 'selesai' && (j.hasil === 'lulus' || (j.hasil === 'lulus_revisi' && j.revisi_selesai)))
        .map(j => j.hasil === 'lulus' ? j.tanggal : j.revisi_selesai).sort().at(-1) || null;
      return { data: {
        semester: MS.filter(s => s.nim === a.p_nim).sort((x, y) => ke(x.ts, x.semester) - ke(y.ts, y.semester))
          .map(s => ({ ts: s.ts, semester: s.semester, sks_total: s.sks_total, ipk: s.ipk, wali: nmD(s.wali_id) })),
        pengajuan: pj.map(p => ({ id: p.id, jenis: p.jenis, judul: p.data?.judul || p.data?.instansi || p.jenis, tahap: p.tahap || 'pengajuan',
          tahap_ta: p.data?.tahap_ta || null, status: p.status, dibuat: p.dibuat, diperbarui: p.diperbarui })),
        dispensasi: (DB.kp_dispensasi || []).filter(x => pj.some(p => p.id === x.pengajuan_id) && x.status !== 'dibatalkan')
          .map(x => ({ mulai: x.mulai, selesai: x.selesai, status: x.status })),
        jadwal: jd.map(j => ({ tahap: j.tahap, tanggal: j.tanggal, status: j.status, hasil: j.hasil || null })), lulus }, error: null };
    }
    if (nama === 'perwalian_daftar') {
      const nmD = id => (DB.dosen || []).find(d => d.id === id)?.nama || null;
      return { data: MS.filter(s => s.ts === a.p_ts && s.semester === a.p_sm && lihat(s)).map(s => {
        const m = MH.find(x => x.nim === s.nim) || {}, c = nCat(s);
        return { nim: s.nim, nama: m.nama, angkatan: m.angkatan ?? null, email: m.email ?? null, sks_total: s.sks_total ?? null, ipk: s.ipk ?? null,
          wali_id: s.wali_id || null, wali: nmD(s.wali_id), pertemuan: c.length, terakhir: c.map(x => x.tanggal).sort().at(-1) || null, minimal: minimal() };
      }).sort((x, y) => (x.wali == null) - (y.wali == null) || String(x.wali).localeCompare(String(y.wali)) || (x.angkatan - y.angkatan) || x.nama.localeCompare(y.nama)), error: null };
    }
    if (nama === 'perwalian_tugas') {
      const kini = new Date(Date.now() + 7 * 3600e3), b = kini.getUTCMonth() + 1, y = kini.getUTCFullYear();
      const ts = b >= 9 ? y + 1 : y, sm = b >= 3 && b <= 8 ? 'Genap' : 'Ganjil';
      const xs = MS.filter(s => s.ts === ts && s.semester === sm && s.wali_id === saya?.id);
      const awal = sm === 'Ganjil' ? `${ts - 1}-09-01` : `${ts}-03-01`, akhir = sm === 'Ganjil' ? `${ts}-03-01` : `${ts}-09-01`;
      return { data: { ts, semester: sm, awal, akhir, minimal: minimal(), total: xs.length,
        belum: xs.map(s => ({ nim: s.nim, nama: MH.find(m => m.nim === s.nim)?.nama, n: nCat(s).length })).filter(x => x.n < minimal()) }, error: null };
    }
    if (nama === 'perwalian_atur_minimal') {
      if (!(saya?.peran === 'admin' || (DB.koordinator || []).some(k => k.dosen_id === saya?.id && k.jabatan === 'kaprodi'))) return pmGagal('Minimal pertemuan diatur admin atau Kaprodi.');
      if (!(a.p_n >= 1 && a.p_n <= 10)) return pmGagal('Minimal pertemuan: 1 sampai 10.');
      const P = (DB.pengaturan ||= []), x = P.find(y => y.kunci === 'perwalian_minimal');
      if (x) x.nilai = a.p_n; else P.push({ kunci: 'perwalian_minimal', nilai: a.p_n });
      simpan(); return { data: 'ok', error: null };
    }
    if (!sayaAdmin()) return pmGagal(nama === 'perwalian_impor' ? 'Daftar mahasiswa diunggah admin prodi.' : 'Dosen wali ditetapkan admin prodi.');
    if (nama === 'perwalian_atur_wali') {
      if (!(a.p_nim || []).length) return pmGagal('Pilih mahasiswa dulu.');
      let n = 0;
      for (const s of MS) if (a.p_nim.includes(s.nim) && ke(s.ts, s.semester) >= ke(a.p_ts, a.p_sm)) { s.wali_id = a.p_dosen || null; n++; }
      simpan(); return { data: n, error: null };
    }
    if (nama === 'perwalian_impor') {
      const cari = v => { const q = String(v || '').trim().toLowerCase(); return q ? (DB.dosen || []).find(d => d.aktif && [d.email, d.email_alternatif, d.nidn, d.nama]
        .some(x => String(x || '').toLowerCase() === q))?.id || null : null; };
      const r = { jumlah: 0, baru: 0, wali_berkas: 0, wali_terbawa: 0, tanpa_wali: 0, dihapus: 0, tertahan: 0, wali_tak_dikenal: [], baris_salah: [] };
      const nims = [];
      for (const x of a.p_baris || []) {
        const nim = String(x.nim || '').replace(/\s/g, ''), nm = String(x.nama || '').trim();
        if (!/^[0-9]{6,15}$/.test(nim) || !nm) { r.baris_salah.push(nim || '(kosong)'); continue; }
        if (nims.includes(nim)) continue; nims.push(nim);
        let m = MH.find(y => y.nim === nim); if (!m) { m = { nim }; MH.push(m); r.baru++; }
        Object.assign(m, { nama: nm, email: x.email || m.email || null, angkatan: x.angkatan ? +x.angkatan : m.angkatan ?? null });
        let w = cari(x.wali);
        if (x.wali && !w) r.wali_tak_dikenal.push(`${nim}: ${x.wali}`);
        if (w) r.wali_berkas++;
        else {
          w = MS.find(s => s.nim === nim && s.ts === a.p_ts && s.semester === a.p_sm)?.wali_id
            || MS.filter(s => s.nim === nim && s.wali_id && ke(s.ts, s.semester) < ke(a.p_ts, a.p_sm)).sort((u, v) => ke(v.ts, v.semester) - ke(u.ts, u.semester))[0]?.wali_id || null;
          if (w) r.wali_terbawa++; else r.tanpa_wali++;
        }
        let s = MS.find(y => y.nim === nim && y.ts === a.p_ts && y.semester === a.p_sm);
        if (!s) { s = { nim, ts: a.p_ts, semester: a.p_sm }; MS.push(s); }
        Object.assign(s, { sks_total: x.sks === '' || x.sks == null ? null : +x.sks, ipk: x.ipk === '' || x.ipk == null ? null : +String(x.ipk).replace(',', '.'), wali_id: w });
        r.jumlah++;
      }
      if (!r.jumlah) return pmGagal('Tidak ada baris yang sah (NIM angka dan nama wajib).');
      if (a.p_ganti !== false) for (let i = MS.length - 1; i >= 0; i--) {
        const s = MS[i]; if (s.ts !== a.p_ts || s.semester !== a.p_sm || nims.includes(s.nim)) continue;
        if (nCat(s).length) r.tertahan++; else { MS.splice(i, 1); r.dihapus++; }
      }
      simpan(); return { data: r, error: null };
    }
  }
  if (nama === 'kp_beban') {
    const k = DB.kp_kuota || [], bawaan = k.find(x => x.ts === a.p_ts && !x.dosen_id)?.kuota ?? null;
    return { data: pmRpc('pembimbing_pilihan').data.filter(d => d.dtps).map(d => { const sendiri = k.find(x => x.ts === a.p_ts && x.dosen_id === d.id);   // 256: DTPS
      return { dosen_id: d.id, nama: d.nama, kuota: sendiri ? sendiri.kuota : bawaan, kuota_sendiri: !!sendiri,
        beban: PM().filter(p => p.jenis === 'kp' && p.pembimbing_id === d.id && !['draf', 'ditolak'].includes(p.status) && tsKP(p) === a.p_ts).length }; }), error: null };
  }
  // Kesehatan sistem (125), tiruan: contoh hasil sistem_kesehatan() (satu butir terlambat) untuk admin/pimpinan.
  if (nama === 'sistem_kesehatan') {
    const jam = h => new Date(Date.now() - h * 3600e3).toISOString();
    return { data: { dibuat: new Date().toISOString(), perlu_dicek: 1, basis_data_mb: 42.5, ringkasan_terakhir: jam(70), butir: [
      { kunci: 'bangun_situs', label: 'Bangun situs (tiap jam)', waktu: jam(0.4), status: 'baik', rinci: 'tanpa perubahan pada jalan terakhir' },
      { kunci: 'situs_terbit', label: 'Situs terakhir terbit (hanya bila ada perubahan)', waktu: jam(5), status: 'info', rinci: null },
      { kunci: 'cadangan', label: 'Cadangan basis data (harian)', waktu: jam(9), status: 'baik', rinci: null },
      { kunci: 'jaga_hidup', label: 'Jaga-hidup Supabase (tiap 3 hari)', waktu: jam(30), status: 'baik', rinci: null },
      { kunci: 'hitung_cpl', label: 'Hitung CPL (harian)', waktu: jam(40), status: 'terlambat', rinci: null },
      { kunci: 'apps_script', label: 'Pemicu Apps Script (tiap jam)', waktu: jam(0.7), status: 'baik',
        rinci: 'sisa kuota email hari ini 87 · Drive 41% (6,2 dari 15,0 GB)' }] }, error: null };
  }
  // Beban bimbingan per dosen (109), tiruan sederhana dari beban_bimbingan().
  if (nama === 'beban_bimbingan') {
    const ts = a.p_ts, mhs = x => String(x.nim || '').trim() || String(x.nama || x.nama_mahasiswa || '').trim().toLowerCase();
    const J = (DB.jadwal_ta || []).filter(j => j.status !== 'batal' && tsDari(j.tanggal) === ts), R = DB.lkps_prestasi_mahasiswa || [];
    const kuota = pmRpc('kp_beban', { p_ts: ts }).data;
    return { data: pmRpc('pembimbing_pilihan').data.map(d => {
      const ds = (DB.dosen || []).find(x => x.id === d.id) || {}, nidn = String(ds.nidn || '').trim();
      const kp = PM().filter(p => p.jenis === 'kp' && p.pembimbing_id === d.id && !['draf', 'ditolak'].includes(p.status) && tsKP(p) === ts);
      const ta = new Set([...PM().filter(p => p.jenis === 'ta' && !['draf', 'ditolak'].includes(p.status) && tsDari(p.dibuat) === ts
          && (p.pembimbing_id === d.id || p.data?.pembimbing_2 === d.id)).map(mhs),
        ...J.filter(j => nidn && (j.pembimbing || []).includes(nidn)).map(mhs)]);
      return { dosen_id: d.id, nama: d.nama, kk: ds.kelompok_keahlian || null, kp: kp.length,
        kp_selesai: kp.filter(p => p.tahap === 'selesai' && p.status === 'disetujui').length,
        kp_kuota: kuota.find(x => x.dosen_id === d.id)?.kuota ?? null, ta: ta.size,
        ta_lulus: new Set(J.filter(j => nidn && (j.pembimbing || []).includes(nidn) && j.tahap === 'sidang_akhir'
          && ['lulus', 'lulus_revisi'].includes(j.hasil)).map(mhs)).size,
        uji: J.filter(j => nidn && (j.penguji || []).includes(nidn)).length,
        lomba: R.filter(r => r.status !== 'ditolak' && nidn && (r.pembimbing || []).includes(nidn)
          && +r.tahun + ((+r.bulan || 1) >= 9 ? 1 : 0) === ts).length };
    }), error: null };
  }
  // Pembimbing TA menurut KK + kuota TA (110), tiruan.
  const kkDosen = id => (DB.dosen || []).find(d => d.id === id)?.kelompok_keahlian || null;
  const cocokKK = () => true;   // 224: lintas KK boleh (ta_kk_wajib = 0)
  const penetapan = x => x.jenis === 'ta' && x.data?.tahap_ta === 'penetapan_pembimbing';
  if (nama === 'pembimbing_pilihan_ta') return { data: pmRpc('pembimbing_pilihan').data.map(d => { const k = kkDosen(d.id);
    return { ...d, kk: k, kk_cocok: k ? [...new Set([k, ...DB.ta_kk_dekat.filter(x => [x.kk_a, x.kk_b].includes(k)).map(x => x.kk_a === k ? x.kk_b : x.kk_a)])].sort() : [] }; }), error: null };
  // 180: kuota per semester; beban pada pembimbing pertama (pembimbing_awal); dibimbing = semester sebelumnya, belum lulus.
  const smtIdx = t => { const m = String(t || '').match(/^(\d{4})-(\d{2})/); if (!m) return null; const y = +m[1], b = +m[2];
    return b >= 9 ? (y + 1) * 2 : b <= 2 ? y * 2 : y * 2 + 1; };
  const lulusTA = nim => (DB.jadwal_ta || []).some(j => j.nim === nim && j.tahap === 'sidang_akhir' && j.status === 'selesai'
    && (j.hasil === 'lulus' || (j.hasil === 'lulus_revisi' && j.revisi_selesai)));
  if (nama === 'ta_beban') {
    const k = (DB.ta_kuota || []).filter(x => x.ts === a.p_ts && (x.semester || 'Ganjil') === a.p_sm), bawaan = k.find(x => !x.dosen_id)?.kuota ?? null;
    const i = a.p_ts * 2 + (a.p_sm === 'Genap' ? 1 : 0), jalan = p => penetapan(p) && !['draf', 'ditolak'].includes(p.status);
    return { data: pmRpc('pembimbing_pilihan').data.map(d => { const sendiri = k.find(x => x.dosen_id === d.id);
      return { dosen_id: d.id, nama: d.nama, kk: kkDosen(d.id), kuota: sendiri ? sendiri.kuota : bawaan, kuota_sendiri: !!sendiri,
        beban: PM().filter(p => jalan(p) && (p.data?.pembimbing_awal || p.pembimbing_id) === d.id && smtIdx(p.dibuat) === i).length,
        dibimbing: new Set(PM().filter(p => jalan(p) && p.pembimbing_id === d.id && smtIdx(p.dibuat) < i && !lulusTA(p.nim)).map(p => p.nim)).size, dtps: d.dtps }; })
      // 222: DTPS saja; bukan DTPS hanya bila masih punya beban atau mahasiswa bimbingan lama.
      .filter(r => r.dtps || r.beban > 0 || r.dibimbing > 0).map(({ dtps, ...r }) => r),
      error: null };
  }
  if (nama === 'ta_atur_kuota') {
    if (!sayaAdmin()) return pmGagal('Kuota TA diatur koordinator TA atau admin.');
    if (!['Ganjil', 'Genap'].includes(a.p_sm)) return pmGagal('Semester harus Ganjil atau Genap.');
    DB.ta_kuota = (DB.ta_kuota || []).filter(x => !(x.ts === a.p_ts && (x.semester || 'Ganjil') === a.p_sm && (x.dosen_id || null) === (a.p_dosen || null)));
    if (a.p_kuota != null) DB.ta_kuota.push({ id: baru(), ts: a.p_ts, semester: a.p_sm, dosen_id: a.p_dosen || null, kuota: a.p_kuota });
    simpan(); return { data: 'ok', error: null };
  }
  // 183: peringatan dini TA, tiruan (aturan sama dengan instal-lengkap.sql).
  const aturNilai = (k, b) => +((DB.pengaturan || []).find(x => x.kunci === k)?.nilai ?? b);
  if (nama === 'ta_peringatan_atur') {
    if (!sayaAdmin()) return pmGagal('Ambang peringatan diatur koordinator TA atau admin.');
    if (!(a.p_bimbingan >= 14 && a.p_bimbingan <= 365)) return pmGagal('Hari tanpa bimbingan: 14 sampai 365.');
    if (!(a.p_tahap >= 30 && a.p_tahap <= 730)) return pmGagal('Hari di satu tahap: 30 sampai 730.');
    const P = (DB.pengaturan ||= []);
    for (const [k, v] of [['ta_peringatan_bimbingan_hari', a.p_bimbingan], ['ta_peringatan_tahap_hari', a.p_tahap]]) {
      const x = P.find(y => y.kunci === k); if (x) x.nilai = v; else P.push({ kunci: k, nilai: v }); }
    simpan(); return { data: 'ok', error: null };
  }
  if (nama === 'ta_peringatan_dini') {
    const saya = (DB.dosen || []).find(d => d.email === email()), ab = aturNilai('ta_peringatan_bimbingan_hari', 60), at = aturNilai('ta_peringatan_tahap_hari', 180);
    const hariIni = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), selisih = t => Math.round((Date.parse(hariIni) - Date.parse(String(t).slice(0, 10))) / 864e5);
    const J = DB.jadwal_ta || [], maks = xs => xs.filter(Boolean).sort().at(-1) || null, lanjut = { seminar_proposal: 'seminar_kemajuan', seminar_kemajuan: 'sidang_akhir', sidang_akhir: 'revisi' };
    const pen = new Map(); PM().filter(o => penetapan(o) && o.status === 'disetujui').sort((x, y) => String(x.diperbarui || x.dibuat).localeCompare(String(y.diperbarui || y.dibuat)))
      .forEach(o => pen.set(o.nim, o));
    const out = [];
    for (const [nim, o] of pen) {
      if (lulusTA(nim) || !(sayaAdmin() || pmPembimbingNim(nim).some(x => x.id === saya?.id))) continue;
      const lulus = J.filter(j => j.nim === nim && j.status === 'selesai' && ['lulus', 'lulus_revisi'].includes(j.hasil)).sort((x, y) => x.tanggal.localeCompare(y.tanggal));
      const tonggak = maks([String(o.diperbarui || o.dibuat).slice(0, 10), lulus.at(-1)?.tanggal]);
      const bimb = maks((DB.ta_bimbingan || []).filter(b => b.nim === nim && b.status !== 'dikembalikan').map(b => b.tanggal));
      const lewat = J.filter(j => j.nim === nim && j.hasil === 'lulus_revisi' && !j.revisi_selesai && j.batas_revisi && j.batas_revisi < hariIni).map(j => j.batas_revisi).sort()[0] || null;
      const berjalan = J.some(j => j.nim === nim && ['terjadwal', 'ditunda'].includes(j.status))
        || PM().some(p => p.nim === nim && p.jenis === 'ta' && !penetapan(p) && ['pembimbing', 'admin'].includes(p.status));
      const hb = selisih(maks([tonggak, bimb])), ht = selisih(tonggak);
      const sinyal = [!berjalan && hb > ab && 'bimbingan_berhenti', !berjalan && ht > at && 'tahap_lama', lewat && 'revisi_lewat'].filter(Boolean);
      if (sinyal.length) out.push({ nim, nama: o.nama, judul: o.data?.judul || null, pembimbing: pmPembimbingNim(nim).map(x => x.nama).join(', '),
        tahap: lanjut[lulus.at(-1)?.tahap] || 'seminar_proposal', sinyal, hari_bimbingan: hb, hari_tahap: ht, batas_revisi: lewat, ambang_bimbingan: ab, ambang_tahap: at });
    }
    return { data: out.sort((x, y) => y.hari_tahap - x.hari_tahap), error: null };
  }
  // 220: rekap bimbingan TA/KP per semester (tiruan ringkas laporan_bimbingan_semester; situs coba: semua yang masuk boleh).
  if (nama === 'laporan_bimbingan_semester') {
    const semOf = t => { const d = new Date(Date.parse(t) + 7 * 3600e3), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
      return m >= 9 ? [`${y}/${y + 1}`, 'Ganjil'] : m <= 2 ? [`${y - 1}/${y}`, 'Ganjil'] : [`${y - 1}/${y}`, 'Genap']; };
    const di = t => { const [ta, sm] = semOf(t); return ta === a.p_ta && sm === a.p_sm; };
    const jad = (DB.jadwal_ta || []).filter(j => j.status !== 'batal' && di(j.tanggal + 'T12:00:00+07:00'));
    const ta_tahap = {};
    for (const j of jad) { const x = ta_tahap[j.tahap] ||= { terjadwal: 0, selesai: 0, ditunda: 0, lulus: 0, lulus_revisi: 0, mengulang: 0 };
      if (x[j.status] != null) x[j.status]++; if (j.hasil) x[j.hasil]++; }
    const sah = new Map();
    for (const r of (DB.pengajuan_riwayat || []).filter(r => r.status === 'disetujui')) {
      const k = `${r.pengajuan_id}|${r.tahap || 'pengajuan'}`; if (!sah.has(k) || r.waktu < sah.get(k).waktu) sah.set(k, r); }
    const sahSm = [...sah.values()].filter(r => di(r.waktu)).map(r => ({ ...r, p: PM().find(p => p.id === r.pengajuan_id) })).filter(r => r.p);
    const kpSelesai = sahSm.filter(r => r.p.jenis === 'kp' && r.tahap === 'selesai');
    const dosen = (DB.dosen || []).filter(d => d.aktif && d.peran !== 'asesor').map(d => ({ nama: d.nama, dtps: !!d.dtps,
      bimbing: jad.filter(j => (j.pembimbing || []).includes(d.nidn)).length, uji: jad.filter(j => (j.penguji || []).includes(d.nidn)).length,
      kp_selesai: kpSelesai.filter(r => r.p.pembimbing_id === d.id).length })).filter(z => z.bimbing + z.uji + z.kp_selesai > 0)
      .sort((x, y) => x.nama.localeCompare(y.nama));
    return { data: { ta: a.p_ta, sm: a.p_sm, ta_tahap, ta_penetapan: sahSm.filter(r => r.p.jenis === 'ta' && r.p.data?.tahap_ta === 'penetapan_pembimbing').length,
      kp_disetujui: sahSm.filter(r => r.p.jenis === 'kp' && (r.tahap || 'pengajuan') === 'pengajuan').length, kp_selesai: kpSelesai.length, dosen }, error: null };
  }
  // 221: koordinator TA/admin memperbaiki pembimbing 2 ketikan (tiruan ta_ubah_pembimbing_luar).
  if (nama === 'ta_ubah_pembimbing_luar') {
    const p = PM().find(x => x.id === a.p_id), saya = sayaAdmin();
    if (!saya) return pmGagal('Pembimbing 2 diperbaiki koordinator TA atau admin.');
    if (!p || !penetapan(p)) return pmGagal('Pengajuan pembimbing TA tidak ditemukan.');
    if (p.data?.pembimbing_2 || !p.data?.pembimbing_2_lain) return pmGagal('Pembimbing 2 pengajuan ini bukan nama yang diketik mahasiswa.');
    const r = v => String(v || '').trim().replace(/\s+/g, ' '), nm = r(a.p_nama), jb = r(a.p_jabatan), ins = r(a.p_instansi);
    if (nm.length < 3 || nm.length > 120) return pmGagal('Nama pembimbing 2: 3 sampai 120 huruf.');
    if (ins.length < 2 || ins.length > 120) return pmGagal('Instansi pembimbing 2: 2 sampai 120 huruf.');
    const teks = d => [d.pembimbing_2_lain, d.pembimbing_2_jabatan, d.pembimbing_2_instansi].filter(Boolean).join(', ');
    const lama = teks(p.data), baru = [nm, jb, ins].filter(Boolean).join(', ');
    if (lama === baru) return { data: 'tetap', error: null };
    const isi = d => { d = { ...d, pembimbing_2_lain: nm, pembimbing_2_instansi: ins }; if (jb) d.pembimbing_2_jabatan = jb; else delete d.pembimbing_2_jabatan; return d; };
    p.data = isi(p.data);
    for (const o of PM().filter(o => o.nim === p.nim && o.jenis === 'ta' && o.id !== p.id && !penetapan(o) && o.data?.pembimbing_2_lain
      && ['draf', 'pembimbing', 'admin', 'dikembalikan'].includes(o.status))) o.data = isi(o.data);
    pmRiwayat(p, p.status, saya.nama + ' (koordinator TA/admin)', `Pembimbing 2 (di luar daftar) diperbaiki: ${lama} -> ${baru}`); simpan();
    return { data: 'diubah', error: null };
  }
  // 223: admin/koordinator KP mengatur semester pengambilan SKS KP (tiruan kp_atur_semester_sks).
  if (nama === 'kp_atur_semester_sks') {
    const p = PM().find(x => x.id === a.p_id), saya = sayaAdmin();
    if (!saya) return pmGagal('Semester SKS KP diatur koordinator KP atau admin.');
    if (!p || p.jenis !== 'kp') return pmGagal('Pengajuan KP tidak ditemukan.');
    if (['draf', 'ditolak', 'dibatalkan'].includes(p.status)) return pmGagal('Pengajuan draf, ditolak, atau dibatalkan tidak bisa diubah.');
    const ta = String(a.p_ta || '').trim() || null, m = ta && ta.match(/^(\d{4})\/(\d{4})$/);
    if (ta && (!m || +m[2] !== +m[1] + 1)) return pmGagal('Tahun akademik ditulis seperti 2026/2027.');
    if (ta && !['Ganjil', 'Genap'].includes(a.p_semester)) return pmGagal('Pilih semester Ganjil atau Genap.');
    const alasan = String(a.p_alasan || '').trim().replace(/\s+/g, ' ');
    if (alasan.length < 5 || alasan.length > 300) return pmGagal('Tulis alasan (5 sampai 300 huruf).');
    const d = p.data || {}, lama = d.sks_ta ? `${d.sks_semester} ${d.sks_ta}` : 'mengikuti tanggal mulai', baru = ta ? `${a.p_semester} ${ta}` : 'mengikuti tanggal mulai';
    if (lama === baru) return { data: 'tetap', error: null };
    const { sks_ta, sks_semester, ...sisa } = d;
    p.data = ta ? { ...sisa, sks_ta: ta, sks_semester: a.p_semester } : sisa;
    pmRiwayat(p, p.status, saya.nama + ' (koordinator KP/admin)', `Semester SKS KP: ${lama} -> ${baru}. Alasan: ${alasan}`); simpan();
    return { data: 'diubah', error: null };
  }
  if (nama === 'ta_ganti_pembimbing') {
    const p = PM().find(x => x.id === a.p_id), alasan = String(a.p_alasan || '').trim(), judul = String(a.p_judul || '').trim();
    if (!sayaAdmin()) return pmGagal('Pembimbing TA diganti koordinator TA atau admin.');
    if (!p || !penetapan(p)) return pmGagal('Pengajuan pembimbing TA tidak ditemukan.');
    if (p.status !== 'disetujui') return pmGagal('Ganti pembimbing hanya pada penetapan yang sudah disahkan; sebelum itu pakai Tetapkan pembimbing.');
    if (alasan.length < 5) return pmGagal('Tulis alasan penggantian (bimbingan dibatalkan).');
    if (a.p_dosen2 && a.p_dosen2 === a.p_dosen) return pmGagal('Pembimbing 2 harus berbeda dari pembimbing 1.');
    const nm = id => (DB.dosen || []).find(d => d.id === id)?.nama || '-';
    const catatan = `Bimbingan dibatalkan, pembimbing diganti. Pembimbing 1: ${nm(p.pembimbing_id)} -> ${nm(a.p_dosen)}. Alasan: ${alasan}`;
    // 185: ganti pembimbing 1 atau judul = seminar proposal diulang (ganti_pada); pembimbing 2 saja tidak.
    const ulang = a.p_dosen !== p.pembimbing_id || (judul && judul !== p.data?.judul);
    p.data = { ...p.data, pembimbing_awal: p.data?.pembimbing_awal || p.pembimbing_id, ...(judul ? { judul } : {}),
      ...(ulang ? { ganti_pada: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10) } : {}) };
    if (a.p_dosen2) p.data.pembimbing_2 = a.p_dosen2; else delete p.data.pembimbing_2;
    const luar = !!(a.p_dosen2 || a.p_hapus_lain), buang = d => { if (luar) for (const k of ['pembimbing_2_lain', 'pembimbing_2_instansi', 'pembimbing_2_jabatan']) delete d[k]; return d; };   // 219
    buang(p.data);
    for (const o of PM().filter(o => o.nim === p.nim && o.jenis === 'ta' && o.id !== p.id && !penetapan(o)
      && ['draf', 'pembimbing', 'admin', 'dikembalikan'].includes(o.status))) { o.pembimbing_id = a.p_dosen; o.data = buang({ ...o.data, pembimbing_2: a.p_dosen2 || undefined }); }
    p.pembimbing_id = a.p_dosen;
    (DB.pengajuan_riwayat ||= []).push({ id: baru(), pengajuan_id: p.id, status: p.status, oleh: 'Situs coba (koordinator TA/admin)', catatan,
      tahap: p.tahap, waktu: new Date().toISOString() });
    simpan(); return { data: 'diganti', error: null };
  }
  if (nama === 'ta_tetapkan_pembimbing') {
    const saya = sayaAdmin(), p = PM().find(x => x.id === a.p_id);
    if (!saya) return pmGagal('Pembimbing TA ditetapkan koordinator TA atau admin.');
    if (!p || !penetapan(p)) return pmGagal('Pengajuan pembimbing TA tidak ditemukan.');
    if (a.p_dosen2 && a.p_dosen2 === a.p_dosen) return pmGagal('Pembimbing 2 harus berbeda dari pembimbing 1.');
    const cocok = cocokKK(p.data.kk_ta, kkDosen(a.p_dosen)), alasan = String(a.p_alasan || '').trim();
    if (!cocok && alasan.length < 5) return pmGagal('Pembimbing 1 di luar kelompok keahlian TA: tulis alasannya.');
    const nm = id => (DB.dosen || []).find(d => d.id === id)?.nama;
    p.pembimbing_id = a.p_dosen; p.data = { ...p.data, pembimbing_2: a.p_dosen2 || undefined, alasan_luar_kk: cocok ? undefined : alasan };
    if (a.p_dosen2 || a.p_hapus_lain) for (const k of ['pembimbing_2_lain', 'pembimbing_2_instansi', 'pembimbing_2_jabatan']) delete p.data[k];   // 217, 218, 219
    pmRiwayat(p, p.status, saya.nama + ' (koordinator TA/admin)', `Pembimbing 1 ditetapkan: ${nm(a.p_dosen)}; pembimbing 2: ${nm(a.p_dosen2) || 'tidak ada'}`
      + (cocok ? '' : '. Di luar kelompok keahlian TA: ' + alasan)); simpan();
    return { data: 'diganti', error: null };
  }
  if (nama === 'kp_atur_kuota') {
    if (!sayaAdmin()) return pmGagal('Kuota diatur koordinator KP atau admin.');
    if (a.p_kuota != null && !(a.p_kuota >= 0 && a.p_kuota <= 100)) return pmGagal('Kuota 0 sampai 100.');
    DB.kp_kuota = (DB.kp_kuota || []).filter(x => !(x.ts === a.p_ts && (x.dosen_id || null) === (a.p_dosen || null)));
    if (a.p_kuota != null) DB.kp_kuota.push({ id: baru(), ts: a.p_ts, dosen_id: a.p_dosen || null, kuota: a.p_kuota });
    simpan(); return { data: 'ok', error: null };
  }
  if (nama === 'kp_tetapkan_pembimbing') {
    const saya = sayaAdmin(), p = PM().find(x => x.id === a.p_id);
    if (!saya) return pmGagal('Pembimbing KP ditetapkan koordinator KP atau admin.');
    if (!p || p.jenis !== 'kp') return pmGagal('Pengajuan KP tidak ditemukan.');
    if (p.pembimbing_id === a.p_dosen) return { data: 'tetap', error: null };
    const nm = id => (DB.dosen || []).find(d => d.id === id)?.nama;
    pmRiwayat(p, p.status, saya.nama + ' (koordinator/admin)', `Dosen pembimbing ditetapkan: ${nm(a.p_dosen)}${p.pembimbing_id ? ` (sebelumnya ${nm(p.pembimbing_id)})` : ''}`);
    p.pembimbing_id = a.p_dosen; p.diperbarui = new Date().toISOString(); simpan();
    return { data: 'diganti', error: null };
  }
  // Revisi TA selesai (95), tiruan ringkas.
  if (nama === 'ta_revisi_selesai') {
    const j = (DB.jadwal_ta || []).find(x => x.id === a.p_id), saya = (DB.dosen || []).find(d => d.email === email());
    if (!j || !saya || !(saya.peran === 'admin' || (j.pembimbing || []).includes(saya.nidn))) return pmGagal('Hanya pembimbing mahasiswa ini atau admin.');
    j.revisi_selesai = a.p_selesai === false ? null : new Date().toISOString().slice(0, 10); simpan();
    return { data: j.revisi_selesai, error: null };
  }
  // 185: cek kemiripan sidang akhir, tiruan (aturan sama dengan instal-lengkap.sql).
  const batasKm = () => +((DB.pengaturan || []).find(x => x.kunci === 'ta_batas_kemiripan')?.nilai ?? 25);
  const belumCekKm = p => p.jenis === 'ta' && p.data?.tahap_ta === 'sidang_akhir' && !p.data?.kemiripan_cek;
  if (nama === 'ta_kemiripan_batas') return { data: batasKm(), error: null };
  if (nama === 'cek_nim_sipil') return { data: [...new Set((a.p_nim || []).slice(0, 50).map(nimB).filter(pmSipil))], error: null };   // 247
  if (nama === 'ta_kemiripan_atur') {
    if (!sayaAdmin()) return pmGagal('Batas kemiripan diatur koordinator TA atau admin.');
    if (!(a.p_batas >= 1 && a.p_batas <= 100)) return pmGagal('Batas kemiripan: 1 sampai 100 persen.');
    const P = (DB.pengaturan ||= []), x = P.find(y => y.kunci === 'ta_batas_kemiripan');
    if (x) x.nilai = a.p_batas; else P.push({ kunci: 'ta_batas_kemiripan', nilai: a.p_batas });
    simpan(); return { data: 'ok', error: null };
  }
  if (nama === 'ta_kemiripan_periksa') {
    const p = PM().find(x => x.id === a.p_id), saya = (DB.dosen || []).find(d => d.email === email());
    if (!p || p.jenis !== 'ta' || p.data?.tahap_ta !== 'sidang_akhir') return pmGagal('Pengajuan sidang akhir tidak ditemukan.');
    if (!(sayaAdmin() || p.pembimbing_id === saya?.id)) return pmGagal('Cek kemiripan diperiksa pembimbing 1, koordinator TA, atau admin.');
    if (!['pembimbing', 'admin'].includes(p.status)) return pmGagal('Pengajuan tidak sedang diperiksa.');
    if (!(a.p_persen >= 0 && a.p_persen <= 100)) return pmGagal('Isi persen kemiripan menurut laporan (0 sampai 100).');
    if (!(DB.pengajuan_berkas || []).some(b => b.pengajuan_id === p.id && b.jenis === 'ta_kemiripan'))
      return pmGagal('Laporan cek kemiripan belum diunggah mahasiswa: kembalikan dengan catatan.');
    if (a.p_persen > batasKm()) return pmGagal(`Kemiripan ${a.p_persen} % di atas batas ${batasKm()} %: kembalikan ke mahasiswa untuk diperbaiki.`);
    const cek = { persen: a.p_persen, batas: batasKm(), oleh: saya?.nama || 'prodi', waktu: new Date().toISOString() };
    p.data = { ...p.data, kemiripan_cek: cek };
    pmRiwayat(p, p.status, cek.oleh, `Cek kemiripan diperiksa: ${a.p_persen} % (batas ${cek.batas} %).`); simpan();
    return { data: cek, error: null };
  }
  if (nama === 'ta_metopen') {
    const saya = (DB.dosen || []).find(d => d.email === email());
    if (!saya || saya.peran === 'asesor') return pmGagal('Khusus dosen dan admin prodi.');
    return { data: PM().filter(o => o.jenis === 'ta' && o.data?.tahap_ta === 'seminar_proposal' && o.data?.metopen && !['dibatalkan', 'ditolak'].includes(o.status))
      .sort((x, y) => String(y.dibuat).localeCompare(String(x.dibuat))).map(o => {
        const j = (DB.jadwal_ta || []).filter(x => x.pengajuan_id === o.id && x.status !== 'batal').sort((x, y) => String(x.tanggal).localeCompare(String(y.tanggal))).at(-1);
        return { pengajuan_id: o.id, nim: o.nim, nama: o.nama, judul: o.data?.judul || '', pembimbing: pmPembimbingNim(o.nim).map(x => x.nama).join(', ') || null,
          dibuat: o.dibuat, status: o.status, tanggal: j?.tanggal || null, status_jadwal: j?.status || null, hasil: j?.hasil || null,
          nilai_akhir: j?.nilai_akhir ?? null, ba_ditetapkan: j?.ba_ditetapkan || null };
      }), error: null };
  }
  // Seminar/sidang TA (249, tiruan ringkas): Koordinator TA menetapkan penguji, admin (atau Koordinator TA) mengisi jadwal.
  const koorTaAktif = saya => (DB.koordinator || []).some(k => k.dosen_id === saya?.id && k.jabatan === 'koordinator_ta'
    && k.mulai <= new Date().toISOString().slice(0, 10) && (!k.selesai || k.selesai >= new Date().toISOString().slice(0, 10)));
  const tahapUji = p => ['seminar_proposal', 'seminar_kemajuan', 'sidang_akhir'].includes(p?.data?.tahap_ta);
  if (nama === 'ta_tetapkan_penguji') {
    const p = PM().find(x => x.id === a.p_id), saya = (DB.dosen || []).find(d => d.email === email());
    if (!koorTaAktif(saya)) return pmGagal('Penguji ditetapkan Koordinator TA yang sedang menjabat.');
    if (!p || p.jenis !== 'ta' || !tahapUji(p)) return pmGagal('Pengajuan seminar/sidang TA tidak ditemukan.');
    const j = (DB.jadwal_ta || []).find(x => x.pengajuan_id === p.id);
    if (!(p.status === 'admin' || (p.status === 'disetujui' && j && ['terjadwal', 'ditunda'].includes(j.status))))
      return pmGagal('Penguji ditetapkan setelah pembimbing menyatakan layak maju dan sebelum seminar/sidang selesai.');
    const luar = String(a.p_penguji_2_luar || '').replace(/\s+/g, ' ').trim() || null;
    if (!a.p_penguji_1) return pmGagal('Pilih penguji 1.');
    if (!a.p_penguji_2 && !luar) return pmGagal('Pilih penguji 2 dari daftar DTPS, atau ketik nama penguji 2 dari luar prodi.');
    if (a.p_penguji_1 === a.p_penguji_2) return pmGagal('Penguji 1 dan penguji 2 harus berbeda.');
    const nidn = id => (DB.dosen || []).find(d => d.id === id)?.nidn, pb = [nidn(p.pembimbing_id), nidn(p.data?.pembimbing_2)].filter(Boolean);
    for (const x of [a.p_penguji_1, a.p_penguji_2].filter(Boolean)) {
      if (!(DB.dosen || []).some(d => d.nidn === x && d.aktif !== false && d.dtps === true)) return pmGagal(`Penguji dari prodi harus dosen DTPS aktif (NIDN ${x}).`);
      if (pb.includes(x)) return pmGagal('Pembimbing tidak bisa menjadi penguji mahasiswanya sendiri.');
    }
    const ubah = (p.ta_penguji || []).length || p.ta_penguji_luar, uji = [a.p_penguji_1, a.p_penguji_2].filter(Boolean);
    Object.assign(p, { ta_penguji: uji, ta_penguji_luar: luar, ta_penguji_oleh: saya.nama, ta_penguji_waktu: new Date().toISOString(), diperbarui: new Date().toISOString() });
    if (j) Object.assign(j, { penguji: uji, penguji_luar: luar });
    const nm = n => (DB.dosen || []).find(d => d.nidn === n)?.nama;
    pmRiwayat(p, p.status, saya.nama, `${ubah ? 'Penguji diubah' : 'Penguji ditetapkan'}: ${nm(uji[0])} (penguji 1${p.data.tahap_ta === 'sidang_akhir' ? ', ketua sidang' : ''}), ${nm(uji[1]) || luar} (penguji 2)`);
    simpan();
    return { data: uji, error: null };
  }
  if (nama === 'pengajuan_jadwalkan') {
    const p = PM().find(x => x.id === a.p_id), saya = (DB.dosen || []).find(d => d.email === email());
    if (!saya || !(saya.peran === 'admin' || koorTaAktif(saya))) return pmGagal('Jadwal seminar/sidang diisi admin prodi atau Koordinator TA.');
    if (!p || p.jenis !== 'ta' || !tahapUji(p)) return pmGagal('Pengajuan seminar/sidang TA tidak ditemukan.');
    const j = (DB.jadwal_ta || []).find(x => x.pengajuan_id === p.id);
    const pertama = p.status === 'admin';
    if (!pertama && !(p.status === 'disetujui' && j && ['terjadwal', 'ditunda'].includes(j.status)))
      return pmGagal('Pengajuan belum dinyatakan layak maju oleh pembimbing, atau seminar/sidangnya sudah selesai.');
    const lengkap = (p.ta_penguji || []).length >= 2 || ((p.ta_penguji || []).length === 1 && p.ta_penguji_luar);
    if (pertama && !lengkap) return pmGagal('Penguji belum ditetapkan Koordinator TA (penguji 1 dan penguji 2).');
    if (pertama && belumCekKm(p)) return pmGagal('Periksa laporan cek kemiripan dulu (isi persennya menurut laporan, lalu centang sudah diperiksa).');
    if (!a.p_tanggal) return pmGagal('Isi tanggal.');
    if (!a.p_ruang && !a.p_tautan) return pmGagal('Isi ruang, atau tautan daring bila seminar/sidang daring.');
    const nidn = id => (DB.dosen || []).find(d => d.id === id)?.nidn;
    const isi = { tanggal: a.p_tanggal, jam: a.p_jam || null, ruang: a.p_ruang || null, tautan_daring: a.p_tautan || null, status: 'terjadwal' };
    if (j) Object.assign(j, isi, pertama ? { penguji: p.ta_penguji, penguji_luar: p.ta_penguji_luar } : {});
    else (DB.jadwal_ta ||= []).push({ id: baru(), pengajuan_id: p.id, tahap: p.data?.tahap_ta, nama_mahasiswa: p.nama, nim: p.nim, judul: p.data?.judul,
      pembimbing: [nidn(p.pembimbing_id), nidn(p.data?.pembimbing_2)].filter(Boolean), penguji: p.ta_penguji || [], penguji_luar: p.ta_penguji_luar || null,
      ...isi, tampil_nama: !!p.data?.tampil_nama });
    const ket = String(a.p_tanggal).split('-').reverse().join('-') + (a.p_jam ? ' ' + a.p_jam : '') + (a.p_ruang ? ', ' + a.p_ruang : '');
    p.status = 'disetujui'; p.diperbarui = new Date().toISOString();
    pmRiwayat(p, 'disetujui', saya.nama, (pertama ? 'Dijadwalkan ' : 'Jadwal diubah: ') + ket); simpan();
    return { data: 1, error: null };
  }
  // 163: insentif publikasi, tiruan ringkas (aturan sama dengan instal-lengkap.sql).
  if (nama.startsWith('insentif_')) {
    const saya = (DB.dosen || []).find(d => d.email === email()), KL = (DB.insentif_publikasi ||= []), PJ = (DB.insentif_pengajuan ||= []);
    const pengelola = saya?.peran === 'admin';
    const penulis = kid => (DB.karya_penulis || []).some(p => p.karya_id === kid && p.dosen_id === saya?.id);
    // 266: wajib artikel; bukti korespondensi bila pengklaim (atau pengguna sebelum klaim) penulis korespondensi.
    const kurang = kid => { const dId = KL.find(x => x.karya_id === kid)?.pengklaim_id || saya?.id;
      const kor = (DB.karya_penulis || []).some(p => p.karya_id === kid && p.dosen_id === dId && p.korespondensi);
      return (kor ? ['naskah', 'korespondensi'] : ['naskah']).filter(j => !(DB.karya_bukti || []).some(b => b.karya_id === kid && b.jenis === j)); };
    const tahun = new Date(Date.now() + 7 * 3600e3).getUTCFullYear(), kini = new Date().toISOString();
    if (nama === 'insentif_klaim') {
      const k = (DB.karya || []).find(x => x.id === a.p_karya);
      if (!k) return pmGagal('Publikasi tidak ditemukan.');
      if (!penulis(k.id)) return pmGagal('Hanya penulis publikasi ini yang bisa mengklaim insentif.');
      if (k.kategori !== 'publikasi') return pmGagal('Insentif hanya untuk publikasi.');
      if (+k.tahun !== tahun) return pmGagal(`Insentif hanya untuk publikasi terbit tahun ${tahun} (publikasi ini ${k.tahun}).`);
      const i = KL.find(x => x.karya_id === k.id);
      if (i && i.pengklaim_id !== saya.id) return pmGagal('Publikasi ini sudah diklaim penulis lain (satu klaim per publikasi).');
      if (i) { if (i.status === 'dikembalikan') Object.assign(i, { status: 'diklaim', diperbarui: kini }); simpan(); return { data: i.id, error: null }; }
      const n = { id: baru(), karya_id: k.id, pengklaim_id: saya.id, status: 'diklaim', catatan: null, pengajuan_id: null, diklaim_pada: kini, diperbarui: kini, formulir: {} };
      KL.push(n); qrInsentif(n, kini, 'Klaim dibuat ulang'); simpan(); return { data: n.id, error: null };   // 272: klaim = tanda tangan
    }
    if (nama === 'insentif_batal') {
      const i = KL.find(x => x.karya_id === a.p_karya); if (!i) return { data: null, error: null };
      if (!['diklaim', 'dikembalikan'].includes(i.status)) return pmGagal(`Klaim berstatus ${i.status} tidak bisa dibatalkan; hubungi admin prodi.`);
      DB.insentif_publikasi = KL.filter(x => x !== i); cabutQr(i.id, 'Klaim insentif dibatalkan'); simpan(); return { data: null, error: null };   // 272
    }
    // 264: isian formulir pengajuan (lampiran memo); pengklaim sebelum diajukan, atau pengelola sebelum cair.
    if (nama === 'insentif_formulir_simpan') {
      const i = KL.find(x => x.id === a.p_id); if (!i) return pmGagal('Klaim tidak ditemukan.');
      if (!((i.pengklaim_id === saya?.id && ['diklaim', 'dikembalikan', 'siap'].includes(i.status)) || (pengelola && i.status !== 'cair')))
        return pmGagal('Formulir diisi pengklaim sebelum diajukan, atau admin prodi / Kaprodi.');
      const KUNCI = ['jenis', 'kuartil', 'sinta', 'issn', 'institusi_penerbit', 'nama_buku', 'isbn', 'penerbit', 'jumlah_halaman', 'hibah', 'nama_hibah', 'prodi_mahasiswa'];
      const lama = JSON.stringify(i.formulir || {});
      i.formulir = Object.fromEntries(Object.entries(a.p_formulir || {}).filter(([k]) => KUNCI.includes(k)));
      if (JSON.stringify(i.formulir) !== lama) {   // 272: diubah pengklaim -> diperbarui; diubah pemeriksa -> dicabut
        if (i.pengklaim_id === saya?.id) qrInsentif(i, kini, 'Isian formulir diperbarui pengaju');
        else cabutQr(i.id, 'Isian formulir diubah pemeriksa sesudah ditandatangani');
      }
      i.diperbarui = kini; simpan(); return { data: i.formulir, error: null };
    }
    if (!pengelola) return pmGagal('Klaim insentif diperiksa admin prodi atau Kaprodi aktif.');
    if (nama === 'insentif_periksa') {
      const i = KL.find(x => x.id === a.p_id); if (!i) return pmGagal('Klaim tidak ditemukan.');
      if (a.p_status === 'dikembalikan' && !String(a.p_catatan || '').trim()) return pmGagal('Tulis catatan: apa yang perlu diperbaiki dosen.');
      if (a.p_status === 'siap') {
        const k = (DB.karya || []).find(x => x.id === i.karya_id);
        if (k?.status !== 'terverifikasi') return pmGagal(`Verifikasi publikasinya dulu (status sekarang: ${k?.status}).`);
        if (kurang(i.karya_id).length) return pmGagal(`Berkas belum lengkap: ${kurang(i.karya_id).join(', ')}.`);
      }
      Object.assign(i, { status: a.p_status, catatan: String(a.p_catatan || '').trim() || null, diperbarui: kini }); simpan(); return { data: null, error: null };
    }
    if (nama === 'insentif_ajukan') {
      if (!a.p_ids?.length || a.p_ids.some(id => KL.find(x => x.id === id)?.status !== 'siap')) return pmGagal('Hanya klaim berstatus siap yang bisa diajukan.');
      const p = { id: baru(), judul: a.p_judul, tanggal: kini.slice(0, 10), catatan: a.p_catatan || null, dibuat_oleh: saya.id, dibuat: kini };
      PJ.push(p); KL.filter(x => a.p_ids.includes(x.id)).forEach(x => Object.assign(x, { status: 'diajukan', pengajuan_id: p.id })); simpan();
      return { data: p.id, error: null };
    }
    if (nama === 'insentif_hasil') {
      const xs = KL.filter(x => a.p_ids.includes(x.id));
      if (xs.some(x => !((x.status === 'diajukan' && ['disetujui', 'ditolak', 'siap'].includes(a.p_status)) || (x.status === 'disetujui' && a.p_status === 'cair'))))
        return pmGagal(`Ada klaim yang statusnya tidak bisa diubah menjadi ${a.p_status}.`);
      xs.forEach(x => Object.assign(x, { status: a.p_status, pengajuan_id: a.p_status === 'siap' ? null : x.pengajuan_id })); simpan();
      return { data: xs.length, error: null };
    }
  }
  // 161: batalkan oleh admin atas permintaan mahasiswa, tiruan (sama dengan pengajuan_batalkan).
  if (nama === 'pengajuan_batalkan') {
    const p = PM().find(x => x.id === a.p_id), saya = (DB.dosen || []).find(d => d.email === email());
    if (!p) return pmGagal('Pengajuan tidak ditemukan.');
    if (!saya || saya.peran !== 'admin') return pmGagal('Pembatalan oleh prodi khusus admin prodi atau koordinator bidangnya.');
    const al = String(a.p_alasan || '').trim().slice(0, 300);
    if (!al) return pmGagal('Tulis alasan pembatalan (mis. permintaan mahasiswa: salah jalur).');
    if (p.status === 'ditolak' || (p.status === 'disetujui' && ((p.tahap || 'pengajuan') === 'selesai' || p.jenis !== 'kp')))
      return pmGagal('Pengajuan yang sudah diputuskan tidak dibatalkan.');
    p.status = 'dibatalkan'; p.diperbarui = new Date().toISOString();
    pmRiwayat(p, 'dibatalkan', saya.nama, 'Dibatalkan prodi atas permintaan: ' + al + '.'); simpan();
    return { data: 'dibatalkan', error: null };
  }
  if (nama === 'pengajuan_putuskan') {
    const p = PM().find(x => x.id === a.p_id), saya = (DB.dosen || []).find(d => d.email === email());
    if (!p || !saya) return pmGagal('Pengajuan tidak ditemukan.');
    // 238: tahap pembimbing TA/KP hanya pembimbing; koordinatornya setelah 7 hari di tahap itu; peran admin tidak.
    if (p.status === 'pembimbing' && ['ta', 'kp'].includes(p.jenis) && p.pembimbing_id !== saya.id) {
      const rw = (DB.pengajuan_riwayat || []).filter(r => r.pengajuan_id === p.id && r.status === 'pembimbing').map(r => r.waktu).sort();
      if (!penggantiBoleh(saya, p.jenis === 'ta' ? 'koordinator_ta' : 'koordinator_kp', rw.at(-1) || p.dibuat))
        return pmGagal(`Tahap pembimbing diputuskan dosen pembimbing. Koordinator ${p.jenis.toUpperCase()} dapat menggantikan setelah 7 hari menunggu.`);
    }
    // 231: cuti/undur diri (aturan layanan_akademik_jaga): setujui hanya dosen wali itu lalu Kaprodi aktif; tidak atas nama.
    if (['cuti', 'undur_diri'].includes(p.jenis)) {
      const kap = (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'kaprodi' && !k.selesai);
      const adm = saya.peran === 'admin' || kap;
      if (!['pembimbing', 'admin'].includes(p.status)) return pmGagal('Pengajuan tidak sedang menunggu pemeriksaan.');
      if (!(adm || (p.status === 'pembimbing' && p.pembimbing_id === saya.id))) return pmGagal('Hanya dosen pembimbing, koordinator, atau admin.');
      if (a.p_aksi !== 'setujui' && !a.p_catatan) return pmGagal('Tulis catatan untuk mahasiswa.');
      const ttd = { nama: saya.nama_gelar || saya.nama, nip: saya.nip || null, waktu: new Date().toISOString() };
      if (a.p_aksi === 'setujui') {
        // 253: QR penyetuju dibubuhkan dulu pada formulir bertanda tangan (bila ada).
        const qrBelum = pmFormulir(p) && !p.data?.[p.status === 'pembimbing' ? 'stempel_wali' : 'stempel_kaprodi'];
        if (p.status === 'pembimbing') {
          if (p.pembimbing_id !== saya.id) return pmGagal('Cuti akademik disetujui dosen wali mahasiswa sendiri (tidak bisa atas nama).');
          if (qrBelum) return pmGagal('Bubuhkan QR Anda pada formulir bertanda tangan dulu (tombol Tanda tangani formulir dan setujui).');
          p.data = { ...p.data, sah_wali: ttd }; p.status = 'admin';
        } else {
          if (!kap) return pmGagal(`${p.jenis === 'cuti' ? 'Cuti akademik' : 'Pengunduran diri'} disetujui Kaprodi yang sedang menjabat (tidak bisa atas nama).`);
          if (qrBelum) return pmGagal('Bubuhkan QR Kaprodi pada formulir bertanda tangan dulu (tombol Tanda tangani formulir dan setujui).');
          p.data = { ...p.data, sah_kaprodi: ttd, kode_verifikasi: p.data?.kode_verifikasi || crypto.randomUUID() }; p.status = 'disetujui';
        }
      } else p.status = a.p_aksi === 'tolak' ? 'ditolak' : 'dikembalikan';
      p.diperbarui = new Date().toISOString(); pmRiwayat(p, p.status, saya.nama, a.p_catatan); simpan();
      return { data: p.status, error: null };
    }
    const adm = saya.peran === 'admin';
    if (p.status === 'pembimbing' && !(adm || p.pembimbing_id === saya.id)) return pmGagal('Hanya dosen pembimbing atau admin.');
    if (p.status === 'admin' && !adm) return pmGagal('Tahap ini diputuskan admin.');
    if (a.p_aksi !== 'setujui' && !a.p_catatan) return pmGagal('Tulis catatan untuk mahasiswa.');
    if (a.p_aksi === 'setujui' && p.status === 'pembimbing' && p.jenis === 'ta' && p.data?.tahap_ta === 'sidang_akhir' && !p.data?.kemiripan_cek)   // 185
      return pmGagal('Periksa laporan cek kemiripan dulu (isi persennya menurut laporan, lalu centang sudah diperiksa).');
    if (p.jenis === 'kp' && p.status === 'admin' && a.p_aksi === 'setujui' && !p.pembimbing_id)   // 218
      return pmGagal('Tetapkan dosen pembimbing KP dulu (mahasiswa menulis pembimbing di luar daftar).');
    if (p.jenis === 'surat' && p.status === 'admin' && a.p_aksi === 'setujui' && !(DB.pengajuan_berkas || []).some(b => b.pengajuan_id === p.id && b.jenis === 'surat_jadi'))
      return pmGagal('Unggah surat yang sudah ditandatangani dulu.');
    // 108: lomba satu persetujuan.
    p.status = a.p_aksi === 'kembalikan' ? 'dikembalikan' : a.p_aksi === 'tolak' ? 'ditolak' : p.status === 'pembimbing' && p.jenis !== 'lomba' ? 'admin' : 'disetujui';
    p.diperbarui = new Date().toISOString();
    const ket = p.status === 'disetujui' ? pmKetSipil(p) : null;   // 250
    pmRiwayat(p, p.status, saya.nama, ket ? [a.p_catatan, ket].filter(Boolean).join(' ') : a.p_catatan); simpan();
    return { data: p.status, error: null };
  }
  // 160: "Lihat seperti mahasiswa", tiruan: sama dengan patch (fungsi asli dijalankan dengan token sementara, lalu dibatalkan):
  // data disalin, cabang mhs_lihat / mhs_kirim / mhs_kirim_selesai di bawah dipanggil, lalu data dikembalikan dari salinan.
  if (nama === 'mhs_pratinjau_admin') {
    const saya = (DB.dosen || []).find(d => d.email === email());
    const p0 = PM().find(x => x.id === +a.p_id);
    if (!p0) return pmGagal('Pengajuan tidak ditemukan.');
    if (!saya || saya.peran !== 'admin') return pmGagal('Pratinjau pengajuan khusus admin prodi atau koordinator bidangnya.');
    const salinan = JSON.stringify(DB), T = '__pratinjau__';
    const coba = n => { const q = PM().find(x => x.id === p0.id); q.token = T; return pmRpc(n, { p_token: T }); };
    const lihat = coba('mhs_lihat').data;
    const tahap = p0.tahap || 'pengajuan';
    const xs = [['kirim', 'Kirim untuk diperiksa', tahap === 'pengajuan' && ['draf', 'dikembalikan'].includes(p0.status) && p0.data?.susulan !== 'selesai'],
      ['kirim_selesai', 'Kirim laporan selesai', lihat.jendela_selesai && (p0.data?.susulan === 'selesai' || tahap === 'selesai'
        || p0.data?.jawaban_instansi === 'diterima')]].filter(x => x[2]);   // sama dengan pengajuan.html bukaSelesai
    const periksa = xs.map(([aksi, label]) => {
      DB = JSON.parse(salinan);
      const r = coba(aksi === 'kirim' ? 'mhs_kirim' : 'mhs_kirim_selesai');
      return { aksi, label, lolos: !r.error, pesan: r.error ? r.error.message : null };
    });
    DB = JSON.parse(salinan); simpan();
    return { data: { lihat: { ...lihat, token: undefined }, periksa }, error: null };
  }
  // 175: catatan bimbingan TA, tiruan (aturan sama dengan instal-lengkap.sql).
  // 222: mahasiswa bimbingan saya (tiruan bimbingan_saya): TA sebagai pembimbing 1/2, KP sebagai dosen pembimbing.
  if (nama === 'bimbingan_saya') {
    const saya = (DB.dosen || []).find(d => d.email === email());
    if (!saya) return pmGagal('Perlu masuk.');
    const aktif = o => !['draf', 'ditolak', 'dibatalkan'].includes(o.status);
    const hari = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), urut = { sidang_akhir: 3, seminar_kemajuan: 2, seminar_proposal: 1 };
    const B = DB.ta_bimbingan || [];
    const nims = [...new Set(PM().filter(o => o.jenis === 'ta' && aktif(o)).map(o => o.nim))];
    const ta = nims.map(nim => ({ nim, p: pmPembimbingNim(nim).find(x => x.id === saya.id) })).filter(x => x.p).map(({ nim, p }) => {
      const xs = PM().filter(o => o.nim === nim && o.jenis === 'ta').sort((a, b) => String(a.diperbarui).localeCompare(String(b.diperbarui)));
      const j = (DB.jadwal_ta || []).filter(t => t.nim === nim);
      const lulus = j.filter(t => t.status === 'selesai' && ['lulus', 'lulus_revisi'].includes(t.hasil)).sort((a, b) => urut[b.tahap] - urut[a.tahap])[0];
      const jalan = xs.filter(o => ['pembimbing', 'admin', 'dikembalikan'].includes(o.status)).at(-1);
      const berikut = j.filter(t => t.status === 'terjadwal' && t.tanggal >= hari).sort((a, b) => a.tanggal.localeCompare(b.tanggal))[0];
      const bb = B.filter(b => b.nim === nim);
      return { nim, nama: xs.at(-1)?.nama, peran: p.ke, judul: xs.filter(aktif).at(-1)?.data?.judul || null, lulus: lulus?.tahap || null,
        berjalan: jalan ? { id: jalan.id, tahap: jalan.data?.tahap_ta, status: jalan.status } : null,
        jadwal: berikut ? { tahap: berikut.tahap, tanggal: berikut.tanggal, jam: berikut.jam || null } : null,
        sah: bb.filter(pmBimbSah).length, menunggu: bb.filter(b => b.status === 'menunggu' && !pmBimbSah(b)).length,
        terakhir: bb.map(b => b.tanggal).sort().at(-1) || null };
    }).sort((a, b) => String(a.nama).localeCompare(String(b.nama)));
    const kp = PM().filter(o => o.jenis === 'kp' && o.pembimbing_id === saya.id && aktif(o)).map(o => ({ id: o.id, nim: o.nim, nama: o.nama,
      instansi: o.data?.instansi || null, program: o.data?.program || null, status: o.status, tahap: o.tahap || 'pengajuan',
      mulai: o.data_selesai?.tanggal_mulai || o.data?.tanggal_mulai || o.data?.rencana_mulai || null,
      selesai_tgl: o.data_selesai?.tanggal_selesai || o.data?.rencana_selesai || null, selesai: o.tahap === 'selesai' && o.status === 'disetujui' }))
      .sort((a, b) => String(a.nama).localeCompare(String(b.nama)));
    return { data: { ta, kp }, error: null };
  }
  // 230: batalkan tanda "pembimbing/judul diganti" (perbaikan data), tiruan.
  if (nama === 'ta_ganti_batal_ulang') {
    const saya = (DB.dosen || []).find(d => d.email === email());
    const koor = !!saya && (saya.peran === 'admin' || (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'koordinator_ta' && !k.selesai));
    if (!koor) return pmGagal('Tanda pergantian dibatalkan koordinator TA atau admin.');
    const o = PM().find(x => x.id === a.p_id);
    if (!o || o.jenis !== 'ta' || o.data?.tahap_ta !== 'penetapan_pembimbing' || o.status !== 'disetujui') return pmGagal('Hanya untuk penetapan pembimbing TA yang sudah disetujui.');
    if (!o.data.ganti_pada) return pmGagal('Penetapan ini tidak bertanda pembimbing/judul diganti.');
    const al = String(a.p_alasan || '').trim();
    if (al.length < 5 || al.length > 300) return pmGagal('Tulis alasan (5–300 huruf), mis. "perbaikan ejaan judul".');
    const lama = o.data.ganti_pada; delete o.data.ganti_pada;
    o.data.ganti_dibatalkan = { tanggal: lama, oleh: saya.nama, pada: new Date().toISOString(), alasan: al };
    pmRiwayat(o, o.status, saya.nama, `Tanda "pembimbing/judul diganti" (${lama.split('-').reverse().join('-')}) dibatalkan: perbaikan data, bimbingan dan seminar tidak diulang. Alasan: ${al}`);
    simpan(); return { data: 'dibatalkan', error: null };
  }
  // 228: dispensasi KP, sisi dosen (tiruan). Hanya Koordinator KP aktif yang menyetujui (admin tidak atas nama).
  if (nama === 'kp_dispensasi_putuskan' || nama === 'kp_dispensasi_tembusan') {
    const saya = (DB.dosen || []).find(d => d.email === email()), X = (DB.kp_dispensasi ||= []);
    if (nama === 'kp_dispensasi_tembusan') {
      const hari = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
      return { data: X.filter(x => x.status === 'disetujui' && x.selesai >= hari).flatMap(x => {
        const o = PM().find(p => p.id === x.pengajuan_id); if (!o || !saya) return [];
        const pb = o.pembimbing_id === saya.id, mk = (x.matkul || []).filter(m => pb || (m.dosen_ids || []).includes(saya.id));
        if (!pb && !mk.length) return [];
        return [{ id: x.id, nama: o.nama, nim: o.nim, mulai: x.mulai, selesai: x.selesai, peran: pb ? 'pembimbing' : 'pengampu',
          matkul: mk.map(m => m.nama_mk + (m.kelas ? ' ' + m.kelas : '')).join('; ') || null, kode_verifikasi: x.kode_verifikasi }];
      }), error: null };
    }
    const koor = !!saya && (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'koordinator_kp' && !k.selesai);
    if (!koor) return pmGagal('Dispensasi KP disetujui Koordinator KP yang sedang menjabat (tidak bisa atas nama).');
    const x = X.find(y => y.id === a.p_id);
    if (!x) return pmGagal('Dispensasi tidak ditemukan.');
    if (x.status !== 'menunggu') return pmGagal('Dispensasi ini tidak sedang menunggu persetujuan.');
    const cat = String(a.p_catatan || '').trim();
    if (!a.p_setuju && cat.length < 3) return pmGagal('Tulis alasan mengembalikan (minimal 3 huruf).');
    const o = PM().find(p => p.id === x.pengajuan_id), kini = new Date().toISOString();
    Object.assign(x, a.p_setuju ? { status: 'disetujui', catatan: cat || null, diputuskan: kini, kode_verifikasi: x.kode_verifikasi || crypto.randomUUID(),
      sah: { nama: saya.nama_gelar || saya.nama, nip: saya.nip || null, jabatan: 'Koordinator Kerja Praktik', waktu: kini } }
      : { status: 'dikembalikan', catatan: cat, diputuskan: kini });
    if (o) pmRiwayat(o, o.status, (saya.nama || 'prodi') + ' (koordinator KP)', a.p_setuju ? 'Dispensasi KP disetujui.' + (cat ? ' ' + cat : '') : 'Dispensasi KP dikembalikan: ' + cat);
    simpan(); return { data: a.p_setuju ? 'disetujui' : 'dikembalikan', error: null };
  }
  // 228: verifikasi publik dispensasi (isi QR), tanpa masuk akun.
  // 231: verifikasi publik formulir cuti/undur diri (isi QR), tanpa masuk akun.
  if (nama === 'formulir_mhs_verifikasi') {
    // 253: juga formulir yang sedang diproses (QR sudah dibubuhkan); pindai = formulir berupa PDF pindaian.
    const o = PM().find(x => ['cuti', 'undur_diri'].includes(x.jenis) && x.data?.kode_verifikasi === a.p_kode && (x.status === 'disetujui'
      || (['pembimbing', 'admin'].includes(x.status) && (x.data?.stempel_wali || x.data?.stempel_kaprodi))));
    if (!o) return { data: null, error: null };
    const w = (DB.dosen || []).find(d => d.id === o.pembimbing_id), { kode_verifikasi, ...data } = o.data || {};
    return { data: { jenis: o.jenis, nama: o.nama, nim: o.nim, data, wali: w ? (w.nama_gelar || w.nama) : null, wali_nip: w?.nip || null, diajukan: o.dibuat,
      status: o.status, pindai: !!pmFormulir(o) }, error: null };
  }
  // 253: kode QR dan berkas formulir untuk dosen wali (tahap dosen wali) atau Kaprodi aktif (tahap Kaprodi).
  if (nama === 'formulir_stempel_siap') {
    const p = PM().find(x => x.id === a.p_id && ['cuti', 'undur_diri'].includes(x.jenis)), saya = (DB.dosen || []).find(d => d.email === email());
    if (!p) return pmGagal('Pengajuan tidak ditemukan.');
    const peran = pmPeranQR(p, saya);
    if (!peran) return pmGagal('QR pada formulir dibubuhkan dosen wali mahasiswa ini (tahap dosen wali) atau Kaprodi yang sedang menjabat (tahap Kaprodi).');
    const b = pmFormulir(p);
    if (!b?.url) return pmGagal('Mahasiswa belum mengunggah formulir bertanda tangan.');
    p.data = { ...p.data, kode_verifikasi: p.data?.kode_verifikasi || crypto.randomUUID() }; simpan();
    return { data: { kode: p.data.kode_verifikasi, peran, berkas: b.id, sudah: !!p.data['stempel_' + peran] }, error: null };
  }
  if (nama === 'dispensasi_kp_verifikasi') {
    const x = (DB.kp_dispensasi || []).find(y => y.kode_verifikasi === a.p_kode && y.status === 'disetujui');
    const o = x && PM().find(p => p.id === x.pengajuan_id);
    if (!x || !o) return { data: null, error: null };
    const pb = (DB.dosen || []).find(d => d.id === o.pembimbing_id);
    return { data: { status: x.status, nama: o.nama, nim: o.nim, mulai: x.mulai, selesai: x.selesai, instansi: o.data?.instansi || null,
      alamat_instansi: o.data?.alamat_instansi || null, tanggal_mulai_kp: o.data_selesai?.tanggal_mulai || o.data?.tanggal_mulai || o.data?.rencana_mulai || null,
      tanggal_selesai_kp: o.data_selesai?.tanggal_selesai || o.data?.rencana_selesai || null, pembimbing: pb ? (pb.nama_gelar || pb.nama) : null,
      matkul: (x.matkul || []).map(({ dosen_ids, kelas_id, ...m }) => m), disetujui: x.sah, diajukan: x.diajukan }, error: null };
  }
  // 227: seminar KP, sisi dosen (tiruan; aturan sama dengan SQL, tanpa periksa nilai: halaman memeriksanya).
  if (['kp_seminar_jadwal', 'kp_seminar_hasil', 'kp_final_putuskan', 'kp_nilai_akhir'].includes(nama)) {
    const saya = (DB.dosen || []).find(d => d.email === email()), S = (DB.kp_seminar ||= []);
    const koor = !!saya && (saya.peran === 'admin' || (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'koordinator_kp' && !k.selesai));
    const p = PM().find(o => o.id === a.p_id && o.jenis === 'kp');
    if (!p) return pmGagal('Pengajuan KP tidak ditemukan.');
    const bobot = +((DB.pengaturan || []).find(x => x.kunci === 'kp_bobot_instansi')?.nilai ?? 70);
    let s = S.find(x => x.pengajuan_id === p.id);
    if (!koor && p.pembimbing_id !== saya?.id) return nama === 'kp_nilai_akhir' ? { data: null, error: null }
      : pmGagal('Seminar KP diatur dosen pembimbingnya, koordinator KP, atau admin.');
    if (nama === 'kp_nilai_akhir') return { data: pmNilaiAkhir(s, bobot), error: null };
    if (p.tahap !== 'selesai' || p.status !== 'admin')
      return pmGagal('Seminar KP diatur setelah laporan selesai (daftar seminar) disetujui pembimbing dan sebelum KP disahkan.');
    if (s?.dikecualikan || p.data?.susulan === 'selesai') return pmGagal('KP ini tidak memakai seminar di situs (KP susulan atau lapor selesai sebelum seminar di situs).');
    const riw = c => pmRiwayat(p, p.status, saya?.nama || 'prodi', c);
    if (nama === 'kp_seminar_jadwal') {
      if (s?.terlaksana) return pmGagal('Seminar sudah terlaksana; jadwal tidak bisa diubah.');
      if (!a.p_tanggal || !a.p_mulai || !a.p_selesai) return pmGagal('Isi tanggal, jam mulai, dan jam selesai seminar.');
      if (a.p_selesai <= a.p_mulai) return pmGagal('Jam selesai harus setelah jam mulai.');
      const ruang = String(a.p_ruang || '').trim() || null, tautan = String(a.p_tautan || '').trim() || null;
      if (!ruang && !tautan) return pmGagal('Isi ruang atau tautan daring seminar.');
      if (!s) { s = { pengajuan_id: p.id, terlaksana: false, final_status: 'belum', dikecualikan: false }; S.push(s); }
      Object.assign(s, { tanggal: a.p_tanggal, jam_mulai: a.p_mulai.slice(0, 5) + ':00', jam_selesai: a.p_selesai.slice(0, 5) + ':00', ruang, tautan_daring: tautan,
        diperbarui: new Date().toISOString(), oleh: saya?.nama || null });
      riw(`Seminar KP dijadwalkan: ${a.p_tanggal.split('-').reverse().join('-')} ${a.p_mulai.slice(0, 5).replace(':', '.')}–${a.p_selesai.slice(0, 5).replace(':', '.')}`
        + `${ruang ? ', ' + ruang : ''}${tautan ? ' (daring)' : ''}`);
      simpan(); return { data: 'dijadwalkan', error: null };
    }
    if (nama === 'kp_seminar_hasil') {
      if (!s?.tanggal) return pmGagal('Jadwalkan seminar KP dulu.');
      if (s.tanggal > new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)) return pmGagal('Hasil seminar diisi pada atau setelah tanggal seminar.');
      const ba = String(a.p_berita_acara || '').trim() || s.berita_acara;
      if (!ba || ba.length < 5) return pmGagal('Tulis berita acara seminar (catatan pelaksanaan dan perbaikan laporan).');
      const pertama = !s.terlaksana;
      Object.assign(s, { terlaksana: true, berita_acara: ba, nilai_prodi: a.p_nilai_prodi || s.nilai_prodi || null,
        nilai_instansi: a.p_nilai_instansi || s.nilai_instansi || null, oleh: saya?.nama || null });
      if (pertama) riw('Seminar KP terlaksana. Berita acara: ' + ba);
      simpan(); return { data: { nilai_akhir: pmNilaiAkhir(s, bobot) }, error: null };
    }
    if (s?.final_status !== 'menunggu') return pmGagal('Belum ada laporan final yang menunggu diperiksa.');
    const cat = String(a.p_catatan || '').trim();
    if (!a.p_setuju && cat.length < 3) return pmGagal('Tulis bagian yang perlu direvisi.');
    Object.assign(s, { final_status: a.p_setuju ? 'disetujui' : 'revisi', final_catatan: cat || null });
    riw(a.p_setuju ? 'Laporan KP final disetujui.' + (cat ? ' ' + cat : '') : 'Laporan KP final perlu revisi: ' + cat);
    simpan(); return { data: a.p_setuju ? 'disetujui' : 'revisi', error: null };
  }
  // 226: bimbingan KP, sisi dosen (tiruan; aturan sama dengan SQL).
  if (['kp_bimbingan_konfirmasi', 'kp_bimbingan_menunggu', 'kp_atur_bimbingan_minimal'].includes(nama)) {
    const saya = (DB.dosen || []).find(d => d.email === email()), B = (DB.kp_bimbingan ||= []);
    const koor = !!saya && (saya.peran === 'admin' || (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'koordinator_kp' && !k.selesai));
    if (nama === 'kp_atur_bimbingan_minimal') {
      if (!koor) return pmGagal('Minimal bimbingan KP diatur koordinator KP atau admin.');
      const n = a.p_n; if (!Number.isInteger(n) || n < 0 || n > 50) return pmGagal('Minimal bimbingan KP 0 sampai 50.');
      const P = (DB.pengaturan ||= []), x = P.find(y => y.kunci === 'kp_bimbingan_minimal');
      if (x) x.nilai = n; else P.push({ kunci: 'kp_bimbingan_minimal', nilai: n }); simpan(); return { data: n, error: null };
    }
    if (nama === 'kp_bimbingan_menunggu') {
      const g = new Map();
      for (const b of B.filter(b => b.status === 'menunggu' && !pmBimbSah(b))) {
        const o = PM().find(x => x.id === b.pengajuan_id); if (!o || o.pembimbing_id !== saya?.id) continue;
        const x = g.get(o.id) || { pengajuan_id: o.id, nim: o.nim, nama: o.nama, n: 0, tertua: b.diajukan }; x.n++; if (b.diajukan < x.tertua) x.tertua = b.diajukan; g.set(o.id, x); }
      return { data: [...g.values()], error: null };
    }
    if (!saya) return pmGagal('Masuk sebagai dosen terdaftar dulu.');
    const cat = String(a.p_catatan || '').trim();
    if (!a.p_setuju && cat.length < 3) return pmGagal('Tulis alasan mengembalikan (minimal 3 huruf).');
    const xs = B.filter(b => (a.p_ids || []).includes(b.id));
    if (!xs.length) return pmGagal('Pilih catatan bimbingan dulu.');
    if (xs.some(b => PM().find(o => o.id === b.pengajuan_id)?.pembimbing_id !== saya.id && !penggantiBoleh(saya, 'koordinator_kp', b.diajukan)))
      return pmGagal('Catatan bimbingan KP dikonfirmasi dosen pembimbingnya. Koordinator KP dapat menggantikan setelah 7 hari menunggu.');
    const kini = new Date().toISOString();
    xs.forEach(b => Object.assign(b, { status: a.p_setuju ? 'dikonfirmasi' : 'dikembalikan', catatan_pembimbing: cat || null,
      konfirmasi_oleh: saya.nama, konfirmasi_pada: kini }));
    simpan(); return { data: xs.length, error: null };
  }
  if (['ta_bimbingan_konfirmasi', 'ta_bimbingan_rekap', 'ta_bimbingan_menunggu'].includes(nama)) {
    const saya = (DB.dosen || []).find(d => d.email === email()), B = (DB.ta_bimbingan ||= []);
    const koor = !!saya && (saya.peran === 'admin' || (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'koordinator_ta' && !k.selesai));
    const pbSaya = nim => pmPembimbingNim(nim).some(x => x.id === saya?.id);
    if (nama === 'ta_bimbingan_menunggu') {
      const g = new Map();
      for (const b of B.filter(b => b.status === 'menunggu' && !pmBimbSah(b) && pbSaya(b.nim))) {
        const x = g.get(b.nim) || { nim: b.nim, nama: b.nama, n: 0, tertua: b.diajukan }; x.n++; if (b.diajukan < x.tertua) x.tertua = b.diajukan; g.set(b.nim, x); }
      return { data: [...g.values()], error: null };
    }
    if (nama === 'ta_bimbingan_rekap') {
      const nims = new Map();
      for (const o of PM().filter(o => o.jenis === 'ta' && !['draf', 'ditolak', 'dibatalkan'].includes(o.status))) nims.set(o.nim, o.nama);
      for (const b of B) if (!nims.has(b.nim)) nims.set(b.nim, b.nama);
      const urutT = { sidang_akhir: 3, seminar_kemajuan: 2, seminar_proposal: 1 };
      return { data: [...nims].filter(([nim]) => koor || pbSaya(nim)).map(([nim, nm]) => { const xs = B.filter(b => b.nim === nim);
        const lulus = (DB.jadwal_ta || []).filter(t => t.nim === nim && t.status === 'selesai' && ['lulus', 'lulus_revisi'].includes(t.hasil))
          .sort((a, b) => urutT[b.tahap] - urutT[a.tahap])[0];
        return { nim, nama: nm, pembimbing: pmPembimbingNim(nim).map(x => x.nama).join(', ') || null, sah: xs.filter(pmBimbSah).length,
          menunggu: xs.filter(b => b.status === 'menunggu' && !pmBimbSah(b)).length, dikembalikan: xs.filter(b => b.status === 'dikembalikan').length,
          terakhir: xs.map(b => b.tanggal).sort().at(-1) || null, tahap_lulus: lulus?.tahap || null }; }).sort((a, b) => a.nama.localeCompare(b.nama)), error: null };
    }
    if (!saya) return pmGagal('Masuk sebagai dosen terdaftar dulu.');
    if (!a.p_setuju && String(a.p_catatan || '').trim().length < 3) return pmGagal('Tulis alasan mengembalikan (minimal 3 huruf).');
    const xs = B.filter(b => (a.p_ids || []).includes(b.id));
    if (!xs.length) return pmGagal('Pilih catatan bimbingan dulu.');
    if (xs.some(b => !(pbSaya(b.nim) || penggantiBoleh(saya, 'koordinator_ta', b.diajukan))))
      return pmGagal('Catatan bimbingan dikonfirmasi dosen pembimbingnya. Koordinator TA dapat menggantikan setelah 7 hari menunggu.');
    for (const b of xs) Object.assign(b, { status: a.p_setuju ? 'dikonfirmasi' : 'dikembalikan', catatan_pembimbing: String(a.p_catatan || '').trim() || null,
      konfirmasi_oleh: saya.nama, konfirmasi_pada: new Date().toISOString() });
    simpan(); return { data: xs.length, error: null };
  }
  // 257: yudisium per berkas, tiruan (sama dengan instal-lengkap.sql).
  if (nama === 'yudisium_periode_buka') { const hari = new Date().toISOString().slice(0, 10);
    return { data: (DB.yudisium_periode || []).filter(y => y.aktif !== false && y.tutup >= hari).map(({ id, nama: n, tutup }) => ({ id, nama: n, tutup })), error: null }; }
  if (nama === 'yudisium_periksa') {
    if (!sayaAdmin()) return pmGagal('Berkas yudisium diperiksa admin prodi.');
    const b = (DB.pengajuan_berkas || []).find(x => x.id === a.p_berkas), py = b && PM().find(x => x.id === b.pengajuan_id);
    if (!py || py.jenis !== 'yudisium') return pmGagal('Berkas tidak ditemukan.');
    if (!['admin', 'disetujui'].includes(py.status)) return pmGagal('Pengajuan yudisium ini tidak sedang diperiksa.');
    const cat = String(a.p_catatan || '').trim();
    if (!a.p_benar && cat.length < 5) return pmGagal('Tulis alasan berkas ditolak untuk mahasiswa (paling sedikit 5 huruf).');
    Object.assign(b, { periksa: a.p_benar ? 'benar' : 'ditolak', periksa_catatan: a.p_benar ? null : cat, diperiksa: new Date().toISOString() });
    const lengkap = yudLengkap(py);
    if (lengkap && py.status === 'admin') { py.status = 'disetujui'; pmRiwayat(py, 'disetujui', 'Admin', 'Semua berkas wajib sudah diperiksa benar (lengkap).'); }
    else if (!lengkap && py.status === 'disetujui') { py.status = 'admin'; pmRiwayat(py, 'admin', 'Admin', 'Berkas ditolak sesudah lengkap: ' + cat); }
    simpan(); return { data: { lengkap, status: py.status }, error: null };
  }
  // 260: admin mencentang foto hard copy diterima (sama dengan yudisium_foto_hardcopy di instal-lengkap.sql).
  if (nama === 'yudisium_foto_hardcopy') {
    if (!sayaAdmin()) return pmGagal('Foto hard copy dicentang admin prodi.');
    const py = PM().find(x => x.id === a.p_id && x.jenis === 'yudisium');
    if (!py) return pmGagal('Pengajuan yudisium tidak ditemukan.');
    if (!['draf', 'admin', 'dikembalikan', 'disetujui'].includes(py.status)) return pmGagal('Pengajuan yudisium ini sudah ditutup.');
    if (!!a.p_terima !== !!py.data?.foto_hardcopy) {
      const d = { ...(py.data || {}) };
      if (a.p_terima) d.foto_hardcopy = { oleh: 'Admin', waktu: new Date().toISOString() }; else delete d.foto_hardcopy;
      py.data = d; py.diperbarui = new Date().toISOString();
      pmRiwayat(py, py.status, 'Admin', a.p_terima ? 'Foto hard copy diterima admin prodi.' : 'Centang foto hard copy dibatalkan admin prodi.');
      simpan();
    }
    return { data: { foto_hardcopy: py.data?.foto_hardcopy || null }, error: null };
  }
  if (nama === 'yudisium_pindah_periode') {
    if (!sayaAdmin()) return pmGagal('Periode yudisium diatur admin prodi.');
    const py = PM().find(x => x.id === a.p_id && x.jenis === 'yudisium'), y = (DB.yudisium_periode || []).find(x => x.id === a.p_periode);
    if (!py || !y) return pmGagal('Pengajuan atau periode tidak ditemukan.');
    py.data = { ...py.data, periode_id: y.id }; pmRiwayat(py, py.status, 'Admin', 'Dipindah ke periode ' + y.nama); simpan();
    return { data: 'dipindah', error: null };
  }
  // 258/259: daftar berkas yudisium dan form ber-QR (tiruan).
  if (nama === 'yudisium_berkas_daftar')
    return { data: (DB.yudisium_berkas || []).filter(y => y.aktif).sort((x, y) => x.urut - y.urut)
      .map(({ kode, label, wajib, keterangan, urut, info_url, templat_url }) => ({ kode, label, wajib, keterangan, urut, info_url, templat_url })), error: null };
  if (nama === 'yudisium_form_verifikasi') {
    for (const p of PM().filter(x => x.jenis === 'yudisium')) for (const f of ['hapus_mk', 'fpi']) {
      const h = p.data?.[f];
      if (h?.kode && h.kode === a.p_kode && yudFormSelesai(h, f)) {
        const { wali_id, pb1_id, pb2_id, kode, dikembalikan, ...isi } = h;
        return { data: { form: f, nama: p.nama, nim: p.nim, isi }, error: null };
      }
    }
    return { data: null, error: null };
  }
  if (nama === 'yudisium_form_menunggu' || nama === 'yudisium_form_setujui') {
    const saya = (DB.dosen || []).find(d => d.email === email());
    if (!saya) return pmGagal('Masuk dulu.');
    if (nama === 'yudisium_form_menunggu') {
      const xs = [];
      for (const p of PM().filter(x => x.jenis === 'yudisium' && ['draf', 'admin', 'dikembalikan'].includes(x.status))) for (const f of ['hapus_mk', 'fpi']) {
        const h = p.data?.[f]; if (!h) continue;
        const peran = yudPeranForm(p, f, saya), perlu = yudFormSelesai(h, f) && !yudAdaBerkas(p, YUD_KODE_FORM[f]);
        if (!peran && !(perlu && !yudBolehSimpan(p, f, saya))) continue;
        const { wali_id, pb1_id, pb2_id, ...isi } = h;
        const art = (DB.pengajuan_berkas || []).filter(b => b.pengajuan_id === p.id && b.jenis === 'yud_artikel' && b.url && b.periksa !== 'ditolak').at(-1);
        xs.push({ id: p.id, nim: p.nim, nama: p.nama, form: f, peran, isi, judul_ta: p.data?.form?.judul || null, pb2: !!h.pb2_id,
          diajukan: h.diajukan || null, ttd_mhs: f === 'hapus_mk' ? p.data?.ttd_mhs || null : null, perlu_pdf: perlu, artikel: art?.id || null });
      }
      return { data: xs.sort((x, y) => String(x.diajukan).localeCompare(String(y.diajukan))), error: null };
    }
    if (!['hapus_mk', 'fpi'].includes(a.p_form)) return pmGagal('Form tidak dikenal.');
    const p = PM().find(x => x.id === a.p_id && x.jenis === 'yudisium');
    if (!p) return pmGagal('Pengajuan yudisium tidak ditemukan.');
    const peran = yudPeranForm(p, a.p_form, saya);
    if (!peran) return pmGagal('Form ini tidak menunggu persetujuan Anda.');
    const label = a.p_form === 'hapus_mk' ? 'Form penghapusan MK' : 'Form pengumpulan draft publikasi', cat = String(a.p_catatan || '').trim();
    const h = { ...p.data[a.p_form] };
    if (!a.p_setuju) {
      if (cat.length < 5) return pmGagal('Tulis catatan untuk mahasiswa (paling sedikit 5 huruf).');
      for (const k of ['diajukan', 'sah_wali', 'sah_kaprodi', 'sah_pb1', 'sah_pb2']) delete h[k];
      h.dikembalikan = { catatan: cat.slice(0, 1000), oleh: saya.nama_gelar || saya.nama, waktu: new Date().toISOString() };
      p.data = { ...p.data, [a.p_form]: h }; p.diperbarui = new Date().toISOString();
      pmRiwayat(p, p.status, saya.nama, `${label} dikembalikan: ${cat}`); simpan();
      return { data: { selesai: false, dikembalikan: true }, error: null };
    }
    delete h.dikembalikan; h['sah_' + peran] = yudPenanda(saya);
    if (yudFormSelesai(h, a.p_form)) h.kode = h.kode || crypto.randomUUID();
    p.data = { ...p.data, [a.p_form]: h }; p.diperbarui = new Date().toISOString();
    pmRiwayat(p, p.status, saya.nama, `${label} disetujui (${peran}).`); simpan();
    return { data: { selesai: yudFormSelesai(h, a.p_form), kode: h.kode || null }, error: null };
  }
  if (!nama.startsWith('mhs_')) return null;
  const p = pmToken(a.p_token);
  if (!p) return pmGagal('Tautan tidak berlaku. Minta tautan baru di halaman pengajuan.');
  // 259: form yudisium dari sisi mahasiswa (tiruan).
  if (nama.startsWith('mhs_yud_')) {
    if (p.jenis !== 'yudisium') return pmGagal('Tautan tidak berlaku.');
    if (nama === 'mhs_yud_isian_awal') {
      const t = yudTaTerakhir(p.nim), j = (DB.jadwal_ta || []).filter(x => x.nim === p.nim && x.tahap === 'sidang_akhir')
        .sort((x, y) => String(y.tanggal).localeCompare(String(x.tanggal)))[0];
      const pg = PM().filter(s => s.jenis === 'ta' && s.nim === p.nim && s.data?.tahap_ta === 'sidang_akhir' && s.ta_penguji)
        .sort((x, y) => String(y.dibuat).localeCompare(String(x.dibuat)))[0]?.ta_penguji || j?.penguji || [];
      const olehNidn = n => { const d = (DB.dosen || []).find(x => n && x.nidn === n); return d ? (d.nama_gelar || d.nama) : null; };
      return { data: { nama: p.nama, nim: p.nim, tahun_masuk: (DB.mahasiswa || []).find(m => m.nim === p.nim)?.angkatan ?? null,
        judul: t?.data?.judul || p.data?.judul || null, pembimbing_1: yudNamaDosen(t?.pembimbing_id), pembimbing_2: yudNamaDosen(t?.data?.pembimbing_2),
        penguji_1: olehNidn(pg[0]), penguji_2: olehNidn(pg[1]), tanggal_sidang: j?.tanggal || null, wali: yudNamaDosen(yudWali(p.nim)) }, error: null };
    }
    if (!['draf', 'admin', 'dikembalikan'].includes(p.status)) return pmGagal('Pengajuan yudisium ini sudah ditutup.');
    if (nama === 'mhs_yud_form_simpan') {
      if (yudAdaBerkas(p, 'yud_form_pendaftaran', b => b.periksa === 'benar')) return pmGagal('Form pendaftaran sudah dibuat dan benar; isiannya tidak bisa diubah lagi.');
      const batas = { nama_ijazah: 120, tempat_lahir: 80, tanggal_lahir: 10, judul: 600, judul_en: 600, tempat_penelitian: 200, pembimbing_1: 150,
        pembimbing_2: 150, penguji_1: 150, penguji_2: 150, tanggal_sidang: 10, nilai_sidang: 3, tahun_masuk: 4, lama_studi: 2 }, f = {};
      for (const [k, n] of Object.entries(batas)) {
        const v = String(a.p_form?.[k] ?? '').trim().slice(0, n);
        if (['tanggal_lahir', 'tanggal_sidang'].includes(k) && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return pmGagal('Tanggal ditulis TTTT-BB-HH.');
        if (k === 'tahun_masuk' && v && !/^\d{4}$/.test(v)) return pmGagal('Tahun masuk ditulis 4 angka.');
        if (k === 'lama_studi' && v && !/^\d{1,2}$/.test(v)) return pmGagal('Lama studi ditulis dalam angka semester.');
        f[k] = v;
      }
      if (a.p_ttd != null && (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(a.p_ttd) || a.p_ttd.length > 200000))
        return pmGagal('Spesimen tanda tangan harus gambar PNG/JPG, paling besar ±150 KB.');
      p.data = { ...(p.data || {}), form: f, ...(a.p_ttd != null ? { ttd_mhs: a.p_ttd } : {}) }; p.diperbarui = new Date().toISOString(); simpan();
      return { data: 'ok', error: null };
    }
    if (nama === 'mhs_yud_hapus_mk') {
      const h = p.data?.hapus_mk;
      if (h?.sah_wali || h?.sah_kaprodi) return pmGagal('Form penghapusan MK sedang/sudah disetujui; hubungi admin prodi bila perlu diubah.');
      if (a.p_isi == null) { const { hapus_mk, ...d } = p.data || {}; p.data = d; simpan(); return { data: 'batal', error: null }; }
      if (!p.data?.ttd_mhs) return pmGagal('Simpan spesimen tanda tangan Anda dulu (bagian Form Pendaftaran Yudisium).');
      const wali = yudWali(p.nim);
      if (!wali) return pmGagal('Dosen wali Anda belum tercatat di prodi; hubungi admin prodi.');
      const mk = a.p_isi.mk;
      if (!Array.isArray(mk) || mk.length < 1 || mk.length > 15) return pmGagal('Isi 1–15 mata kuliah yang diajukan untuk dihapus.');
      if (mk.some(x => !String(x.nama || '').trim() || !/^[1-6]$/.test(String(x.sks ?? '')))) return pmGagal('Tiap mata kuliah perlu nama dan SKS (1–6).');
      if (['sks_sebelum', 'sks_dihapus', 'sks_sesudah'].some(k => !/^\d{1,3}$/.test(String(a.p_isi[k] ?? '')))) return pmGagal('Jumlah SKS ditulis angka.');
      if (['ipk_sebelum', 'ipk_sesudah'].some(k => !/^[0-4]([.,]\d{1,2})?$/.test(String(a.p_isi[k] ?? '')))) return pmGagal('IPK ditulis 0,00–4,00.');
      p.data = { ...p.data, hapus_mk: { mk: mk.map(x => ({ kode: String(x.kode || '').trim().slice(0, 20), nama: String(x.nama).trim().slice(0, 150),
        semester: String(x.semester || '').trim().slice(0, 30), sks: +x.sks, nilai: String(x.nilai || '').trim().slice(0, 3) })),
        sks_sebelum: +a.p_isi.sks_sebelum, sks_dihapus: +a.p_isi.sks_dihapus, sks_sesudah: +a.p_isi.sks_sesudah,
        ipk_sebelum: String(a.p_isi.ipk_sebelum).replace('.', ','), ipk_sesudah: String(a.p_isi.ipk_sesudah).replace('.', ','),
        wali_id: wali, diajukan: new Date().toISOString() } };
      p.diperbarui = new Date().toISOString(); pmRiwayat(p, p.status, 'mahasiswa', 'Form penghapusan MK diajukan ke dosen wali.'); simpan();
      return { data: 'ok', error: null };
    }
    if (nama === 'mhs_yud_fpi') {
      const h = p.data?.fpi;
      if (h?.sah_pb1 || h?.sah_pb2) return pmGagal('Form draft publikasi sedang/sudah disetujui pembimbing; hubungi admin prodi bila perlu diubah.');
      if (a.p_judul == null) { const { fpi, ...d } = p.data || {}; p.data = d; simpan(); return { data: 'batal', error: null }; }
      const judul = String(a.p_judul).trim();
      if (judul.length < 5 || judul.length > 400) return pmGagal('Tulis judul publikasi (5–400 huruf).');
      if (!yudAdaBerkas(p, 'yud_artikel', b => b.periksa !== 'ditolak'))
        return pmGagal('Unggah draft publikasi Anda dulu pada butir Artikel Ilmiah; pembimbing memeriksanya sebelum menyetujui.');
      const t = yudTaTerakhir(p.nim);
      if (!t) return pmGagal('Pembimbing TA Anda belum tercatat di prodi (pengajuan pembimbing TA); hubungi admin prodi.');
      const pb2 = yudDosen(t.data?.pembimbing_2) ? t.data.pembimbing_2 : null;
      p.data = { ...p.data, fpi: { judul_publikasi: judul, judul_ta: p.data?.form?.judul || t.data?.judul || null, pb1_id: t.pembimbing_id,
        ...(pb2 ? { pb2_id: pb2 } : {}), diajukan: new Date().toISOString() } };
      p.diperbarui = new Date().toISOString(); pmRiwayat(p, p.status, 'mahasiswa', 'Form pengumpulan draft publikasi diajukan ke dosen pembimbing.'); simpan();
      return { data: 'ok', error: null };
    }
    return pmGagal('Fungsi tidak dikenal.');
  }
  // Laporan selesai KP (patch 91), tiruan ringkas.
  const tahap = p.tahap || 'pengajuan', jendela = p.jenis === 'kp' && ((tahap === 'pengajuan' && p.status === 'disetujui') || (tahap === 'selesai' && p.status === 'dikembalikan')
    || (tahap === 'pengajuan' && ['draf', 'dikembalikan'].includes(p.status) && p.data?.susulan === 'selesai'));   // 106: lapor KP susulan
  // Jawaban instansi (107), tiruan: ditolak = pengajuan ditutup; diterima = surat balasan + tanggal mulai.
  const bisaJawab = p.jenis === 'kp' && tahap === 'pengajuan' && p.status === 'disetujui';
  if (nama === 'mhs_tolak_instansi') {
    if (!bisaJawab) return pmGagal('Hanya untuk pengajuan KP yang surat pengantarnya sudah terbit.');
    if (String(a.p_alasan || '').trim().length < 5) return pmGagal('Tulis alasan singkat penolakan dari instansi.');
    const ins = p.data?.instansi || '(tanpa nama)', hari = new Date().toISOString().slice(0, 10);
    (DB.kp_tolak_instansi ||= []).push({ id: baru(), pengajuan_id: p.id, instansi: ins, alasan: a.p_alasan, dibuat: new Date().toISOString() });
    p.status = 'ditolak'; p.data = { ...p.data, jawaban_instansi: 'ditolak', alasan_instansi: a.p_alasan, tanggal_jawaban: hari };
    pmRiwayat(p, 'ditolak', 'mahasiswa', `Ditolak instansi ${ins}: ${a.p_alasan}. Pengajuan ditutup; mahasiswa membuat pengajuan baru.`); simpan();
    return { data: 'ditolak', error: null };
  }
  if (nama === 'mhs_terima_instansi') {
    if (!bisaJawab) return pmGagal('Hanya untuk pengajuan KP yang surat pengantarnya sudah terbit.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.p_mulai || '')) return pmGagal('Isi tanggal mulai KP.');
    if (!(DB.pengajuan_berkas || []).some(b => b.pengajuan_id === p.id && b.jenis === 'surat_balasan')) return pmGagal('Unggah surat balasan (penerimaan) dari instansi dulu.');
    p.data = { ...p.data, jawaban_instansi: 'diterima', tanggal_mulai: a.p_mulai, tanggal_jawaban: new Date().toISOString().slice(0, 10) };
    pmRiwayat(p, 'disetujui', 'mahasiswa', `Diterima instansi ${p.data.instansi || ''}; mulai KP ${a.p_mulai}.`); simpan();
    return { data: 'diterima', error: null };
  }
  if (nama === 'mhs_ubah_selesai') { if (!jendela) return pmGagal('Laporan selesai KP belum bisa diubah.'); p.data_selesai = a.p_data; simpan(); return { data: 'ok', error: null }; }
  if (nama === 'mhs_kirim_selesai') {
    if (!jendela) return pmGagal('Laporan selesai KP sudah dikirim atau belum bisa dikirim.');
    // Urutan dan bunyi pesan sama dengan mhs_kirim_selesai (106), 2026-11-24.
    if (tahap === 'pengajuan' && (!p.data?.instansi || (!p.pembimbing_id && !p.data?.pembimbing_lain)))
      return pmGagal('Isi nama instansi dan pilih dosen pembimbing KP (atau tulis nama pembimbing lain).');
    const ds = p.data_selesai || {};
    if (!ds.tanggal_mulai || !ds.tanggal_selesai || !ds.pembimbing_lapangan || String(ds.ringkasan || '').length < 30)
      return pmGagal('Lengkapi tanggal mulai dan selesai, pembimbing lapangan, dan ringkasan kegiatan (minimal 30 huruf).');
    for (const j of ['laporan_kp', 'surat_selesai']) if (!(DB.pengajuan_berkas || []).some(b => b.pengajuan_id === p.id && b.jenis === j))
      return pmGagal(`Unggah berkas wajib dulu: ${j === 'laporan_kp' ? 'laporan KP' : 'surat keterangan selesai'}.`);
    const ke = p.pembimbing_id ? 'pembimbing' : 'admin';   // 217: pembimbing lain (diketik) langsung ke admin
    Object.assign(p, { tahap: 'selesai', status: ke, diperbarui: new Date().toISOString() });
    (DB.pengajuan_riwayat ||= []).push({ id: baru(), pengajuan_id: p.id, status: ke, oleh: 'mahasiswa', tahap: 'selesai', waktu: new Date().toISOString() });
    simpan(); return { data: ke, error: null };
  }
  const jd = (DB.jadwal_ta || []).find(j => j.pengajuan_id === p.id);
  const tetapTA = PM().filter(o => o.nim === p.nim && o.jenis === 'ta' && o.data?.tahap_ta === 'penetapan_pembimbing' && o.status === 'disetujui').at(-1);
  const nmD = id => (DB.dosen || []).find(d => d.id === id)?.nama || null;
  // 182: kemajuan TA dan pindah pengajuan, tiruan. mhs_tautan_lain memberi token pengajuan tujuan sendiri (situs coba
  // tidak memakai kunci tambahan); syaratnya sama dengan SQL: NIM sama.
  if (nama === 'mhs_kemajuan_ta') return { data: {
    pengajuan: PM().filter(o => o.nim === p.nim).map(o => ({ id: o.id, jenis: o.jenis, tahap_ta: o.data?.tahap_ta || null, status: o.status,
      judul: o.data?.judul || o.data?.instansi || o.data?.nama_kegiatan || '', dibuat: o.dibuat, diperbarui: o.diperbarui }))
      .sort((x, y) => String(y.dibuat).localeCompare(String(x.dibuat))),
    jadwal: (DB.jadwal_ta || []).filter(j => j.nim === p.nim && j.status !== 'batal')
      .sort((x, y) => String(x.tanggal).localeCompare(String(y.tanggal)) || x.id - y.id)
      .map(j => ({ tahap: j.tahap, tanggal: j.tanggal, status: j.status, hasil: j.hasil || null, batas_revisi: j.batas_revisi || null,
        revisi_selesai: j.revisi_selesai || null, ba_ditetapkan: j.ba_ditetapkan || null, siup_diunggah: j.siup_diunggah || null, pengajuan_id: j.pengajuan_id || null })),
    syarat: ['seminar_proposal', 'seminar_kemajuan', 'sidang_akhir'].map(t => pmSyaratBimb(p.nim, t)),
    ganti_pada: tetapTA?.data?.ganti_pada || null }, error: null };   // 185
  if (nama === 'mhs_tautan_lain') {
    const o = PM().find(x => x.id === a.p_id && x.nim === p.nim);
    return o ? { data: o.token, error: null } : pmGagal('Pengajuan tidak ditemukan.');
  }
  // 253: formulir untuk dicetak mahasiswa (dosen wali dari perwalian terakhir, Kaprodi aktif).
  if (nama === 'mhs_formulir_draf') {
    if (!['cuti', 'undur_diri'].includes(p.jenis)) return pmGagal('Formulir cetak hanya untuk cuti akademik dan pengunduran diri.');
    const ms = (DB.mahasiswa_semester || []).filter(x => x.nim === p.nim).sort((x, y) => (y.ts - x.ts) || String(y.semester).localeCompare(String(x.semester)));
    const w = p.jenis === 'cuti' ? (DB.dosen || []).find(d => d.id === (p.pembimbing_id || ms[0]?.wali_id)) : null;
    const kid = (DB.koordinator || []).filter(k => k.jabatan === 'kaprodi' && !k.selesai).sort((x, y) => String(y.mulai).localeCompare(String(x.mulai)))[0]?.dosen_id;
    const kp = (DB.dosen || []).find(d => d.id === kid);
    const { kode_verifikasi, sah_wali, sah_kaprodi, stempel_wali, stempel_kaprodi, ...data } = p.data || {};
    return { data: { jenis: p.jenis, nama: p.nama, nim: p.nim, diajukan: p.dibuat, status: p.status, data,
      wali: w ? (w.nama_gelar || w.nama) : null, wali_nip: w?.nip || null, kaprodi: kp ? (kp.nama_gelar || kp.nama) : null, kaprodi_nip: kp?.nip || null }, error: null };
  }
  if (nama === 'mhs_dibuka') { p.dibuka = new Date().toISOString(); simpan(); return { data: null, error: null }; }   // 263
  if (nama === 'mhs_lihat') return { data: { ...p, token: undefined, tahap, data_selesai: p.data_selesai || {},
    penetapan_ta: tetapTA ? { id: tetapTA.id, kk_ta: tetapTA.data.kk_ta, judul: tetapTA.data.judul, pembimbing: nmD(tetapTA.pembimbing_id),
      pembimbing_2: nmD(tetapTA.data.pembimbing_2) } : null,
    pembimbing_2: (DB.dosen || []).find(d => d.id === p.data?.pembimbing_2)?.nama || null,
    jadwal: jd ? { ...jd, penguji: (jd.penguji || []).map(n => (DB.dosen || []).find(d => d.nidn === n)?.nama || n) } : null,
    boleh_ubah: ['draf', 'dikembalikan'].includes(p.status) || (p.jenis === 'kp' && tahap === 'pengajuan' && p.status === 'disetujui')
      || (p.jenis === 'yudisium' && p.status === 'admin'), jendela_selesai: jendela,   // 257
    periode: p.jenis === 'yudisium' ? (DB.yudisium_periode || []).find(y => String(y.id) === String(p.data?.periode_id)) || null : undefined,
    lain: PM().filter(o => o.nim === p.nim && o.id !== p.id).map(o => ({ id: o.id, jenis: o.jenis, status: o.status, tahap: o.tahap || 'pengajuan',
      judul: o.data?.instansi || o.data?.nama_kegiatan || o.data?.judul || '' })), pembimbing: (DB.dosen || []).find(d => d.id === p.pembimbing_id)?.nama,
    berkas: (DB.pengajuan_berkas || []).filter(b => b.pengajuan_id === p.id).map(b => ({ ...b, oleh: b.oleh === 'mahasiswa' ? 'mahasiswa' : 'prodi' })),
    riwayat: (DB.pengajuan_riwayat || []).filter(r => r.pengajuan_id === p.id) }, error: null };
  // 161: batalkan pengajuan oleh mahasiswa, tiruan (sama dengan mhs_batal).
  if (nama === 'mhs_batal') {
    if (p.status === 'dibatalkan') return { data: 'dibatalkan', error: null };
    if (tahap !== 'pengajuan' || !['draf', 'dikembalikan'].includes(p.status))
      return pmGagal('Pengajuan yang sedang diperiksa atau sudah diputuskan tidak bisa dibatalkan sendiri. Minta pemeriksa mengembalikannya dulu, atau hubungi admin prodi.');
    const al = String(a.p_alasan || '').trim().slice(0, 300);
    p.status = 'dibatalkan'; p.diperbarui = new Date().toISOString();
    pmRiwayat(p, 'dibatalkan', 'mahasiswa', 'Dibatalkan mahasiswa' + (al ? ': ' + al : '') + '.'); simpan();
    return { data: 'dibatalkan', error: null };
  }
  // 229: daftar seminar/sidang TA dari tautan yang sama, tiruan (token tujuan = token pengajuan itu, seperti mhs_tautan_lain di sini).
  if (nama === 'mhs_ta_lanjut') {
    if (!['seminar_proposal', 'seminar_kemajuan', 'sidang_akhir'].includes(a.p_tahap)) return pmGagal('Tahap TA tidak dikenal.');
    const pen = PM().filter(o => o.jenis === 'ta' && o.nim === p.nim && o.data?.tahap_ta === 'penetapan_pembimbing' && o.status === 'disetujui')
      .sort((x, y) => String(y.diperbarui || y.dibuat).localeCompare(String(x.diperbarui || x.dibuat)))[0];
    if (!pen) return pmGagal('Pembimbing TA Anda belum ditetapkan; ajukan pembimbing TA dulu dan tunggu disetujui.');
    const lama = PM().find(o => o.jenis === 'ta' && o.nim === p.nim && o.data?.tahap_ta === a.p_tahap && ['draf', 'dikembalikan', 'pembimbing', 'admin'].includes(o.status));
    if (lama) return { data: lama.token, error: null };
    const d = Object.fromEntries(['judul', 'kk_ta', 'pembimbing_2', 'pembimbing_2_lain', 'pembimbing_2_instansi', 'pembimbing_2_jabatan']
      .filter(k => pen.data?.[k] != null).map(k => [k, pen.data[k]]));
    const kini = new Date().toISOString(), o = { id: baru(), jenis: 'ta', nim: pen.nim, nama: pen.nama, email: pen.email, pembimbing_id: pen.pembimbing_id,
      data: { tahap_ta: a.p_tahap, ...d }, status: 'draf', tahap: 'pengajuan', token: 'ta' + crypto.randomUUID().replace(/-/g, ''), dibuat: kini, diperbarui: kini };
    PM().push(o);
    pmRiwayat(o, 'draf', 'mahasiswa', 'Dibuat dari tautan pengajuan TA (pembimbing dan judul dari penetapan pembimbing).'); simpan();
    return { data: o.token, error: null };
  }
  // 228: dispensasi KP mahasiswa, tiruan.
  if (['mhs_kp_kelas', 'mhs_kp_dispensasi', 'mhs_kp_dispensasi_ajukan', 'mhs_kp_dispensasi_batal'].includes(nama)) {
    if (p.jenis !== 'kp') return pmGagal('Catatan bimbingan KP ada di pengajuan KP.');
    const X = (DB.kp_dispensasi ||= []);
    const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
    const kelasSem = t => { const b = +t.slice(5, 7), y = +t.slice(0, 4), ta = b >= 9 ? `${y}/${y + 1}` : `${y - 1}/${y}`, sm = b >= 9 || b <= 2 ? 'Ganjil' : 'Genap';
      return (DB.kelas_kuliah || []).filter(k => k.tahun_akademik === ta && k.semester === sm).map(k => {
        const j = (DB.jadwal_kuliah || []).find(x => x.kelas_id === k.id), m = (DB.ref_mata_kuliah || []).find(x => x.kurikulum === k.kurikulum && x.kode === k.kode_mk);
        const kd = (DB.kelas_dosen || []).filter(x => x.kelas_id === k.id), ds = kd.map(x => (DB.dosen || []).find(d => d.id === x.dosen_id)).filter(Boolean);
        return { kelas_id: k.id, kode_mk: k.kode_mk, nama_mk: m?.nama || null, kelas: k.kelas,
          jadwal: j ? `${HARI[j.hari - 1]} (${String(j.mulai).slice(0, 5).replace(':', '.')}–${String(j.selesai).slice(0, 5).replace(':', '.')})` : null,
          dosen: ds.map(d => d.nama_gelar || d.nama).join(', ') || null, dosen_ids: ds.map(d => d.id) };
      }).sort((x, y) => x.kode_mk.localeCompare(y.kode_mk) || x.kelas.localeCompare(y.kelas)); };
    if (nama === 'mhs_kp_kelas') return { data: a.p_tanggal ? kelasSem(a.p_tanggal).map(({ dosen_ids, ...k }) => k) : [], error: null };
    const boleh = !!p.pembimbing_id && p.data?.jawaban_instansi === 'diterima' && !(p.tahap === 'selesai' && p.status === 'disetujui');
    if (nama === 'mhs_kp_dispensasi') return { data: { boleh, daftar: X.filter(x => x.pengajuan_id === p.id && x.status !== 'dibatalkan')
      .sort((x, y) => y.mulai.localeCompare(x.mulai) || y.id - x.id)
      .map(x => ({ id: x.id, mulai: x.mulai, selesai: x.selesai, matkul: x.matkul, status: x.status, catatan: x.catatan || null, kode: x.kode_verifikasi || null, disetujui: x.sah || null })) }, error: null };
    if (nama === 'mhs_kp_dispensasi_batal') {
      const x = X.find(y => y.id === a.p_id && y.pengajuan_id === p.id);
      if (!x) return pmGagal('Dispensasi tidak ditemukan.');
      if (!['menunggu', 'dikembalikan'].includes(x.status)) return pmGagal('Dispensasi yang sudah disetujui tidak bisa dibatalkan sendiri; hubungi koordinator KP.');
      x.status = 'dibatalkan'; simpan(); return { data: 'dibatalkan', error: null };
    }
    if (!p.pembimbing_id) return pmGagal('Dosen pembimbing KP Anda belum ditetapkan.');
    if (p.data?.jawaban_instansi !== 'diterima') return pmGagal('Dispensasi KP diajukan setelah Anda melaporkan bahwa instansi menerima KP Anda.');
    if (!a.p_mulai || !a.p_selesai) return pmGagal('Isi tanggal mulai dan selesai dispensasi.');
    if (a.p_selesai < a.p_mulai) return pmGagal('Tanggal selesai dispensasi harus sama atau setelah tanggal mulai.');
    const ks = kelasSem(a.p_mulai), pilih = (a.p_kelas || []).map(i => ks.find(k => k.kelas_id === i));
    if (pilih.some(k => !k)) return pmGagal('Kelas yang dipilih tidak ada di semester itu.');
    const mk = [...pilih, ...(a.p_lain || []).map(m => ({ kelas_id: null, kode_mk: null, nama_mk: String(m.nama_mk || '').trim(), kelas: null,
      jadwal: String(m.jadwal || '').trim() || null, dosen: String(m.dosen || '').trim() || null, dosen_ids: [] }))];
    if (!mk.length) return pmGagal('Pilih minimal satu mata kuliah yang tidak bisa dihadiri.');
    const kini = new Date().toISOString();
    if (!a.p_id) {
      if (X.some(x => x.pengajuan_id === p.id && x.status === 'menunggu')) return pmGagal('Masih ada dispensasi yang menunggu persetujuan; tunggu keputusannya atau batalkan dulu.');
      X.push({ id: baru(), pengajuan_id: p.id, mulai: a.p_mulai, selesai: a.p_selesai, matkul: mk, status: 'menunggu', catatan: null, sah: null, kode_verifikasi: null, diajukan: kini });
    } else {
      const x = X.find(y => y.id === a.p_id && y.pengajuan_id === p.id);
      if (!x) return pmGagal('Dispensasi tidak ditemukan.');
      if (!['menunggu', 'dikembalikan'].includes(x.status)) return pmGagal('Dispensasi yang sudah disetujui atau dibatalkan tidak bisa diubah; ajukan yang baru.');
      Object.assign(x, { mulai: a.p_mulai, selesai: a.p_selesai, matkul: mk, status: 'menunggu', diajukan: kini });
    }
    pmRiwayat(p, p.status, 'mahasiswa', `Dispensasi KP diajukan: ${a.p_mulai.split('-').reverse().join('-')} s.d. ${a.p_selesai.split('-').reverse().join('-')} (${mk.length} mata kuliah).`);
    simpan(); return { data: a.p_id || X.at(-1).id, error: null };
  }
  // 227: seminar KP mahasiswa, tiruan (nilai tidak dikirim).
  if (nama === 'mhs_kp_seminar' || nama === 'mhs_kp_final_kirim') {
    if (p.jenis !== 'kp') return pmGagal('Catatan bimbingan KP ada di pengajuan KP.');
    const s = (DB.kp_seminar ||= []).find(x => x.pengajuan_id === p.id);
    if (nama === 'mhs_kp_seminar') return { data: { berlaku: p.tahap === 'selesai' && p.data?.susulan !== 'selesai' && !s?.dikecualikan,
      tahap: p.tahap, status: p.status,
      jadwal: s?.tanggal ? { tanggal: s.tanggal, mulai: String(s.jam_mulai).slice(0, 5), selesai: String(s.jam_selesai).slice(0, 5), ruang: s.ruang, tautan: s.tautan_daring } : null,
      terlaksana: !!s?.terlaksana, berita_acara: s?.berita_acara || null,
      final: { url: s?.final_url || null, status: s?.final_status || 'belum', catatan: s?.final_catatan || null } }, error: null };
    if (p.tahap !== 'selesai' || p.status !== 'admin' || !s || s.dikecualikan || !s.terlaksana) return pmGagal('Laporan final dikirim setelah seminar KP terlaksana.');
    if (s.final_status === 'disetujui') return pmGagal('Laporan final sudah disetujui pembimbing.');
    const u = String(a.p_url || '').trim();
    if (!/^https:\/\/\S+$/.test(u)) return pmGagal('Tempel tautan berkas laporan final (https://…, mis. Google Drive yang bisa dibuka prodi).');
    const rev = s.final_status === 'revisi';
    Object.assign(s, { final_url: u, final_status: 'menunggu' });
    pmRiwayat(p, p.status, 'mahasiswa', rev ? 'Laporan KP final (revisi) dikirim.' : 'Laporan KP final dikirim.'); simpan();
    return { data: 'menunggu', error: null };
  }
  // 226: catatan bimbingan KP mahasiswa, tiruan.
  if (nama === 'mhs_kp_bimbingan' || nama === 'mhs_kp_bimbingan_simpan' || nama === 'mhs_kp_bimbingan_hapus') {
    if (p.jenis !== 'kp') return pmGagal('Catatan bimbingan KP ada di pengajuan KP.');
    const B = (DB.kp_bimbingan ||= []), pb = (DB.dosen || []).find(d => d.id === p.pembimbing_id);
    const minimal = +((DB.pengaturan || []).find(x => x.kunci === 'kp_bimbingan_minimal')?.nilai ?? 4);
    const milik = B.filter(b => b.pengajuan_id === p.id);
    if (nama === 'mhs_kp_bimbingan') {
      const n = milik.filter(pmBimbSah).length, diperiksa = !!p.pembimbing_id && p.data?.susulan !== 'selesai';
      return { data: { hari_otomatis: 14, pembimbing: pb ? { id: pb.id, nama: pb.nama } : null,
        catatan: [...milik].sort((x, y) => y.tanggal.localeCompare(x.tanggal) || y.id - x.id).map(b => ({ ...b, pembimbing: pb?.nama || null, sah: pmBimbSah(b) })),
        syarat: { minimal, terhitung: n, diperiksa, cukup: !diperiksa || n >= minimal } }, error: null };
    }
    if (nama === 'mhs_kp_bimbingan_hapus') {
      const b = milik.find(x => x.id === a.p_id);
      if (!b) return pmGagal('Catatan bimbingan tidak ditemukan.');
      if (pmBimbSah(b)) return pmGagal('Catatan yang sudah terkonfirmasi tidak bisa dihapus.');
      B.splice(B.indexOf(b), 1); simpan(); return { data: 'dihapus', error: null };
    }
    if (['draf', 'ditolak', 'dibatalkan'].includes(p.status)) return pmGagal('Kirim pengajuan KP dulu; pengajuan ditolak/dibatalkan tidak bisa dicatat.');
    if (p.tahap === 'selesai' && p.status === 'disetujui') return pmGagal('KP sudah selesai disahkan.');
    if (!pb) return pmGagal('Dosen pembimbing KP Anda belum ditetapkan.');
    const kini = new Date().toISOString(), isi = { tanggal: a.p_tanggal, cara: a.p_cara, pembimbing_id: pb.id,
      topik: String(a.p_topik || '').trim(), arahan: String(a.p_arahan || '').trim(), status: 'menunggu', catatan_pembimbing: null, diajukan: kini };
    if (!a.p_id) { const b = { id: baru(), pengajuan_id: p.id, dibuat: kini, ...isi }; B.push(b); simpan(); return { data: b.id, error: null }; }
    const b = milik.find(x => x.id === a.p_id);
    if (!b) return pmGagal('Catatan bimbingan tidak ditemukan.');
    if (pmBimbSah(b)) return pmGagal('Catatan yang sudah terkonfirmasi tidak bisa diubah.');
    Object.assign(b, isi); simpan(); return { data: b.id, error: null };
  }
  // 175: catatan bimbingan TA mahasiswa, tiruan (tidak bergantung status pengajuan, sama dengan SQL).
  if (nama === 'mhs_bimbingan' || nama === 'mhs_bimbingan_simpan' || nama === 'mhs_bimbingan_hapus') {
    if (p.jenis !== 'ta') return pmGagal('Catatan bimbingan ada di pengajuan TA.');
    const B = (DB.ta_bimbingan ||= []), pb = pmPembimbingNim(p.nim);
    if (nama === 'mhs_bimbingan') return { data: { hari_otomatis: 14, pembimbing: pb,
      catatan: B.filter(b => b.nim === p.nim).sort((x, y) => y.tanggal.localeCompare(x.tanggal) || y.id - x.id).map(b => ({ ...b,
        pembimbing: (DB.dosen || []).find(d => d.id === b.pembimbing_id)?.nama || null, sah: pmBimbSah(b), ada_lampiran: !!b.lampiran_url })),
      syarat: ['seminar_proposal', 'seminar_kemajuan', 'sidang_akhir'].map(t => pmSyaratBimb(p.nim, t)) }, error: null };
    if (nama === 'mhs_bimbingan_hapus') {
      const b = B.find(x => x.id === a.p_id && x.nim === p.nim);
      if (!b) return pmGagal('Catatan bimbingan tidak ditemukan.');
      if (pmBimbSah(b)) return pmGagal('Catatan yang sudah terkonfirmasi tidak bisa dihapus.');
      B.splice(B.indexOf(b), 1); simpan(); return { data: 'dihapus', error: null };
    }
    if (!pb.length) return pmGagal('Pembimbing TA Anda belum tercatat; ajukan pembimbing TA dulu.');
    if (!pb.some(x => x.id === a.p_pembimbing)) return pmGagal('Pilih pembimbing yang membimbing.');
    const kini = new Date().toISOString(), isi = { tanggal: a.p_tanggal, cara: a.p_cara, pembimbing_id: a.p_pembimbing,
      topik: String(a.p_topik || '').trim(), arahan: String(a.p_arahan || '').trim(), status: 'menunggu', diajukan: kini };
    if (!a.p_id) { const b = { id: baru(), nim: p.nim, nama: p.nama, dibuat: kini, ...isi }; B.push(b); simpan(); return { data: b.id, error: null }; }
    const b = B.find(x => x.id === a.p_id && x.nim === p.nim);
    if (!b) return pmGagal('Catatan bimbingan tidak ditemukan.');
    if (pmBimbSah(b)) return pmGagal('Catatan yang sudah terkonfirmasi tidak bisa diubah.');
    Object.assign(b, isi); simpan(); return { data: b.id, error: null };
  }
  if (!['draf', 'dikembalikan'].includes(p.status)) return pmGagal('Pengajuan sedang diperiksa; isian tidak bisa diubah.');
  if (nama === 'mhs_ubah') {
    // 185 (sama dengan mhs_rapikan): data disusun ulang dari isian, jadi catatan cek kemiripan hilang; persen hanya sidang akhir,
    // metopen hanya seminar proposal.
    const d = { ...(a.p_data || {}) };
    if (p.jenis === 'ta') {
      if (d.tahap_ta !== 'sidang_akhir' || String(d.kemiripan_persen ?? '').trim() === '') delete d.kemiripan_persen;
      else { d.kemiripan_persen = String(d.kemiripan_persen).trim().replace(',', '.');
        if (!/^\d{1,3}(\.\d{1,2})?$/.test(d.kemiripan_persen) || +d.kemiripan_persen > 100) return pmGagal('Persen kemiripan harus angka 0 sampai 100.'); }
      if (d.tahap_ta !== 'seminar_proposal' || !d.metopen) delete d.metopen;
    }
    // 219: dosen KP yang ditetapkan koordinator tidak diganti dari formulir (sama dengan mhs_ubah).
    if (p.jenis === 'kp' && p.pembimbing_id && a.p_pembimbing !== p.pembimbing_id && (DB.pengajuan_riwayat || [])
      .some(r => r.pengajuan_id === p.id && String(r.catatan || '').startsWith('Dosen pembimbing ditetapkan:')))
      return pmGagal('Dosen pembimbing KP sudah ditetapkan koordinator KP; hubungi koordinator KP bila perlu diganti.');
    if (a.p_pembimbing) delete d.pembimbing_lain;   // 217 (sama dengan mhs_ubah)
    if (p.jenis === 'yudisium') for (const k of ['form', 'ttd_mhs', 'hapus_mk', 'fpi', 'foto_hardcopy']) { if (p.data?.[k] !== undefined) d[k] = p.data[k]; else delete d[k]; }   // 259
    delete d.bukan_sipil;
    // 253: isian tercetak di formulir bertanda tangan: terkunci selama formulir ada; QR dan kodenya tetap.
    if (['cuti', 'undur_diri'].includes(p.jenis) && pmFormulir(p)) {
      if (a.p_nama !== p.nama || PM_ISIAN.some(k => String(d[k] ?? '').trim() !== String(p.data?.[k] ?? '').trim()))
        return pmGagal('Isian sudah tercetak di formulir bertanda tangan yang Anda unggah. Buang formulir itu dulu, ubah isian, lalu unduh, cetak, dan unggah ulang.');
      for (const k of ['stempel_wali', 'stempel_kaprodi', 'kode_verifikasi']) if (p.data?.[k]) d[k] = p.data[k];
    }
    Object.assign(p, { nama: a.p_nama, pembimbing_id: a.p_pembimbing, data: d, diperbarui: new Date().toISOString() }); pmTandaiSipil(p); simpan(); return { data: 'ok', error: null };
  }
  // 122: tautan Google Drive untuk berkas yudisium yang terlalu besar.
  if (nama === 'mhs_tautan_berkas') {
    if (p.jenis !== 'yudisium') return pmGagal('Tautan berkas hanya untuk berkas yudisium.');
    const tolak = yudTolakUnggah(p, a.p_jenis); if (tolak) return pmGagal(tolak);
    if (!/^https:\/\/(drive|docs)\.google\.com\/\S+$/.test(a.p_url || '')) return pmGagal('Tempelkan tautan Google Drive (diawali https://drive.google.com/ atau https://docs.google.com/).');
    const b = { id: baru(), pengajuan_id: p.id, jenis: a.p_jenis, nama: a.p_nama || 'Tautan Google Drive', url: a.p_url, tautan: true, oleh: 'mahasiswa', dibuat: new Date().toISOString() };
    (DB.pengajuan_berkas ||= []).push(b); yudSesudahUnggah(p, a.p_jenis, b.id); simpan(); return { data: b.id, error: null };
  }
  if (nama === 'mhs_kirim') {
    if (p.jenis === 'yudisium') return pmGagal('Berkas yudisium tidak perlu dikirim: tiap berkas yang diunggah langsung diperiksa admin prodi.');   // 257
    // 231: cuti (dokumen pendukung + dosen wali dari perwalian terakhir) dan undur diri (langsung Kaprodi); pesan sama dengan SQL.
    if (['cuti', 'undur_diri'].includes(p.jenis)) {
      const d = p.data || {}, cuti = p.jenis === 'cuti';
      if (!(cuti ? d.semester_cuti && d.ta_cuti : d.semester_mulai && d.ta_mulai) || String(d.alasan || '').length < 10)
        return pmGagal(cuti ? 'Isi semester dan tahun akademik cuti, serta alasan cuti (minimal 10 huruf).'
          : 'Isi semester dan tahun akademik mulai mengundurkan diri, serta alasannya (minimal 10 huruf).');
      let wali = null;
      if (cuti) {
        if (!(DB.pengajuan_berkas || []).some(b => b.pengajuan_id === p.id && b.jenis === 'dokumen_pendukung')) return pmGagal('Unggah dokumen pendukung alasan cuti dulu (wajib).');
        const ms = (DB.mahasiswa_semester || []).filter(x => x.nim === p.nim).sort((x, y) => (y.ts - x.ts) || String(y.semester).localeCompare(String(x.semester)));
        wali = ms[0]?.wali_id || null;
        if (!wali) return pmGagal('Dosen wali Anda belum tercatat di situs prodi; hubungi admin prodi.');
      }
      if (!pmFormulir(p)) return pmGagal('Unggah formulir bertanda tangan dulu: unduh formulir, cetak, tanda tangani di atas materai bersama orang tua/wali, pindai, lalu unggah sebagai PDF.');
      p.status = cuti ? 'pembimbing' : 'admin'; p.pembimbing_id = wali; p.diperbarui = new Date().toISOString();
      pmRiwayat(p, p.status, 'mahasiswa'); simpan(); return { data: p.status, error: null };
    }
    if (p.jenis === 'kp' && p.data?.susulan === 'selesai') return pmGagal('KP yang sudah selesai dikirim dengan tombol Kirim laporan selesai.');
    // 107: KP = surat permohonan atau surat balasan, langsung ke koordinator KP/admin.
    if (p.jenis === 'kp' && !(DB.pengajuan_berkas || []).some(b => b.pengajuan_id === p.id && ['surat_permohonan', 'surat_balasan'].includes(b.jenis)))
      return pmGagal('Unggah surat permohonan KP dulu (atau surat balasan instansi bila Anda sudah diterima).');
    // 110: pengajuan pembimbing TA langsung ke koordinator TA; seminar/sidang memakai pembimbing yang ditetapkan.
    const aju = p.jenis === 'ta' && p.data?.tahap_ta === 'penetapan_pembimbing';
    if (aju && !p.data?.kk_ta) return pmGagal('Pilih kelompok keahlian TA dan tulis judul awal.');
    // 224 (pemilik 2026-12-01): pembimbing 1 boleh lintas KK; tidak ada tolakan KK.
    if (p.jenis === 'ta' && !aju && tetapTA) { p.pembimbing_id = tetapTA.pembimbing_id; p.data = { ...p.data, pembimbing_2: tetapTA.data.pembimbing_2,
      pembimbing_2_lain: tetapTA.data.pembimbing_2_lain, pembimbing_2_instansi: tetapTA.data.pembimbing_2_instansi,   // 217, 218
      pembimbing_2_jabatan: tetapTA.data.pembimbing_2_jabatan }; }
    // Berkas wajib dan bunyi pesannya sama dengan mhs_kirim (144); kabar = foto kegiatan (2026-11-24: sebelumnya tidak ditiru).
    const wajib = p.jenis === 'lomba' ? 'laporan_lomba' : p.jenis === 'ta' && !aju ? 'naskah_ta' : p.jenis === 'luaran' ? 'bukti_luaran'
      : p.jenis === 'kabar' ? 'foto' : null;   // surat (93): tanpa berkas wajib
    const namaWajib = { naskah_ta: 'naskah TA', bukti_luaran: 'bukti publikasi/luaran', foto: 'foto kegiatan' };
    if (wajib && !(DB.pengajuan_berkas || []).some(b => b.pengajuan_id === p.id && b.jenis === wajib))
      return pmGagal(`Unggah berkas wajib dulu: ${namaWajib[wajib] || wajib.replace(/_/g, ' ')}.`);
    // 174: seminar/sidang TA = berkas wajib tahapnya (ta_berkas), pesan sama dengan ta_periksa_berkas.
    const tahapTA = p.jenis === 'ta' ? p.data?.tahap_ta : null;   // 176: termasuk pengajuan pembimbing TA
    const kurangTA = (DB.ta_berkas || []).filter(t => t.tahap === tahapTA && t.aktif && t.wajib
      && !(DB.pengajuan_berkas || []).some(b => b.pengajuan_id === p.id && b.jenis === t.kode)).sort((a, b) => a.urut - b.urut).map(t => t.label);
    // 175: minimal bimbingan terkonfirmasi sejak tahap sebelumnya (sesudah pemeriksaan berkas, sama dengan urutan trigger).
    if (tahapTA && !aju && !kurangTA.length) { const s = pmSyaratBimb(p.nim, tahapTA);
      if (!s.cukup) return pmGagal(`Bimbingan terkonfirmasi${s.sejak ? ' sejak tahap sebelumnya (' + s.sejak.split('-').reverse().join('-') + ')' : ''}: baru ${s.terhitung} dari minimal ${s.minimal}. Catat bimbingan Anda di bagian Catatan bimbingan dan minta pembimbing mengonfirmasinya (catatan yang 14 hari tidak ditanggapi terkonfirmasi otomatis).`); }
    // 185: sidang akhir = persen kemiripan diisi dan tidak di atas batas (sesudah berkas dan bimbingan, sama dengan urutan trigger).
    if (tahapTA === 'sidang_akhir' && !kurangTA.length) {
      const km = p.data?.kemiripan_persen, bt = +((DB.pengaturan || []).find(x => x.kunci === 'ta_batas_kemiripan')?.nilai ?? 25);
      if (km == null || km === '') return pmGagal('Isi persen kemiripan laporan akhir (dari laporan cek kemiripan) dulu.');
      if (+km > bt) return pmGagal(`Kemiripan ${km} % di atas batas ${bt} %. Perbaiki laporan akhir dan cek kemiripan ulang sebelum mendaftar sidang akhir.`);
    }
    if (kurangTA.length) return pmGagal(`Berkas wajib ${{ penetapan_pembimbing: 'pengajuan pembimbing TA', seminar_proposal: 'seminar proposal', seminar_kemajuan: 'seminar kemajuan', sidang_akhir: 'sidang akhir' }[tahapTA]} belum lengkap: ${kurangTA.join(', ')}.`);
    // 122: yudisium = 14 berkas wajib (daftar bawaan patch 122), langsung ke admin prodi.
    if (p.jenis === 'yudisium') {
      const ada = new Set((DB.pengajuan_berkas || []).filter(b => b.pengajuan_id === p.id).map(b => b.jenis));
      const kurang = ['yud_form_pendaftaran', 'yud_laporan_ta', 'yud_transkrip', 'yud_pem', 'yud_toefl', 'yud_bebas_pustaka', 'yud_repository',
        'yud_bebas_alat_lab', 'yud_foto_warna', 'yud_foto_bw', 'yud_bebas_fasilitas', 'yud_bebas_plagiasi', 'yud_form_fpi', 'yud_artikel'].filter(k => !ada.has(k));
      if (kurang.length) return pmGagal('Berkas wajib belum lengkap: ' + kurang.join(', ') + '.');
    }
    const ke = ['surat', 'kp', 'yudisium'].includes(p.jenis) || aju ? 'admin' : 'pembimbing';
    p.status = ke; p.diperbarui = new Date().toISOString(); pmRiwayat(p, ke, 'mahasiswa'); simpan();
    return { data: ke, error: null };
  }
  return pmGagal('Fungsi tiruan tidak dikenal: ' + nama);
}
// Situs coba (pemilik 2026-11-19): "email" tautan pribadi tampil sebagai kotak di halaman, tautannya bisa langsung diklik.
function emailCoba(ke, xs){
  if (typeof document === 'undefined') return;
  document.getElementById('emailCoba')?.remove();
  const d = document.createElement('div'); d.id = 'emailCoba'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Email tiruan');
  d.style.cssText = 'position:fixed;right:12px;bottom:130px;z-index:99999;max-width:360px;background:#fff;color:#1a1a1a;border:2px solid #7a4a00;'
    + 'border-radius:10px;padding:12px 14px;box-shadow:0 6px 24px rgba(0,0,0,.25);font:14px/1.45 system-ui,sans-serif';
  const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  d.innerHTML = `<b>EMAIL TIRUAN (${LATIHAN ? 'latihan' : 'situs coba'})</b><button type="button" aria-label="Tutup" style="float:right;border:0;background:none;font-size:18px;cursor:pointer">×</button>
    <div style="color:#555;margin:2px 0 8px">Ke: ${e(ke)}. Di situs sungguhan tautan ini dikirim ke email kampus.</div>
    ${xs.length ? xs.map(([l, t]) => `<div style="margin:4px 0"><a href="pengajuan.html?dari=email-coba${LATIHAN ? '&latihan=1' : ''}#t=${e(t)}" style="color:#0b4ea2;font-weight:600">Buka tautan pribadi</a> · ${e(l)}</div>`).join('')
      : '<div>Tidak ada pengajuan untuk NIM ini.</div>'}`;
  d.querySelector('button').onclick = () => d.remove();
  document.body.appendChild(d);
}
function pmAppsScript(q){
  const isi = { ok: true, name: 'contoh.txt', mime: 'text/plain', data: btoa('Berkas contoh (situs coba)') };
  // 179: lampiran catatan bimbingan TA (tiruan): unggah mencatat nama + tautan contoh; buka mengembalikan berkas contoh.
  if (q.kind === 'mhs_bimbingan_unggah' || q.kind === 'mhs_bimbingan_buka' || q.kind === 'ta_bimbingan_buka') {
    const b = (DB.ta_bimbingan || []).find(x => x.id === +q.id && (q.kind === 'ta_bimbingan_buka' || x.nim === pmToken(q.t)?.nim));
    if (!b) return { ok: false, error: 'Catatan bimbingan tidak ditemukan.' };
    if (q.kind !== 'mhs_bimbingan_unggah') return b.lampiran_url ? isi : { ok: false, error: 'Lampiran tidak ada (atau sudah dihapus 30 hari setelah lulus).' };
    if (!/\.(pdf|jpe?g|png)$/i.test(q.filename || '')) return { ok: false, error: 'Mahasiswa hanya bisa mengunggah PDF, JPG, atau PNG. Simpan berkas Word/Excel sebagai PDF dulu.' };
    if (pmBimbSah(b)) return { ok: false, error: 'Catatan yang sudah terkonfirmasi tidak bisa diberi lampiran.' };
    Object.assign(b, { lampiran_nama: q.filename, lampiran_url: `https://drive.google.com/file/d/contohlampiran${baru()}abcdefghij/view`, lampiran_dihapus: null });
    simpan(); return { ok: true, name: q.filename };
  }
  if (q.kind === 'mhs_ajukan') {
    // 106/107: satu KP aktif per NIM.
    if (q.jenis === 'kp' && PM().some(o => o.nim === q.nim && o.jenis === 'kp' && !['ditolak', 'dibatalkan'].includes(o.status) && !(o.tahap === 'selesai' && o.status === 'disetujui')))
      return { ok: false, error: 'NIM ini masih punya KP yang dalam proses; satu mahasiswa hanya satu KP aktif. Bila surat pengantar ditolak instansi, buka tautan pengajuan itu dan laporkan di "Jawaban instansi" (ditolak); sesudah itu pengajuan baru bisa dibuat. Tautan hilang? Minta tautan baru.' };
    const t = 'tokencoba' + baru() + 'x'.repeat(30), p = { id: baru(), jenis: q.jenis, nim: q.nim, nama: q.nama, email: q.nim + '@student.contoh.ac.id',
      pembimbing_id: q.pembimbing_id, data: q.data, status: 'draf', token: t, dibuat: new Date().toISOString(), diperbarui: new Date().toISOString() };
    pmTandaiSipil(p); PM().push(p); pmRiwayat(p, 'draf', 'mahasiswa'); simpan();
    console.log('[coba] tautan pengajuan: ' + new URL('pengajuan.html#t=' + t, location.href).href);
    emailCoba(p.email, [[`${p.jenis.toUpperCase()}: ${p.data?.instansi || p.data?.nama_kegiatan || p.data?.judul || 'pengajuan baru'}`, t]]);
    return { ok: true, email: p.email };
  }
  if (q.kind === 'mhs_tautan_ulang') {
    const xs = PM().filter(o => o.nim === q.nim);
    emailCoba(q.nim + '@student.contoh.ac.id', xs.map(o => [`${o.jenis.toUpperCase()}: ${o.data?.instansi || o.data?.nama_kegiatan || o.data?.judul || '—'} (${o.status})`, o.token]));
    return { ok: true, email: q.nim + '@student.contoh.ac.id' };
  }
  // RPS (102; 113: RPS bertanda tangan Dekan), tiruan: tautan Drive palsu.
  if (q.kind === 'rps') return { ok: true, url: `https://drive.google.com/file/d/contohrps${baru()}abcdefghij/view`, name: q.filename };
  // 178: arsip TA (tiruan Apps Script): isi HTML disimpan di peramban; "Buka" mengembalikannya sebagai HTML.
  if (q.kind === 'ta_arsip_simpan' || q.kind === 'ta_arsip_buka') {
    const saya = (DB.dosen || []).find(d => d.email === email());
    const koor = !!saya && (saya.peran === 'admin' || (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'koordinator_ta' && !k.selesai));
    if (!koor) return { ok: false, error: 'Arsip TA disimpan koordinator TA atau admin.' };
    const A = (DB.ta_arsip ||= []);
    if (q.kind === 'ta_arsip_buka') { const a = A.find(x => x.nim === q.nim);
      if (!a) return { ok: false, error: 'Arsip TA mahasiswa ini belum disimpan.' };
      return { ok: true, name: `Arsip TA ${a.nim}.html`, mime: 'text/html', data: btoa(unescape(encodeURIComponent(a.html))) }; }
    if (!pmArsipSiap().some(r => r.nim === q.nim)) return { ok: false, error: `Mahasiswa ${q.nim} belum lulus sidang akhir (atau revisinya belum selesai).` };
    const lama = A.find(x => x.nim === q.nim);
    const baris = { nim: q.nim, nama: q.nama, url: `https://drive.google.com/file/d/contoharsip${baru()}abcdefghij/view`, oleh: saya.nama,
      dibuat: new Date().toISOString(), html: q.html };
    if (lama) Object.assign(lama, baris); else A.push(baris);
    simpan(); return { ok: true, url: baris.url, name: `Arsip TA ${q.nim} ${q.nama}.pdf` };
  }
  if (q.kind === 'mhs_unggah' || q.kind === 'mhs_unggah_prodi') {
    // Mahasiswa hanya PDF dan gambar (sama dengan MHS_EXT di Code.gs, pemilik 2026-11-20).
    if (q.kind === 'mhs_unggah' && !/\.(pdf|jpe?g|png)$/i.test(q.filename || '')) return { ok: false, error: 'Mahasiswa hanya bisa mengunggah PDF, JPG, atau PNG. Simpan berkas Word/Excel sebagai PDF dulu.' };
    const p = q.kind === 'mhs_unggah' ? pmToken(q.t) : PM().find(x => x.id === q.pengajuan_id);
    if (!p) return { ok: false, error: 'Tautan tidak berlaku.' };
    // 253: formulir bertanda tangan: PDF, satu per pengajuan; isinya disimpan (maks. 2 MB di situs coba) untuk dibubuhi QR.
    if (q.jenis_berkas === 'formulir_ttd') {
      if (!/\.pdf$/i.test(q.filename || '')) return { ok: false, error: 'Formulir bertanda tangan diunggah sebagai PDF (hasil pindai/scan disimpan sebagai PDF).' };
      if (pmFormulir(p)) return { ok: false, error: 'Formulir bertanda tangan sudah diunggah. Buang yang lama dulu bila ingin menggantinya.' };
      if (String(q.data || '').length > 2.8e6) return { ok: false, error: 'Situs coba: PDF formulir paling besar 2 MB.' };
    }
    if (q.kind === 'mhs_unggah') { const tolak = yudTolakUnggah(p, q.jenis_berkas); if (tolak) return { ok: false, error: tolak }; }   // 257
    const bid = baru();
    (DB.pengajuan_berkas ||= []).push({ id: bid, pengajuan_id: p.id, jenis: q.jenis_berkas, nama: q.filename,
      url: `https://drive.google.com/file/d/contohberkas${baru()}abcdefghij/view`, oleh: q.kind === 'mhs_unggah' ? 'mahasiswa' : email(), dibuat: new Date().toISOString() });
    if (q.jenis_berkas === 'formulir_ttd') { (DB.berkas_isi ||= {})[bid] = q.data; pmTanpaQR(p); }
    if (q.kind === 'mhs_unggah_prodi') pmRiwayat(p, p.status, 'Admin', 'Mengunggah surat pengantar');
    if (q.kind === 'mhs_unggah') yudSesudahUnggah(p, q.jenis_berkas, bid);   // 257
    simpan(); return { ok: true };
  }
  if (q.kind === 'mhs_buang') {
    const b = (DB.pengajuan_berkas || []).find(x => x.id === q.berkas);
    if (b?.jenis === 'formulir_ttd') { pmTanpaQR(PM().find(x => x.id === b.pengajuan_id)); delete DB.berkas_isi?.[b.id]; }
    DB.pengajuan_berkas = (DB.pengajuan_berkas || []).filter(b => b.id !== q.berkas); simpan(); return { ok: true };
  }
  if (q.kind === 'mhs_buka' || q.kind === 'mhs_buka_prodi') {
    const b = (DB.pengajuan_berkas || []).find(x => x.id === q.berkas), data = DB.berkas_isi?.[q.berkas];
    return data ? { ok: true, name: b?.nama || 'formulir.pdf', mime: 'application/pdf', data } : isi;
  }
  // 253: PDF yang sudah dibubuhi QR menggantikan pindaian (sama dengan mhsStempel_ + formulir_stempel_catat).
  if (q.kind === 'mhs_stempel') {
    const b = (DB.pengajuan_berkas || []).find(x => x.id === q.berkas && x.jenis === 'formulir_ttd');
    const p = b && PM().find(x => x.id === b.pengajuan_id), saya = (DB.dosen || []).find(d => d.email === email());
    if (!p) return { ok: false, error: 'Formulir bertanda tangan tidak ditemukan.' };
    const peran = pmPeranQR(p, saya);
    if (!peran) return { ok: false, error: 'QR pada formulir dibubuhkan dosen wali mahasiswa ini (tahap dosen wali) atau Kaprodi yang sedang menjabat (tahap Kaprodi).' };
    if (p.data?.['stempel_' + peran]) return { ok: false, error: 'QR Anda sudah dibubuhkan pada formulir ini.' };
    if (!String(q.data || '').startsWith('JVBER')) return { ok: false, error: 'Hasil pembubuhan bukan PDF.' };
    (DB.berkas_isi ||= {})[b.id] = q.data;
    b.url = `https://drive.google.com/file/d/contohberkas${baru()}abcdefghij/view`;
    p.data = { ...p.data, ['stempel_' + peran]: { nama: saya.nama_gelar || saya.nama, waktu: new Date().toISOString() } };
    p.diperbarui = new Date().toISOString(); simpan(); return { ok: true, name: b.nama };
  }
  if (q.kind === 'mhs_kabari') return { ok: true, terkirim: false, antre: true };   // 263: email diantre 4 jam
  // 266: lampiran insentif (sama dengan insentif_lampiran_url 266 + insentifLampiran_ 265): pengklaim, admin, atau Kaprodi aktif;
  // naskah, korespondensi (bila pengklaim penulis korespondensi), lalu spesimen tanda tangan pengklaim. Tautan Drive diisi PDF contoh.
  if (q.kind === 'insentif_lampiran') {
    const saya = (DB.dosen || []).find(d => d.email === email());
    const k = (DB.insentif_publikasi || []).find(x => x.id === +q.id);
    if (!k) return { ok: false, error: 'Klaim insentif tidak ditemukan.' };
    const pengelola = saya?.peran === 'admin' || (DB.koordinator || []).some(x => x.dosen_id === saya?.id && x.jabatan === 'kaprodi' && !x.selesai);
    if (!(pengelola || k.pengklaim_id === saya?.id)) return { ok: false, error: 'Lampiran insentif diunduh pengklaim, admin prodi, atau Kaprodi aktif.' };
    const kor = (DB.karya_penulis || []).some(p => p.karya_id === k.karya_id && p.dosen_id === k.pengklaim_id && p.korespondensi);
    const urut = ['naskah', 'korespondensi'];
    const berkas = (DB.karya_bukti || []).filter(b => b.karya_id === k.karya_id && (b.jenis === 'naskah' || (kor && b.jenis === 'korespondensi')))
      .sort((x, y) => urut.indexOf(x.jenis) - urut.indexOf(y.jenis) || String(x.id).localeCompare(String(y.id)))
      .map(b => /^https:\/\/(drive|docs)\.google\.com\/|lkd\.html\?f=/.test(b.url)
        ? { jenis: b.jenis, judul: b.judul || '', url: b.url, name: `${b.jenis}.pdf`, mime: 'application/pdf',
            data: pdfContoh(`Berkas contoh: ${b.jenis === 'naskah' ? 'Artikel' : 'Bukti korespondensi'} (situs coba)`) }
        : { jenis: b.jenis, judul: b.judul || '', url: b.url, alasan: 'bukan berkas Drive prodi' });
    const ttd = (DB.berkas_isi || {})[`spes:${k.pengklaim_id}:ttd`];
    if (ttd) berkas.push({ jenis: 'ttd', judul: 'Spesimen tanda tangan pengaju', url: 'https://drive.google.com/file/d/spesimen/view', name: 'ttd.png',
      mime: ttd.startsWith('/9j/') ? 'image/jpeg' : 'image/png', data: ttd });
    return { ok: true, berkas };
  }
  // 251: tanda terima TA (sekali per pengiriman) dan email koordinasi jadwal (tiruan: tidak ada email; riwayat dicatat).
  if (q.kind === 'mhs_terima') {
    const p = pmToken(q.t);
    if (!p || p.jenis !== 'ta' || !['pembimbing', 'admin'].includes(p.status)) return { ok: true, terkirim: false };
    const kirim = (DB.pengajuan_riwayat || []).filter(r => r.pengajuan_id === p.id && r.oleh === 'mahasiswa' && ['pembimbing', 'admin'].includes(r.status))
      .map(r => r.waktu).sort().at(-1);
    if (!kirim || (p.tanda_terima && p.tanda_terima >= kirim)) return { ok: true, terkirim: false };
    p.tanda_terima = new Date().toISOString(); simpan();
    console.log('[coba] tanda terima dikirim ke ' + p.email);
    return { ok: true, terkirim: true };
  }
  if (q.kind === 'ta_koordinasi') {
    const p = PM().find(x => x.id === +q.pengajuan_id);
    if (!p) return { ok: false, error: 'Pengajuan seminar/sidang TA tidak ditemukan.' };
    const n = [p.pembimbing_id, p.data?.pembimbing_2].filter(Boolean).length + (p.ta_penguji || []).length;
    pmRiwayat(p, p.status, 'Admin', `Email koordinasi jadwal dikirim ke mahasiswa (tembusan ke ${n} dosen).`); simpan();
    console.log('[coba] email koordinasi: ' + q.isi);
    return { ok: true, terkirim: true, tembusan: n };
  }
  // 120: email undangan reviewer (Code.gs rpsReviewKabari_), tiruan tanpa email sungguhan.
  if (q.kind === 'rps_review_kabari') {
    const e = String(email()).toLowerCase(), saya = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
    const boleh = saya?.peran === 'admin' || (DB.koordinator || []).some(k => k.dosen_id === saya?.id && k.jabatan === 'kaprodi' && !k.selesai);
    const v = (DB.mk_rps_review || []).find(x => x.kurikulum === q.kurikulum && x.kode_mk === q.kode && x.reviewer_id === q.reviewer);
    if (!boleh) return { ok: false, error: 'Email undangan reviewer dikirim Kaprodi aktif atau admin.' };
    if (!v || v.kirim_pada) return { ok: false, error: 'Dosen ini tidak ditunjuk sebagai reviewer RPS ini, atau review sudah dikirim.' };
    v.dikabari_pada = new Date().toISOString(); simpan();
    return { ok: true, ke: (DB.dosen || []).find(x => x.id === v.reviewer_id)?.email + ' (tiruan, tidak terkirim)' };
  }
  return null;
}

// 254: tanda tangan dokumen (tiruan supabase/254 + Code.gs ttd*_): admin mengajukan PDF, Kaprodi aktif menandatangani dengan
// spesimen miliknya; isi PDF dan spesimen disimpan di peramban (DB.berkas_isi, maks. 2 MB di situs coba); email = emailTtd.
const TTD = () => (DB.ttd_dokumen ||= []);
const ttdSaya = () => (DB.dosen || []).find(d => d.email === email());
const ttdKaprodi = () => (DB.koordinator || []).find(k => k.jabatan === 'kaprodi' && !k.selesai && (!k.mulai || k.mulai <= hariWIB()))?.dosen_id ?? null;
const ttdOrang = id => { const d = (DB.dosen || []).find(x => x.id === id); return d ? { nama: d.nama_gelar || d.nama, email: d.email } : null; };
const ttdHari = () => +((DB.pengaturan || []).find(x => x.kunci === 'ttd_dokumen_simpan_hari')?.nilai ?? 30);
const ttdUrl = () => `https://drive.google.com/file/d/contohttd${baru()}abcdefghij/view`;
// 268: tiruan RLS ttd_dokumen_baca (admin, Kaprodi aktif, pemutus, pengaju) dan ttd_boleh_ajukan (admin, dosen aktif bukan asesor/pimpinan).
const ttdBolehBaca = r => { const s = ttdSaya(); return !!s && (s.peran === 'admin' || ttdKaprodi() === s.id || r.diputuskan_oleh === s.id || r.diajukan_oleh === s.id); };
const ttdBolehAjukan = s => !!s && (s.peran === 'admin' || (s.aktif !== false && !['asesor', 'pimpinan'].includes(s.peran)));
function emailTtd(ke, subjek, mendesak = false){
  console.log(`[coba] email ke ${ke?.email}: ${subjek}`);
  if (typeof document === 'undefined') return;
  document.getElementById('emailCoba')?.remove();
  const d = document.createElement('div'); d.id = 'emailCoba'; d.setAttribute('role', 'status');
  d.style.cssText = 'position:fixed;right:12px;bottom:130px;z-index:99999;max-width:360px;background:#fff;color:#1a1a1a;border:2px solid #7a4a00;'
    + 'border-radius:10px;padding:10px 14px;box-shadow:0 6px 24px rgba(0,0,0,.25);font:14px/1.45 system-ui,sans-serif';
  // 261 (hemat kuota): email tidak langsung; dikirim 4 jam kemudian (jam kerja) hanya bila penerima belum membuka ruang kerja.
  // 262: dokumen mendesak = email seketika.
  d.textContent = mendesak ? `EMAIL TIRUAN, seketika (mendesak) ke ${ke?.email || '-'}: MENDESAK: ${subjek}`
    : `EMAIL TIRUAN, ditunda 4 jam dan dilewati bila ${ke?.email || '-'} sudah membuka ruang kerja: ${subjek}`;
  document.body.appendChild(d); setTimeout(() => d.remove(), 6000);
}
// 272: tanda tangan QR (tiruan supabase/272): ttd_qr; insentif ditandatangani pengklaim, dokumen dengan kode yang disiapkan Kaprodi.
const QR = () => (DB.ttd_qr ||= []);
const uuidCoba = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)));
function cabutQr(ref, alasan, jenis = 'insentif'){
  for (const x of QR()) if (x.jenis === jenis && x.ref_id === ref && !x.dicabut) Object.assign(x, { dicabut: new Date().toISOString(), alasan_cabut: alasan });
}
// Padanan ttd_qr_insentif_buat: cabut yang berlaku, lalu tanda tangan baru atas nama pengklaim.
function qrInsentif(k, waktu, alasan){
  cabutQr(k.id, alasan);
  const d = yudDosen(k.pengklaim_id), judul = (DB.karya || []).find(x => x.id === k.karya_id)?.judul || 'publikasi';
  const x = { kode: uuidCoba(), jenis: 'insentif', ref_id: k.id, penanda_id: k.pengklaim_id, nama: d ? (d.nama_gelar || d.nama) : '-', peran: 'Pengaju',
    judul: 'Formulir Pengajuan Insentif Publikasi Dosen: ' + judul, dibuat: new Date().toISOString(), ditandatangani: waktu, dicabut: null, alasan_cabut: null };
  QR().push(x); return x;
}
// 273: sidik SHA-256 berkas PDF (tiruan supabase/273; hak akses disederhanakan: cukup masuk).
function sidikRpc(nama, a){
  const S = (DB.sidik_pdf ||= []), kode = String(a.p_kode || '').toLowerCase(), sidik = String(a.p_sidik || '').toLowerCase();
  if (nama === 'sidik_cek') {
    const x = S.find(y => y.kode === kode && y.sidik === sidik);
    return { data: { ada: S.some(y => y.kode === kode), cocok: !!x, ket: x?.ket || null, dibuat: x?.dibuat || null }, error: null };
  }
  const gagal = message => ({ data: null, error: { message } });
  if (!ttdSaya()) return gagal('Masuk dulu.');
  if (!/^[0-9a-f]{64}$/.test(sidik)) return gagal('Sidik berkas tidak sah.');
  let ket = null;
  if (a.p_sumber === 'ttd') ket = QR().find(y => y.kode === kode && !y.dicabut)?.jenis || null;
  else if (a.p_sumber === 'mhs') { const p = (DB.pengajuan_mahasiswa || []).find(y => y.data?.kode_verifikasi === kode); ket = p ? (p.status === 'pembimbing' ? 'wali' : 'kaprodi') : null; }
  else if (a.p_sumber === 'yudisium') { const p = (DB.pengajuan_mahasiswa || []).find(y => ['hapus_mk', 'fpi'].some(f => y.data?.[f]?.kode === kode));
    ket = p ? ['hapus_mk', 'fpi'].find(f => p.data[f]?.kode === kode) : null; }
  if (!ket) return gagal('Sidik berkas dicatat yang berhak membuat berkas itu.');
  if (!S.some(y => y.sidik === sidik)) S.push({ sidik, sumber: a.p_sumber, kode, ket, dibuat: new Date().toISOString() });
  simpan(); return { data: { ok: true, ket }, error: null };
}
// 274: bentuk bubuhan dokumen Kaprodi (tanda tangan / paraf / keduanya); insentif = null.
function bentukQr(x){
  if (x.jenis !== 'dokumen') return null;
  const d = TTD().find(y => y.id === x.ref_id), t = +(d?.jumlah_ttd || 0), p = +(d?.jumlah_paraf || 0);
  return t && p ? 'ttd_paraf' : p ? 'paraf' : 'ttd';
}
function ttdRpc(nama, a){
  const saya = ttdSaya(), admin = saya?.peran === 'admin', r = TTD().find(x => x.id === +a.p_id);
  const gagal = message => ({ data: null, error: { message } }), ok = data => { simpan(); return { data, error: null }; };
  if (nama === 'ttd_simpan_hari') return { data: ttdHari(), error: null };
  if (nama === 'ttd_qr_cek') {   // 272: publik; hanya kode yang sudah sah
    const x = QR().find(y => y.kode === String(a.p_kode || '').toLowerCase() && y.ditandatangani);
    return { data: x ? { ditemukan: true, jenis: x.jenis, judul: x.judul, nama: x.nama, peran: x.peran, waktu: x.ditandatangani,
      berlaku: !x.dicabut, dicabut: x.dicabut || null, alasan: x.alasan_cabut || null, bentuk: bentukQr(x) } : { ditemukan: false }, error: null };
  }
  const namaSaya = () => saya.nama_gelar || saya.nama;
  if (nama === 'ttd_insentif') {   // 272
    const k = (DB.insentif_publikasi || []).find(x => x.id === +a.p_id);
    if (!k) return gagal('Klaim insentif tidak ditemukan.');
    if (!saya || k.pengklaim_id !== saya.id) return gagal('Formulir ditandatangani pengklaimnya sendiri.');
    if (k.status === 'cair') return gagal('Insentif klaim ini sudah cair; formulirnya tidak ditandatangani ulang.');
    const x = qrInsentif(k, new Date().toISOString(), 'Ditandatangani ulang');
    return ok({ kode: x.kode, nama: x.nama, peran: x.peran, waktu: x.ditandatangani });
  }
  if (nama === 'ttd_dokumen_kode') {   // 272
    if (!r) return gagal('Dokumen tidak ditemukan.');
    if (!saya || ttdKaprodi() !== saya.id) return gagal('Dokumen ini ditandatangani Kaprodi yang sedang menjabat.');
    if (r.status !== 'menunggu') return gagal('Dokumen ini tidak sedang menunggu tanda tangan.');
    DB.ttd_qr = QR().filter(y => !(y.jenis === 'dokumen' && y.ref_id === r.id && !y.ditandatangani && y.penanda_id !== saya.id));
    let x = QR().find(y => y.jenis === 'dokumen' && y.ref_id === r.id && !y.ditandatangani);
    if (!x) QR().push(x = { kode: uuidCoba(), jenis: 'dokumen', ref_id: r.id, penanda_id: saya.id, nama: namaSaya(), peran: 'Ketua Program Studi',
      judul: r.judul, dibuat: new Date().toISOString(), ditandatangani: null, dicabut: null, alasan_cabut: null });
    return ok({ kode: x.kode, nama: x.nama, peran: x.peran });
  }
  if (nama === 'ttd_atur_simpan') {
    if (!admin) return gagal('Lama simpan diatur admin.');
    if (!(+a.p_hari >= 7 && +a.p_hari <= 365)) return gagal('Lama simpan: 7 sampai 365 hari.');
    const P = (DB.pengaturan ||= []), x = P.find(y => y.kunci === 'ttd_dokumen_simpan_hari');
    if (x) x.nilai = +a.p_hari; else P.push({ kunci: 'ttd_dokumen_simpan_hari', nilai: +a.p_hari, keterangan: '254' });
    return ok(+a.p_hari);
  }
  if (nama === 'ttd_dokumen_batalkan') {
    if (r?.status !== 'menunggu' || !(admin || r.diajukan_oleh === saya?.id)) return gagal('Hanya ajuan Anda yang masih menunggu yang bisa dibatalkan.');   // 268
    Object.assign(r, { status: 'dibatalkan', diputuskan: new Date().toISOString(), diputuskan_oleh: saya.id }); return ok('dibatalkan');
  }
  if (nama === 'ttd_dokumen_diunduh') {
    if (r?.status !== 'ditandatangani' || r.diunduh || !(admin || r.diajukan_oleh === saya?.id)) return ok('tidak');   // 268: pengaju atau admin
    Object.assign(r, { diunduh: new Date().toISOString(), diunduh_oleh: saya.id }); return ok('dicatat');
  }
  return gagal('mock-sb: RPC ' + nama + ' tidak ditiru.');
}
// PDF satu halaman yang sah (xref benar) berisi satu baris teks ASCII, base64; isi berkas contoh di situs coba (266).
function pdfContoh(teks){
  const n = '\n', isi = `BT /F1 20 Tf 72 760 Td (${String(teks).replace(/[^ -~]/g, '?').replace(/[()\\]/g, '')}) Tj ET`;
  const obj = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${isi.length} >>${n}stream${n}${isi}${n}endstream`];
  let s = '%PDF-1.4' + n; const off = [];
  obj.forEach((o, i) => { off.push(s.length); s += `${i + 1} 0 obj${n}${o}${n}endobj${n}`; });
  const x = s.length;
  s += `xref${n}0 ${obj.length + 1}${n}0000000000 65535 f ${n}` + off.map(o => String(o).padStart(10, '0') + ' 00000 n ' + n).join('')
    + `trailer${n}<< /Size ${obj.length + 1} /Root 1 0 R >>${n}startxref${n}${x}${n}%%EOF${n}`;
  return btoa(s);
}
function ttdAppsScript(q){
  const saya = ttdSaya(), admin = saya?.peran === 'admin', kaprodi = !!saya && ttdKaprodi() === saya.id, ISI = (DB.berkas_isi ||= {});
  const tolak = error => ({ ok: false, error }), kini = new Date().toISOString();
  if (!saya) return tolak('Belum masuk. Muat ulang halaman lalu masuk lagi.');
  const S = (DB.ttd_spesimen ||= []);
  if (q.kind === 'ttd_spesimen_unggah') {
    const jenis = q.jenis === 'paraf' ? 'paraf' : 'ttd';
    if (q.buang && jenis === 'ttd') return tolak('Spesimen tanda tangan diganti, tidak dibuang.');
    if (!q.buang && !/^(iVBOR|\/9j\/)/.test(String(q.data || ''))) return tolak('Spesimen harus gambar PNG (disarankan, latar transparan) atau JPG.');
    if (String(q.data || '').length > 2.8e6) return tolak('Gambar spesimen terlalu besar (> 2 MB).');
    let x = S.find(y => y.dosen_id === saya.id); if (!x) S.push(x = { dosen_id: saya.id, ttd_url: null, paraf_url: null });
    x[jenis + '_url'] = q.buang ? null : ttdUrl(); x.diperbarui = kini;
    if (q.buang) delete ISI[`spes:${saya.id}:${jenis}`]; else ISI[`spes:${saya.id}:${jenis}`] = q.data;
    simpan(); return { ok: true };
  }
  if (q.kind === 'ttd_spesimen_buka') {
    const jenis = q.jenis === 'paraf' ? 'paraf' : 'ttd', data = ISI[`spes:${saya.id}:${jenis}`];
    if (!data) return tolak(jenis === 'paraf' ? 'Spesimen paraf belum diunggah.' : 'Spesimen tanda tangan belum diunggah.');
    return { ok: true, name: jenis + '.png', mime: data.startsWith('/9j/') ? 'image/jpeg' : 'image/png', data };
  }
  const pdf = d => String(d || '').startsWith('JVBER');
  if (q.kind === 'ttd_ajukan') {
    if (!pdf(q.data)) return tolak('Berkas bukan PDF.');
    if (String(q.data).length > 2.8e6) return tolak('Situs coba: PDF paling besar 2 MB.');
    if (!ttdBolehAjukan(saya)) return tolak('Dokumen diajukan dosen atau admin prodi yang sudah masuk.');   // 268
    const pj = ttdKaprodi(); if (!pj) return tolak('Belum ada Kaprodi aktif (Penugasan koordinator).');
    const judul = String(q.judul || '').trim(); if (judul.length < 3) return tolak('Tulis judul dokumen (paling sedikit 3 huruf).');
    const r = { id: baru(), judul, catatan: String(q.catatan || '').trim() || null, jabatan: 'kaprodi', nama_berkas: q.filename || 'dokumen.pdf',
      url: ttdUrl(), status: 'menunggu', diajukan_oleh: saya.id, diajukan: kini, diputuskan: null, diputuskan_oleh: null, catatan_penanda: null,
      jumlah_ttd: null, jumlah_paraf: null, diunduh: null, diunduh_oleh: null, dihapus: null, dihapus_oleh: null, mendesak: !!q.mendesak };
    TTD().push(r); ISI['ttd:' + r.id] = q.data; simpan();
    emailTtd(ttdOrang(pj), 'Dokumen menunggu tanda tangan Anda: ' + judul, r.mendesak);
    return { ok: true, id: r.id, kabar: r.mendesak ? 'seketika' : 'antre' };
  }
  const r = TTD().find(x => x.id === +q.id);
  const baca = !!r && ttdBolehBaca(r);   // 268: pengaju juga
  if (q.kind === 'ttd_buka') {
    if (!baca) return tolak('Dokumen tidak ditemukan, atau Anda tidak berhak membukanya.');
    if (!r.url) return tolak('Berkas ini sudah dihapus dari Drive prodi.');
    return ISI['ttd:' + r.id] ? { ok: true, name: r.nama_berkas, mime: 'application/pdf', data: ISI['ttd:' + r.id] } : tolak('Situs coba: isi PDF tidak tersimpan.');
  }
  if (q.kind === 'ttd_hapus') {   // 255: hapus berkas sekarang; ajuan menunggu ikut dibatalkan; 268: pengaju atau admin
    if (!r) return tolak('Dokumen tidak ditemukan.');
    if (!(admin || r.diajukan_oleh === saya.id)) return tolak('Berkas dihapus pengajunya atau admin prodi.');
    if (!r.url) return tolak('Berkas ini sudah dihapus.');
    Object.assign(r, { url: null, dihapus: kini, dihapus_oleh: saya.id, status: r.status === 'menunggu' ? 'dibatalkan' : r.status,
      diputuskan: r.diputuskan || kini, diputuskan_oleh: r.diputuskan_oleh || saya.id });
    delete ISI['ttd:' + r.id]; simpan(); return { ok: true };
  }
  if (q.kind === 'ttd_simpan' || q.kind === 'ttd_kembalikan') {
    if (!r || !baca) return tolak('Dokumen tidak ditemukan.');
    if (!kaprodi) return tolak('Dokumen ini ditandatangani Kaprodi yang sedang menjabat.');
    if (r.status !== 'menunggu') return tolak('Dokumen ini tidak sedang menunggu tanda tangan.');
    if (q.kind === 'ttd_kembalikan') {
      const c = String(q.catatan || '').trim(); if (c.length < 5) return tolak('Tulis alasan dikembalikan untuk pengaju (paling sedikit 5 huruf).');
      Object.assign(r, { status: 'dikembalikan', diputuskan: kini, diputuskan_oleh: saya.id, catatan_penanda: c }); simpan();
      emailTtd(ttdOrang(r.diajukan_oleh), 'Dokumen dikembalikan: ' + r.judul, r.mendesak); return { ok: true, kabar: r.mendesak ? 'seketika' : 'antre' };
    }
    if (!pdf(q.data)) return tolak('Berkas bukan PDF.');
    if (+q.ttd + +q.paraf < 1) return tolak('Bubuhkan paling sedikit satu tanda tangan atau paraf.');
    const kq = QR().find(y => y.jenis === 'dokumen' && y.ref_id === r.id && y.penanda_id === saya.id && !y.ditandatangani);   // 272
    if (!kq) return tolak('Kode tanda tangan QR belum disiapkan. Muat ulang halaman (Ctrl+Shift+R), lalu tanda tangani lagi.');
    kq.ditandatangani = kini;
    ISI['ttd:' + r.id] = q.data;
    Object.assign(r, { url: ttdUrl(), status: 'ditandatangani', diputuskan: kini, diputuskan_oleh: saya.id, jumlah_ttd: +q.ttd, jumlah_paraf: +q.paraf });
    simpan(); emailTtd(ttdOrang(r.diajukan_oleh), 'Dokumen sudah ditandatangani: ' + r.judul, r.mendesak);
    return { ok: true, name: r.nama_berkas, kabar: r.mendesak ? 'seketika' : 'antre' };
  }
  return null;
}

// Apps Script tiruan: unggah selalu berhasil, berkas tidak ke mana-mana.
const asli = window.fetch.bind(window);
window.fetch = (u, o) => {
  if (!String(u).includes('script.google.com')) return asli(u, o);
  const q = JSON.parse(o.body);
  const id = 'contohberkas' + baru() + 'abcdefghij';
  const pm = String(q.kind || '').startsWith('ttd_') ? ttdAppsScript(q) : String(q.kind || '').startsWith('mhs_') || String(q.kind || '').startsWith('ta_arsip_') || q.kind === 'ta_bimbingan_buka' || q.kind === 'ta_koordinasi'
    || q.kind === 'rps_review_kabari' || q.kind === 'insentif_lampiran' ? pmAppsScript(q) : q.kind === 'yud_salin' ? yudSalinCoba(q) : q.kind === 'yud_form_simpan' ? yudFormSimpanCoba(q) : null;   // 178: arsip TA; 179: lampiran bimbingan
  const out = pm ? pm : q.kind === 'sidik' ? { ok: true, hasil: [] }
    : { ok: true, url: `https://drive.google.com/file/d/${id}/view`, name: q.filename || 'berkas.pdf', id, ...(q.privat || q.kind === 'bkd' ? { privat: true } : {}) };
  return new Promise(r => setTimeout(() => r(new Response(JSON.stringify(out))), 500));
};

// select('a, b, rel!inner(c, rel2(d)), alias:tabel(e)') -> pohon relasi. nama = tabel yang dimuat, kunci = nama di hasil
// (alias PostgREST bila ada, mis. 'lamaran:asisten_lamaran(status)' di ruang-kerja.html, patch 202).
function urai(s){
  const out = []; let d = 0, cur = '';
  for (const c of String(s || '*')) {
    if (c === '(') d++; if (c === ')') d--;
    if (c === ',' && d === 0) { out.push(cur.trim()); cur = ''; } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(x => x.includes('(')).map(x => {
    const m = x.match(/^(?:(\w+)\s*:\s*)?(\w+)(!inner)?\((.*)\)$/s);
    if (!m) throw new Error('mock-sb: select tidak didukung: ' + x);
    return { nama: m[2], kunci: m[1] || m[2], dalam: !!m[3], anak: urai(m[4]) };
  });
}
const KE_INDUK = { dosen: ['dosen_id', 'id'], karya: ['karya_id', 'id'], rapat: ['rapat_id', 'id'],
  kelas_kuliah: ['kelas_id', 'id'], evaluasi_mk: ['evaluasi_id', 'id'], surat_jenis: ['jenis', 'kode'] };   // 195, 68, 201 (uji alur semester 2026-11-28)
function lengkapi(t, r, rel){
  const o = { ...r };
  for (const x of rel) {
    if (KE_INDUK[x.nama] && t !== x.nama) {
      const [fk0, pk] = KE_INDUK[x.nama];
      const fk = t === 'pengajuan_mahasiswa' && x.nama === 'dosen' ? 'pembimbing_id' : fk0;   // patch 90
      const induk = (DB[x.nama] || []).find(y => y[pk] === r[fk]);
      o[x.kunci] = induk ? lengkapi(x.nama, induk, x.anak) : null;
    } else {
      o[x.kunci] = (DB[x.nama] || []).filter(y => y[FK_ANAK[x.nama] || 'karya_id'] === r.id).map(y => lengkapi(x.nama, y, x.anak));
    }
  }
  return o;
}
const ambilKolom = (r, c) => c.includes('.') ? null : r[c];

// 252 (pemilik 2026-12-03), tiruan supabase/instal-lengkap.sql: rapat prodi (jadwal) -> draf Rapat dan notulen.
function rapatDrafKosong(id){
  const r = (DB.rapat || []).find(x => x.id === id);
  return !!r && r.status === 'draf' && !String(r.pembahasan || '').trim() && !(DB.rapat_tindak || []).some(t => t.rapat_id === id)
    && !(DB.rapat_peserta || []).some(p => p.rapat_id === id && p.cara === 'daring');
}
function hapusRapat(id){
  DB.rapat = (DB.rapat || []).filter(r => r.id !== id);
  DB.rapat_peserta = (DB.rapat_peserta || []).filter(p => p.rapat_id !== id);
}
function kegiatanRapatSinkron({ p_id, p_ket_lama = null }){
  const me = (DB.dosen || []).find(d => String(d.email || '').toLowerCase() === String(email()).toLowerCase());
  if (me?.peran !== 'admin') return { data: null, error: { message: 'Hanya admin prodi yang mengatur kegiatan.' } };
  const k = (DB.kegiatan || []).find(x => x.id === +p_id);
  if (!k) return { data: null, error: { message: 'Kegiatan tidak ditemukan.' } };
  const r = k.rapat_id ? (DB.rapat || []).find(x => x.id === k.rapat_id) : null;
  if (k.jenis !== 'rapat_prodi') { if (r && rapatDrafKosong(r.id)) hapusRapat(r.id); k.rapat_id = null; simpan(); return { data: null, error: null }; }
  let id;
  if (!r) {
    id = baru();
    (DB.rapat ||= []).push({ id, judul: k.judul, jenis: 'rapat_prodi', tanggal: k.mulai, mulai: k.jam_mulai || null, selesai: k.jam_selesai || null,
      tempat: k.tempat || null, agenda: k.keterangan || null, pembahasan: null, status: 'draf', terbatas: false, dibuat_oleh: me.id, oleh: k.oleh,
      dibuat: new Date().toISOString(), diperbarui: new Date().toISOString() });
    k.rapat_id = id;
  } else if (r.status === 'draf') {
    id = r.id;
    Object.assign(r, { judul: k.judul, tanggal: k.mulai, mulai: k.jam_mulai || null, selesai: k.jam_selesai || null, tempat: k.tempat || null,
      agenda: !String(r.agenda || '').trim() || (r.agenda ?? null) === p_ket_lama ? k.keterangan || null : r.agenda, diperbarui: new Date().toISOString() });
  } else return { data: r.id, error: null };
  const tugas = (DB.kegiatan_dosen || []).filter(x => x.kegiatan_id === k.id).map(x => x.dosen_id);
  DB.rapat_peserta = (DB.rapat_peserta || []).filter(p => !(p.rapat_id === id && p.cara === 'dicatat' && p.dosen_id));
  for (const d of DB.dosen || [])
    if ((tugas.length ? tugas.includes(d.id) : d.dtps && d.aktif !== false) && !DB.rapat_peserta.some(p => p.rapat_id === id && p.dosen_id === d.id))
      DB.rapat_peserta.push({ id: baru(), rapat_id: id, dosen_id: d.id, nama: d.nama, peran: 'peserta', hadir: true, cara: 'dicatat', waktu: new Date().toISOString() });
  simpan();
  return { data: id, error: null };
}

function q(t){
  const saring = [], anak = [], urut = []; let op = 'baca', isi = null, satu = false, rel = [], batas = null, mulai = 0, opsi = {}, kepala = false, adaHitung = false;
  const f = {
    select(s, o){ if (op === 'baca') { rel = urai(s); kepala = !!o?.head; adaHitung = !!o?.count; } return f; },
    eq(c, v){ if (c.includes('.')) anak.push([c, v]); else saring.push(r => r[c] === v); return f; },
    neq(c, v){ saring.push(r => r[c] !== v); return f; },
    in(c, vs){ saring.push(r => vs.includes(r[c])); return f; },
    is(c, v){ saring.push(r => (r[c] ?? null) === v); return f; },
    not(c, o, v){ const xs = o === 'in' ? String(v).replace(/^\(|\)$/g, '').split(',') : null;
      saring.push(r => o === 'is' ? (r[c] ?? null) !== v : xs ? !xs.includes(String(r[c])) : r[c] !== v); return f; },
    gte(c, v){ saring.push(r => r[c] >= v); return f; }, lte(c, v){ saring.push(r => r[c] <= v); return f; },
    like(c, v){ const p = String(v); saring.push(r => p.endsWith('%') ? String(r[c] ?? '').startsWith(p.slice(0, -1)) : String(r[c] ?? '') === p); return f; },
    contains(c, v){ const xs = [].concat(v); saring.push(r => Array.isArray(r[c]) && xs.every(x => r[c].includes(x))); return f; },   // kolom larik (mk-saya: dosen_ids)
    ilike(c, v){ const p = String(v).toLowerCase().replace(/[%*]/g, ''); saring.push(r => String(r[c] ?? '').toLowerCase().includes(p)); return f; },
    or(){ return f; }, order(c, o){ urut.push([c, o?.ascending !== false]); return f; },
    limit(k){ batas = k; return f; }, range(a, b){ mulai = a; batas = b - a + 1; return f; },
    single(){ satu = true; return f; }, maybeSingle(){ satu = true; return f; },
    insert(x){ op = 'tambah'; isi = x; return f; }, update(x){ op = 'ubah'; isi = x; return f; },
    upsert(x, o){ op = 'upsert'; isi = x; opsi = o || {}; return f; }, delete(){ op = 'hapus'; return f; },
    then(ok, no){
      DB[t] ||= [];
      const cocok = r => saring.every(s => s(r));
      let data = null, count = null;
      if (op === 'baca') {
        let xs = DB[t].filter(cocok).map(r => lengkapi(t, r, rel));
        if (t === 'ttd_dokumen') xs = xs.filter(ttdBolehBaca);   // 268
        for (const [c, v] of anak) { const [a, k] = c.split('.'); xs = xs.filter(r => (r[a] || []).some(y => y[k] === v)); }
        for (const [c, naik] of [...urut].reverse()) xs = [...xs].sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (naik ? 1 : -1));
        count = xs.length;
        data = kepala ? null : xs.slice(mulai, batas == null ? undefined : mulai + batas);
      }
      const isian = x => {
        const r = { dibuat: new Date().toISOString(), dibuat_pada: new Date().toISOString(), ...x };
        if ((t === 'tautan_ami' || t === 'survei') && !r.token) r.token = (crypto.randomUUID()).replace(/-/g, '');
        if (r.id == null && !KUNCI[t] && t !== 'karya_penulis') r.id = TABEL_UUID.has(t) ? uuid() : baru();
        if (t === 'karya') { r.status ??= 'diajukan'; r.judul_norm ??= String(r.judul || '').toLowerCase(); }
        if (t.startsWith('ajuan_')) { r.status ??= 'menunggu'; r.hapus ??= false; }
        // 201/203: surat baru = draf (kecuali arsip), tanpa nomor; 195: pengajuan validasi soal (uji alur semester 2026-11-28).
        if (t === 'surat') { if (r.status !== 'arsip') { r.status = 'draf'; r.nomor = null; r.tanggal = null; }
          r.dosen_ids ??= []; r.dibuat_oleh = (DB.dosen || []).find(d => String(d.email || '').toLowerCase() === String(email()).toLowerCase())?.id || null; }
        if (t === 'soal_validasi') { r.status ??= 'diajukan'; r.cek ??= {}; r.riwayat ??= []; }
        // 245: isian berhalangan yang disimpan orang lain (admin) mencatat penyimpannya; diisi sendiri = kosong.
        if (['dosen_berhalangan', 'dosen_berhalangan_tgl', 'dosen_berhalangan_rentang'].includes(t)) {
          const me = (DB.dosen || []).find(d => String(d.email || '').toLowerCase() === String(email()).toLowerCase())?.id || null;
          r.diisi_oleh = me && me !== r.dosen_id ? me : null; r.diperbarui = new Date().toISOString(); }
        return r;
      };
      // 202/204 (mode coba 2026-11-29): penjaga lowongan, asisten, lab_pinjam (pemicuKL); galat = tidak ada yang ditulis.
      let galat = null;
      if (op === 'tambah') { data = (Array.isArray(isi) ? isi : [isi]).map(isian);
        galat = data.map(r => pemicuKL(t, r, null)).find(Boolean) || null; if (!galat) DB[t].push(...data); }
      if (op === 'ubah') { data = DB[t].filter(cocok); const bs = data.map(r => ({ ...r, ...isi }));
        galat = bs.map((b, i) => pemicuKL(t, b, data[i])).find(Boolean) || null; if (!galat) data.forEach((r, i) => Object.assign(r, bs[i])); }
      if (galat) return Promise.resolve({ data: null, error: { message: galat }, count: null }).then(ok, no);
      // Jejak mk_rps (111/112), tiruan: diperbarui dan oleh berubah saat isi berubah (pencegah tabrakan di rps.html).
      if (t === 'mk_rps' && ['ubah', 'tambah', 'upsert'].includes(op)) (data || []).forEach(r => Object.assign(r, { diperbarui: new Date().toISOString(), oleh: email() }));
      if (op === 'upsert') {
        const kunci = opsi.onConflict ? opsi.onConflict.split(',').map(s => s.trim()) : KUNCI[t] || ['id'];
        data = (Array.isArray(isi) ? isi : [isi]).map(x => {
          const lama = DB[t].find(r => kunci.every(k => r[k] === x[k]));
          if (lama) return Object.assign(lama, x);
          const r = isian(x); DB[t].push(r); return r;
        });
        // 114 (trigger rps_b_berubah), tiruan: bagian B berubah dari salinan disahkan -> RPS draf.
        if (t === 'mk_struktur') for (const s of data) for (const r of DB.mk_rps || [])
          if (r.kurikulum === s.kurikulum && r.kode_mk === s.kode_mk && r.status === 'disahkan'
              && JSON.stringify(r.sah?.struktur ?? null) !== JSON.stringify(s.data ?? null)) r.status = 'draf';
      }
      if (op === 'hapus') { data = DB[t].filter(cocok); DB[t] = DB[t].filter(r => !cocok(r));
        if (t === 'kegiatan') data.forEach(k => { if (k.rapat_id && rapatDrafKosong(k.rapat_id)) hapusRapat(k.rapat_id); });   // 252 trigger
      }
      if (op !== 'baca') simpan();
      return Promise.resolve({ data: satu ? (data?.[0] ?? null) : data, error: null, count: adaHitung ? count : null }).then(ok, no);
    },
  };
  return f;
}
// 173: penilaian seminar/sidang TA, tiruan ringkas (aturan sama dengan instal-lengkap.sql, kecuali trigger penjaga
// jadwal_ta). Hitungan dari penilaian-ta.js, dimuat dari folder HALAMAN karena berkas ini juga disalin ke site/latihan/.
const TA_NILAI = new Set(['ta_nilai_simpan', 'ta_nilai_hapus', 'ta_nilai_rekap', 'ta_ba_tetapkan', 'ta_ba_buka', 'ta_rubrik_simpan', 'ta_nilai_tugas', 'ta_siup_tandai']);
async function taNilaiRpc(nama, a){
  const P = await import(new URL('penilaian-ta.js', location.href).href);
  const gagal = message => ({ data: null, error: { message } }), ok = data => ({ data, error: null });
  const saya = (DB.dosen || []).find(d => d.email === email());
  const koor = !!saya && (saya.peran === 'admin' || (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'koordinator_ta' && !k.selesai));
  const R = (DB.ta_rubrik ||= []), N = (DB.ta_nilai ||= []), J = DB.jadwal_ta || [];
  const nama_ = nidn => (DB.dosen || []).find(d => d.nidn === nidn)?.nama || nidn;
  const rubrikJadwal = j => j.rubrik_id ? R.find(r => r.id === j.rubrik_id) : R.filter(r => r.tahap === j.tahap).sort((x, y) => y.versi - x.versi)[0];
  const panel = j => [...(j.pembimbing || []).map(n => ({ peran: 'pembimbing', nidn: n, nama: nama_(n) })),
                      ...(j.penguji || []).map(n => ({ peran: 'penguji', nidn: n, nama: nama_(n) }))];
  const peranDi = (j, nidn) => (j.pembimbing || []).includes(nidn) ? 'pembimbing' : (j.penguji || []).includes(nidn) ? 'penguji' : null;
  const diPanel = (j, n) => n.bagian === 'bimbingan' ? peranDi(j, n.penilai_nidn) === 'pembimbing'
    : !!peranDi(j, n.penilai_nidn) || (!n.penilai_nidn && !!String(j.penguji_luar || '').trim());
  const hitung = j => { const r = rubrikJadwal(j);
    const x = P.rekapNilai({ rubrik: r, panel: panel(j), penguji_luar: j.penguji_luar,
      nilai: N.filter(n => n.jadwal_id === j.id && diPanel(j, n)).map(n => ({ bagian: n.bagian || 'seminar', nidn: n.penilai_nidn, nama: n.penilai_nama, total: n.total })) });
    return { rubrik_id: r?.id, rata_penguji: x.rataPenguji, rata_pembimbing: x.rataPembimbing, rata_bimbingan: x.rataBimbingan,
      nilai_akhir: x.akhir, kurang: x.kurang, saran: x.saran }; };
  const punyaNilai = (j, nidn, bagian) => N.some(n => n.jadwal_id === j.id && n.penilai_nidn === nidn && (n.bagian || 'seminar') === bagian);
  const kini = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  if (nama === 'ta_nilai_tugas') {
    if (!saya) return ok([]);
    return ok(J.filter(j => ['terjadwal', 'selesai'].includes(j.status) && !j.ba_ditetapkan && j.tanggal <= kini).flatMap(j => [
      ...(saya.nidn && peranDi(j, saya.nidn) && (!punyaNilai(j, saya.nidn, 'seminar') || (peranDi(j, saya.nidn) === 'pembimbing'
        && P.bobotBagian(rubrikJadwal(j)).bimbingan > 0 && !punyaNilai(j, saya.nidn, 'bimbingan'))) ? [{ tugas: 'nilai' }] : []),
      ...(koor && N.some(n => n.jadwal_id === j.id) ? [{ tugas: 'tetapkan' }] : [])]
      .map(t => ({ jadwal_id: j.id, tahap: j.tahap, nama_mahasiswa: j.nama_mahasiswa, tanggal: j.tanggal, ...t })))
      // 177: nilai belum diunggah ke SIUP (koordinator TA/admin).
      // 179: nilai belum diunggah ke SIUP -> pembimbing jadwal itu.
      .concat(saya?.nidn ? J.filter(j => j.ba_ditetapkan && !j.siup_diunggah && (j.pembimbing || []).includes(saya.nidn))
        .map(j => ({ jadwal_id: j.id, tahap: j.tahap, nama_mahasiswa: j.nama_mahasiswa, tanggal: j.tanggal, tugas: 'siup' })) : [])
      // 178: mahasiswa lulus yang arsipnya belum disimpan.
      .concat(koor ? pmArsipSiap().filter(r => !r.arsip_url).map(r => ({ jadwal_id: null, tahap: 'sidang_akhir', nama_mahasiswa: r.nama,
        tanggal: r.lulus, tugas: 'arsip' })) : []));
  }
  if (nama === 'ta_rubrik_simpan') {
    if (!koor) return gagal('Form penilaian TA diubah koordinator TA atau admin.');
    const g = P.cekRubrik({ komponen: a.p_komponen || [], komponen_bimbingan: a.p_komponen_bimbingan || [], bobot_penguji: a.p_bobot_penguji,
      bobot_bimbingan: a.p_bobot_bimbingan ?? 0, batas_lulus: a.p_batas_lulus, tingkat: a.p_tingkat });
    if (g.length) return gagal(g[0]);
    const versi = Math.max(0, ...R.filter(r => r.tahap === a.p_tahap).map(r => r.versi)) + 1;
    R.push({ id: baru(), tahap: a.p_tahap, versi, komponen: a.p_komponen, komponen_bimbingan: a.p_komponen_bimbingan || [],
      bobot_penguji: a.p_bobot_penguji, bobot_bimbingan: a.p_bobot_bimbingan ?? 0, batas_lulus: a.p_batas_lulus,
      tingkat: a.p_tingkat, catatan: a.p_catatan || null, oleh: saya.nama, dibuat: new Date().toISOString() });
    simpan(); return ok(versi);
  }
  // 177: tanda sudah diunggah ke SIUP (koordinator TA/admin; hanya berita acara yang sudah ditetapkan).
  if (nama === 'ta_siup_tandai') {
    const xs = J.filter(j => (a.p_ids || []).includes(j.id));
    if (!xs.length) return gagal('Pilih seminar/sidang dulu.');
    // 179: pembimbing jadwal itu juga boleh.
    const bukan = xs.filter(j => !koor && !(saya?.nidn && (j.pembimbing || []).includes(saya.nidn)));
    if (bukan.length) return gagal(`Tanda unggah SIUP diisi pembimbingnya, koordinator TA, atau admin (${bukan.map(j => j.nama_mahasiswa).join(', ')}).`);
    const belum = xs.filter(j => !j.ba_ditetapkan);
    if (belum.length) return gagal(`Berita acara belum ditetapkan: ${belum.map(j => j.nama_mahasiswa).join(', ')}.`);
    for (const j of xs) Object.assign(j, { siup_diunggah: a.p_sudah ? new Date().toISOString() : null, siup_oleh: a.p_sudah ? saya.nama : null });
    simpan(); return ok(xs.length);
  }
  const j = J.find(x => x.id === (a.p_jadwal ?? N.find(n => n.id === a.p_id)?.jadwal_id));
  if (!j) return gagal('Jadwal seminar/sidang tidak ditemukan.');
  if (nama === 'ta_nilai_rekap') {
    const sp = saya?.nidn ? peranDi(j, saya.nidn) : null;
    if (!koor && !sp) return gagal('Rekap nilai dibuka pembimbing/penguji seminar ini, koordinator TA, atau admin.');
    return ok({ jadwal: j, rubrik: rubrikJadwal(j) || null, panel: panel(j), hitung: hitung(j), saya: { peran: sp, koordinator: koor },
      nilai: N.filter(n => n.jadwal_id === j.id).map(n => ({ id: n.id, bagian: n.bagian || 'seminar', peran: n.peran, nidn: n.penilai_nidn, nama: n.penilai_nama, nilai: n.nilai,
        total: n.total, catatan: n.catatan, diisi_oleh: n.diisi_oleh, diwakilkan: n.diwakilkan, diperbarui: n.diperbarui, rubrik_id: n.rubrik_id,
        di_panel: diPanel(j, n) })) });
  }
  if (nama === 'ta_nilai_simpan') {
    if (j.ba_ditetapkan) return gagal('Berita acara sudah ditetapkan; nilai tidak bisa diubah. Minta koordinator TA membukanya kembali.');
    if (!['terjadwal', 'selesai'].includes(j.status)) return gagal(`Seminar/sidang ini berstatus ${j.status}; nilai tidak bisa diisi.`);
    if (!saya) return gagal('Masuk sebagai dosen terdaftar dulu.');
    let nidn = saya.nidn, nm = saya.nama, wakil = false, peran = null;
    if (a.p_nidn || String(a.p_nama_luar || '').trim()) {
      if (!koor) return gagal('Nilai atas nama penilai lain diisikan koordinator TA atau admin.');
      wakil = true;
      if (a.p_nidn) { nidn = a.p_nidn; nm = nama_(nidn); wakil = nidn !== saya.nidn; }
      else { nidn = null; nm = String(a.p_nama_luar).trim(); peran = 'penguji'; }
    }
    peran ||= peranDi(j, nidn);
    if (!peran) return gagal(`${wakil ? nm : 'Anda'} bukan pembimbing atau penguji seminar ini.`);
    const r = rubrikJadwal(j), bagian = a.p_bagian || 'seminar';
    if (!r) return gagal('Form penilaian tahap ini belum ada.');
    if (bagian === 'bimbingan' && peran !== 'pembimbing') return gagal('Nilai proses bimbingan diisi pembimbing.');
    if (bagian === 'bimbingan' && !(P.bobotBagian(r).bimbingan > 0)) return gagal('Form penilaian tahap ini tidak memakai nilai proses bimbingan.');
    const komp = bagian === 'bimbingan' ? r.komponen_bimbingan : r.komponen;
    const g = P.cekNilai(komp, a.p_nilai);
    if (g) return gagal(g);
    const total = P.totalNilai(komp, a.p_nilai);
    j.rubrik_id ||= r.id;
    const kunci = n => n.penilai_nidn || 'luar:' + String(n.penilai_nama).toLowerCase().trim();
    let n = N.find(x => x.jadwal_id === j.id && (x.bagian || 'seminar') === bagian && kunci(x) === (nidn || 'luar:' + nm.toLowerCase()));
    if (!n) N.push(n = { id: baru(), jadwal_id: j.id, bagian, penilai_nidn: nidn });
    Object.assign(n, { rubrik_id: r.id, peran, penilai_nama: nm, nilai: a.p_nilai, total, catatan: String(a.p_catatan || '').trim() || null,
      diisi_oleh: saya.nama, diwakilkan: wakil, diperbarui: new Date().toISOString() });
    simpan(); return ok(total);
  }
  if (nama === 'ta_nilai_hapus') {
    const n = N.find(x => x.id === a.p_id);
    if (j.ba_ditetapkan) return gagal('Berita acara sudah ditetapkan; nilai tidak bisa dihapus.');
    if (!(koor || (n.penilai_nidn && n.penilai_nidn === saya?.nidn))) return gagal('Nilai dihapus penilainya sendiri, koordinator TA, atau admin.');
    N.splice(N.indexOf(n), 1);
    if (!N.some(x => x.jadwal_id === j.id)) j.rubrik_id = null;
    simpan(); return ok('dihapus');
  }
  if (!koor) return gagal('Berita acara ditetapkan koordinator TA atau admin.');
  if (nama === 'ta_ba_buka') {
    if (String(a.p_alasan || '').trim().length < 5) return gagal('Tulis alasan membuka kembali (5–500 huruf).');
    if (!j.ba_ditetapkan) return gagal('Berita acara seminar ini belum ditetapkan.');
    Object.assign(j, { ba_ditetapkan: null, ba_oleh: null, nilai_akhir: null, hasil: null, revisi_selesai: null, siup_diunggah: null, siup_oleh: null,
      ba_dibuka: `${new Date().toISOString().slice(0, 16).replace('T', ' ')}, ${saya.nama}: ${String(a.p_alasan).trim()}` });
    simpan(); return ok('dibuka');
  }
  // ta_ba_tetapkan
  if (j.ba_ditetapkan) return gagal('Berita acara seminar ini sudah ditetapkan.');
  if (!N.some(n => n.jadwal_id === j.id)) return gagal('Belum ada nilai untuk seminar ini.');
  const h = hitung(j), r = rubrikJadwal(j);
  if (h.kurang.length) return gagal(`Nilai belum lengkap: ${h.kurang.map(k => k.nama + (k.bagian === 'bimbingan' ? ' (proses bimbingan)' : '')).join(', ')} belum menilai.`);
  let hasil = a.p_hasil;
  if (h.nilai_akhir < r.batas_lulus) {
    if ((hasil || 'mengulang') !== 'mengulang') return gagal(`Nilai akhir ${P.angka(h.nilai_akhir)} di bawah batas lulus ${P.angka(r.batas_lulus)}: hasilnya mengulang.`);
    hasil = 'mengulang';
  } else if (!['lulus', 'lulus_revisi'].includes(hasil)) return gagal(`Nilai akhir ${P.angka(h.nilai_akhir)} mencapai batas lulus ${P.angka(r.batas_lulus)}: pilih lulus atau lulus dengan revisi.`);
  if (hasil === 'lulus_revisi' && !a.p_batas_revisi) return gagal('Isi tenggat revisi.');
  Object.assign(j, { status: 'selesai', hasil, nilai_akhir: h.nilai_akhir, rubrik_id: r.id, ba_ditetapkan: new Date().toISOString(), ba_oleh: saya.nama,
    batas_revisi: hasil === 'lulus_revisi' ? a.p_batas_revisi : null, catatan_revisi: hasil === 'lulus_revisi' ? (String(a.p_catatan_revisi || '').trim() || null) : null });
  simpan(); return ok(hasil);
}
// ---- Karier dan asisten (202), pinjam alat lab (204), portofolio lewat tautan AMI (103); mode coba 2026-11-29. ----
// Aturan dan pesan sama dengan supabase/instal-lengkap.sql, instal-lengkap.sql, instal-lengkap.sql;
// batas laju (30/60 kiriman per jam) tidak ditiru. Penjaga (trigger) tabelnya untuk tulis langsung lewat from(): pemicuKL di q().
const KARIER_LAB = new Set(['lowongan_publik', 'usul_lowongan', 'asisten_rekrutmen_publik', 'lamar_asisten', 'lacak_lamaran', 'asisten_ipk_sistem',
  'lab_alat_pinjam_publik', 'ajukan_pinjam_alat', 'lacak_pinjam', 'ami_portofolio', 'ami_portofolio_url',
  'lab_layanan_publik', 'ajukan_permintaan_uji', 'lacak_permintaan_uji']);   // 244: permintaan pengujian dari publik
const hariWIB = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const tglWIB = ts => ts ? new Date(new Date(ts).getTime() + 7 * 3600e3).toISOString().slice(0, 10) : null;
const RE_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/, rapi = s => String(s ?? '').trim(), atauNull = s => rapi(s) || null;
// masukan_kode (193): 10 huruf dari abjad tanpa I, L, O, 0, 1.
function kodeLacak(){
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let k; do { k = [...crypto.getRandomValues(new Uint8Array(10))].map(x => A[x % A.length]).join(''); }
  while ([...(DB.asisten_lamaran || []), ...(DB.lab_pinjam || [])].some(r => r.kode === k));
  return k;
}
function sayaKL(){ const e = String(email()).toLowerCase(); return (DB.dosen || []).find(x => [x.email, x.email_alternatif].some(v => String(v || '').toLowerCase() === e)); }
const koorKL = (d, j, lab) => { const h = hariWIB(); return !!d && (DB.koordinator || []).some(k => k.dosen_id === d.id && k.jabatan === j
  && (lab == null || k.laboratorium_id === lab) && (!k.mulai || k.mulai <= h) && (!k.selesai || k.selesai >= h)); };
const adminKL = d => d?.peran === 'admin' && d?.aktif !== false;
// asisten_kelola (202): admin, Kaprodi, kepala lab rekrutmen praktikum itu, atau PJ dosen rekrutmen.
const asistenKelola = (d, r) => !!r && (adminKL(d) || koorKL(d, 'kaprodi') || (r.laboratorium_id != null && koorKL(d, 'kepala_lab', r.laboratorium_id))
  || (!!d && r.pj_dosen_id === d.id));
// lab_alat_terpakai (204): unit terpakai pada [dari, sampai] oleh pinjaman disetujui/dipinjam selain kecuali.
const alatTerpakai = (alat, dari, sampai, kecuali = null) => (DB.lab_pinjam || []).filter(p => p.alat_id === alat && ['disetujui', 'dipinjam'].includes(p.status)
  && p.id !== kecuali && p.tanggal_pinjam <= sampai && (p.kembali_pada || p.rencana_kembali || p.tanggal_pinjam) >= dari).reduce((s, p) => s + (+p.jumlah || 0), 0);
// ami_portofolio_cakup (103): semua; tahun = TS itu (mode kal: juga tahun awal TA); ts3 = TS akhir-2..akhir (akhir kosong = TS berjalan).
function amiCakup(token, ta){
  const t = (DB.tautan_ami || []).find(x => x.token === token && !x.dicabut && new Date(x.sampai) > new Date());
  if (!t) return false;
  const [awal, akhir] = String(ta).split('/').map(Number), p = String(t.periode);
  if (p === 'semua') return true;
  if (/^\d{4}$/.test(p)) return akhir === +p || (t.mode === 'kal' && awal === +p);
  if (p === 'ts3') { const n = new Date(), ak = t.akhir ?? n.getFullYear() + (n.getMonth() + 1 >= 9 ? 1 : 0); return akhir >= ak - 2 && akhir <= ak; }
  return false;
}
function karierLabRpc(nama, a){
  const gagal = message => ({ data: null, error: { message } }), ok = data => ({ data, error: null }), tulis = data => { simpan(); return ok(data); };
  const h = hariWIB(), kini = new Date().toISOString(), olehKL = email() === 'tamu' ? null : email();
  const L = (DB.lowongan ||= []), R = (DB.asisten_rekrutmen ||= []), LM = (DB.asisten_lamaran ||= []), P = (DB.lab_pinjam ||= []);
  const lab = id => (DB.laboratorium || []).find(l => l.id === id);
  if (nama === 'lowongan_publik') {
    const xs = L.filter(l => l.status === 'tayang' && (!l.batas || l.batas >= h))
      .sort((x, y) => (x.batas ? 0 : 1) - (y.batas ? 0 : 1) || String(x.batas || '').localeCompare(String(y.batas || '')) || String(y.tayang_pada || '').localeCompare(String(x.tayang_pada || '')));
    return ok(xs.map(l => ({ id: l.id, judul: l.judul, organisasi: l.organisasi, jenis: l.jenis, bidang: l.bidang ?? null, lokasi: l.lokasi ?? null,
      deskripsi: l.deskripsi ?? null, syarat: l.syarat ?? null, cara_melamar: l.cara_melamar ?? null, tautan: l.tautan ?? null,
      kontak_email: l.kontak_email ?? null, batas: l.batas ?? null, sumber: l.sumber, tayang: tglWIB(l.tayang_pada) })));
  }
  if (nama === 'usul_lowongan') {
    if (rapi(a.p_jebakan)) return ok(true);
    const judul = rapi(a.p_judul), org = rapi(a.p_organisasi), em = rapi(a.p_pengusul_email).toLowerCase() || null, nm = atauNull(a.p_pengusul_nama);
    const tautan = atauNull(a.p_tautan), kontak = atauNull(a.p_kontak_email), sumber = a.p_sumber ?? 'alumni', jenis = a.p_jenis || 'kerja';
    if (judul.length < 3 || org.length < 2) return gagal('Tulis judul lowongan dan nama organisasi.');
    if (!nm || !em || !RE_EMAIL.test(em)) return gagal('Tulis nama dan email Anda (tidak ditampilkan; untuk konfirmasi admin prodi).');
    if (!['mitra', 'alumni', 'pemangku', 'lainnya'].includes(sumber)) return gagal('Sumber tidak dikenal.');
    if (!tautan && !kontak) return gagal('Tulis tautan lamaran atau email kontak perusahaan.');
    if (tautan && !/^https:\/\/\S+$/i.test(tautan)) return gagal('Tautan lamaran harus diawali https://');
    if (kontak && !RE_EMAIL.test(kontak)) return gagal('Email kontak tidak sah.');
    if (a.p_batas && a.p_batas < h) return gagal('Batas lamaran sudah lewat.');
    if (!['kerja', 'magang', 'lainnya'].includes(jenis)) return gagal('new row for relation "lowongan" violates check constraint "lowongan_jenis_check"');
    if (L.some(l => l.status === 'usulan' && String(l.judul).toLowerCase() === judul.toLowerCase() && String(l.organisasi).toLowerCase() === org.toLowerCase()
      && l.diusulkan && Date.now() - new Date(l.diusulkan) < 864e5)) return gagal('Usulan yang sama sudah diterima.');
    L.push({ id: baru(), judul: judul.slice(0, 200), organisasi: org.slice(0, 200), jenis, bidang: null, lokasi: atauNull(a.p_lokasi)?.slice(0, 200) ?? null,
      deskripsi: atauNull(a.p_deskripsi)?.slice(0, 4000) ?? null, syarat: null, cara_melamar: null, tautan, kontak_email: kontak?.toLowerCase() ?? null,
      batas: a.p_batas || null, sumber, kerjasama_id: null, pemangku_id: null, status: 'usulan', pengusul_nama: nm.slice(0, 120), pengusul_email: em.slice(0, 200),
      catatan: null, diusulkan: kini, tayang_pada: null, oleh: olehKL, diperbarui: kini });
    return tulis(true);
  }
  if (nama === 'asisten_rekrutmen_publik') {
    return ok(R.filter(r => r.status === 'buka' && r.buka <= h && h <= r.tutup).sort((x, y) => String(x.tutup).localeCompare(String(y.tutup))).map(r => ({
      id: r.id, judul: r.judul, jenis: r.jenis, laboratorium: lab(r.laboratorium_id)?.nama ?? null, kode_mk: r.kode_mk ?? null,
      nama_mk: (DB.ref_mata_kuliah || []).find(m => m.kurikulum === r.kurikulum && m.kode === r.kode_mk)?.nama ?? null,
      tahun_akademik: r.tahun_akademik, semester: r.semester, kuota: r.kuota, ipk_min: r.ipk_min ?? null, syarat: r.syarat ?? null, buka: r.buka, tutup: r.tutup })));
  }
  if (nama === 'lamar_asisten') {
    if (rapi(a.p_jebakan)) return ok(kodeLacak());
    const r = R.find(x => x.id === a.p_rekrutmen), nim = rapi(a.p_nim), em = rapi(a.p_email).toLowerCase(), mot = rapi(a.p_motivasi);
    const ipk = a.p_ipk == null || a.p_ipk === '' ? null : +a.p_ipk;
    if (!r || r.status !== 'buka' || !(r.buka <= h && h <= r.tutup)) return gagal('Rekrutmen ini tidak sedang dibuka.');
    if (!/^[0-9]{6,15}$/.test(nim)) return gagal('NIM tidak sah.');
    if (rapi(a.p_nama).length < 2) return gagal('Tulis nama lengkap.');
    if (!RE_EMAIL.test(em)) return gagal('Alamat email tidak sah.');
    if (ipk != null && (ipk < 0 || ipk > 4)) return gagal('IPK 0,00–4,00.');
    if (r.ipk_min != null && (ipk == null || ipk < +r.ipk_min)) return gagal(`IPK minimal untuk rekrutmen ini ${(+r.ipk_min).toFixed(2)}.`);
    if (mot.length < 20) return gagal('Tulis motivasi minimal 20 huruf.');
    if (LM.some(l => l.rekrutmen_id === r.id && l.nim === nim)) return gagal('NIM ini sudah melamar rekrutmen ini.');
    const kode = kodeLacak();
    LM.push({ id: baru(), rekrutmen_id: r.id, nim, nama: rapi(a.p_nama).slice(0, 120), email: em, ipk, nilai_mk: atauNull(a.p_nilai_mk)?.slice(0, 20) ?? null,
      motivasi: mot.slice(0, 2000), pengalaman: atauNull(a.p_pengalaman)?.slice(0, 2000) ?? null, kode, status: 'masuk', catatan: null,
      dikirim: kini, diputuskan: null, oleh: olehKL });
    return tulis(kode);
  }
  if (nama === 'lacak_lamaran') {
    const l = LM.find(x => x.kode === rapi(a.p_kode).toUpperCase()), r = l && R.find(x => x.id === l.rekrutmen_id);
    return ok(r ? { judul: r.judul, status: l.status, dikirim: tglWIB(l.dikirim), diputuskan: tglWIB(l.diputuskan) } : null);
  }
  if (nama === 'asisten_ipk_sistem') {
    const r = R.find(x => x.id === a.p_rekrutmen);
    if (!asistenKelola(sayaKL(), r)) return ok([]);
    return ok(LM.filter(l => l.rekrutmen_id === r.id).map(l => {
      const s = (DB.mahasiswa_semester || []).filter(x => x.nim === l.nim && x.ipk != null)
        .sort((x, y) => y.ts - x.ts || (y.semester === 'Genap' ? 2 : 1) - (x.semester === 'Genap' ? 2 : 1))[0];
      return { nim: l.nim, ipk: s?.ipk ?? null, ts: s?.ts ?? null, semester: s?.semester ?? null, terdaftar: (DB.mahasiswa || []).some(m => m.nim === l.nim) };
    }));
  }
  if (nama === 'lab_alat_pinjam_publik') {
    return ok((DB.lab_alat || []).filter(x => x.boleh_dipinjam && x.kondisi === 'baik' && x.jumlah > 0 && lab(x.laboratorium_id))
      .sort((x, y) => lab(x.laboratorium_id).nama.localeCompare(lab(y.laboratorium_id).nama) || x.nama.localeCompare(y.nama))
      .map(x => ({ id: x.id, nama: x.nama, merek_tipe: x.merek_tipe ?? null, jumlah: x.jumlah, laboratorium_id: x.laboratorium_id,
        laboratorium: lab(x.laboratorium_id).nama, terpakai_hari_ini: alatTerpakai(x.id, h, h) })));
  }
  if (nama === 'ajukan_pinjam_alat') {
    if (rapi(a.p_jebakan)) return ok(kodeLacak());
    const x = (DB.lab_alat || []).find(y => y.id === a.p_alat), nim = rapi(a.p_nim), em = rapi(a.p_email).toLowerCase(), kep = rapi(a.p_keperluan);
    const jml = +a.p_jumlah || 0, dari = a.p_tanggal_pinjam || null, sampai = a.p_rencana_kembali || null;
    if (!x || !x.boleh_dipinjam || x.kondisi !== 'baik') return gagal('Alat ini tidak sedang ditawarkan untuk dipinjam.');
    if (!/^[0-9]{6,15}$/.test(nim)) return gagal('NIM tidak sah.');
    if (rapi(a.p_nama).length < 2) return gagal('Tulis nama lengkap.');
    if (!RE_EMAIL.test(em) || em.length > 200) return gagal('Alamat email tidak sah.');
    if (jml < 1) return gagal('Jumlah minimal 1.');
    if (kep.length < 10) return gagal('Tulis keperluan (minimal 10 huruf), mis. praktikum/tugas/TA dan mata kuliahnya.');
    if (!dari || dari < h) return gagal('Tanggal pinjam tidak boleh sebelum hari ini.');
    if (!sampai || sampai < dari) return gagal('Isi rencana kembali (tidak sebelum tanggal pinjam).');
    if (!(DB.lab_induksi_k3 || []).some(s => s.laboratorium_id === x.laboratorium_id && (s.peserta_nim || []).includes(nim)))
      return gagal(`NIM ini belum tercatat mengikuti induksi K3 ${lab(x.laboratorium_id)?.nama ?? ''}. Ikuti induksi K3 lab itu dulu (hubungi kepala laboratorium).`);
    const pakai = alatTerpakai(x.id, dari, sampai);
    if (pakai + jml > x.jumlah) return gagal(`Hanya ${Math.max(x.jumlah - pakai, 0)} unit tersedia pada tanggal itu (dari ${x.jumlah} unit).`);
    if (P.some(p => p.alat_id === x.id && p.nim === nim && p.status === 'diajukan')) return gagal('NIM ini masih punya pengajuan yang menunggu untuk alat ini.');
    const kode = kodeLacak();
    P.push({ id: baru(), alat_id: x.id, peminjam: rapi(a.p_nama).slice(0, 120), nim, email: em, keperluan: kep.slice(0, 300), jumlah: jml, tanggal_pinjam: dari,
      rencana_kembali: sampai, kembali_pada: null, kondisi_kembali: null, status: 'diajukan', kode, catatan: null, diajukan_pada: kini, diputuskan_pada: null,
      oleh: olehKL, diperbarui: kini });
    return tulis(kode);
  }
  if (nama === 'lacak_pinjam') {
    const p = P.find(x => x.kode === rapi(a.p_kode).toUpperCase()), x = p && (DB.lab_alat || []).find(y => y.id === p.alat_id), l = x && lab(x.laboratorium_id);
    return ok(l ? { alat: x.nama, laboratorium: l.nama, jumlah: p.jumlah, status: p.status, tanggal_pinjam: p.tanggal_pinjam, rencana_kembali: p.rencana_kembali ?? null,
      catatan: p.status === 'ditolak' ? p.catatan ?? null : null } : null);
  }
  // Permintaan pengujian (244): aturan dan pesan sama dengan supabase/instal-lengkap.sql; batas 60/jam tidak ditiru.
  const layananTampil = id => (DB.lab_layanan || []).filter(s => s.laboratorium_id === id && s.tampil !== false)
    .sort((x, y) => (x.urutan ?? 100) - (y.urutan ?? 100) || x.nama.localeCompare(y.nama));
  if (nama === 'lab_layanan_publik') {
    return ok((DB.laboratorium || []).filter(l => l.tampil !== false && layananTampil(l.id).length)
      .sort((x, y) => (x.urutan ?? 100) - (y.urutan ?? 100) || x.nama.localeCompare(y.nama))
      .map(l => ({ id: l.id, nama: l.nama, layanan: layananTampil(l.id).map(s => ({ id: s.id, nama: s.nama, satuan: s.satuan ?? null, tarif: s.tarif ?? null })) })));
  }
  if (nama === 'ajukan_permintaan_uji') {
    if (rapi(a.p_jebakan)) return ok(kodeLacak());
    const l = lab(a.p_lab), em = rapi(a.p_email).toLowerCase(), tel = atauNull(a.p_telepon), rinci = rapi(a.p_rincian);
    if (!l || l.tampil === false || !layananTampil(l.id).length) return gagal('Laboratorium ini tidak sedang menerima permintaan pengujian.');
    const s = a.p_layanan == null ? null : layananTampil(l.id).find(x => x.id === a.p_layanan);
    if (a.p_layanan != null && !s) return gagal('Layanan tidak ditemukan di laboratorium ini.');
    if (rapi(a.p_nama).length < 2) return gagal('Tulis nama lengkap.');
    if (!RE_EMAIL.test(em) || em.length > 200) return gagal('Alamat email tidak sah.');
    if (tel && !/^[0-9+() .-]{6,30}$/.test(tel)) return gagal('Nomor telepon tidak sah.');
    if (a.p_jumlah != null && (a.p_jumlah < 1 || a.p_jumlah > 100000)) return gagal('Jumlah contoh tidak sah.');
    if (rinci.length < 10) return gagal('Jelaskan kebutuhan pengujian (minimal 10 huruf).');
    if (rinci.length > 2000) return gagal('Rincian paling banyak 2000 huruf.');
    if (a.p_tanggal && a.p_tanggal < h) return gagal('Rencana tanggal tidak boleh sebelum hari ini.');
    const PM = DB.lab_permintaan = DB.lab_permintaan || [];
    if (PM.filter(p => p.email.toLowerCase() === em && p.status === 'baru').length >= 3)
      return gagal('Email ini sudah punya 3 permintaan yang belum ditanggapi. Tunggu tanggapan laboratorium dulu.');
    const kode = kodeLacak();
    PM.push({ id: baru(), laboratorium_id: l.id, layanan_id: s?.id ?? null, layanan_nama: s?.nama ?? 'Pengujian lain (lihat rincian)',
      nama: rapi(a.p_nama).slice(0, 120), instansi: atauNull(a.p_instansi), email: em, telepon: tel, jumlah_contoh: a.p_jumlah ?? null,
      rincian: rinci, rencana_tanggal: a.p_tanggal || null, status: 'baru', catatan: null, kode, diajukan_pada: kini, diubah_pada: null,
      selesai_pada: null, dikabari_pada: null, oleh: 'formulir publik' });
    return tulis(kode);
  }
  if (nama === 'lacak_permintaan_uji') {
    const p = (DB.lab_permintaan || []).find(x => x.kode === rapi(a.p_kode).toUpperCase()), l = p && lab(p.laboratorium_id);
    return ok(l ? { laboratorium: l.nama, layanan: p.layanan_nama, status: p.status, catatan: p.catatan ?? null,
      diajukan_pada: p.diajukan_pada, diubah_pada: p.diubah_pada ?? null } : null);
  }
  if (nama === 'ami_portofolio_url') {
    const b = (DB.portofolio_berkas || []).find(x => x.id === a.p_id);
    return b && amiCakup(a.p_token, b.tahun_akademik) ? ok(b.url) : gagal('Berkas tidak termasuk tautan AMI ini, atau tautannya tidak berlaku.');
  }
  // ami_portofolio
  if (!(DB.tautan_ami || []).some(t => t.token === a.p_token && !t.dicabut && new Date(t.sampai) > new Date())) return gagal('Tautan AMI tidak berlaku.');
  const cakup = ta => amiCakup(a.p_token, ta);
  return ok({
    berkas: (DB.portofolio_berkas || []).filter(b => cakup(b.tahun_akademik)).sort((x, y) => x.id - y.id).map(b => ({ id: b.id, tahun_akademik: b.tahun_akademik,
      semester: b.semester, kurikulum: b.kurikulum, kode_mk: b.kode_mk, kelas: b.kelas ?? null, komponen: b.komponen, asesmen: b.asesmen ?? null,
      nama_berkas: b.nama_berkas ?? null, diunggah: b.diunggah })),
    kelas: (DB.cpl_kelas || []).filter(k => cakup(k.tahun_akademik)).map(k => ({ id: k.id, tahun_akademik: k.tahun_akademik, semester: k.semester,
      kode_mk: k.kode_mk, nama_mk: k.nama_mk ?? null, kelas: k.kelas, nilai: (DB.cpl_berkas || []).some(c => c.kelas_id === k.id) })),
    mk: (DB.ref_mata_kuliah || []).filter(m => m.aktif !== false).map(m => ({ kurikulum: m.kurikulum, kode: m.kode, nama: m.nama, rps_url: m.rps_url ?? null,
      rps_9_komponen: m.rps_9_komponen ?? null, struktur: (DB.mk_struktur || []).find(s => s.kurikulum === m.kurikulum && s.kode_mk === m.kode)?.data ?? null })),
    evaluasi: (DB.evaluasi_mk || []).filter(e => cakup(e.tahun_akademik)).map(e => ({ tahun_akademik: e.tahun_akademik, semester: e.semester, kode_mk: e.kode_mk,
      refleksi: e.rps_sesuai != null, tindak: (DB.evaluasi_tindak || []).filter(t => t.evaluasi_id === e.id).length })) });
}
// Penjaga tulis langsung (trigger 202 lowongan_rapikan/asisten_rapikan, 204 lab_pinjam_status), tiruan: b = baris baru (diubah di tempat),
// lama = baris sebelum diubah (null saat tambah). Mengembalikan pesan galat atau null.
function pemicuKL(t, b, lama){
  const kini = new Date().toISOString(), oleh = email() === 'tamu' ? null : email();
  if (t === 'lowongan') {
    if (!lama) { b.status ??= 'tayang'; b.jenis ??= 'kerja'; b.sumber ??= 'lainnya'; }
    b.oleh = oleh ?? b.oleh ?? null; b.diperbarui = kini;
    b.kontak_email = rapi(b.kontak_email).toLowerCase() || null; b.tautan = atauNull(b.tautan);
    if (b.status === 'tayang' && (!lama || lama.status !== 'tayang')) b.tayang_pada = kini;
    if (lama) Object.assign(b, { diusulkan: lama.diusulkan ?? null, pengusul_nama: lama.pengusul_nama ?? null, pengusul_email: lama.pengusul_email ?? null });
    return null;
  }
  if (t === 'asisten_rekrutmen') {
    if (!lama) { b.status ??= 'draf'; b.jenis ??= 'praktikum'; b.kuota ??= 1; }
    b.oleh = oleh ?? b.oleh ?? null; b.diperbarui = kini;
    if (b.jenis === 'praktikum') { b.kurikulum = null; b.kode_mk = null; }
    const d = sayaKL();
    if (lama && !(adminKL(d) || koorKL(d, 'kaprodi'))) b.sk_surat_id = lama.sk_surat_id ?? null;
    return null;
  }
  if (t === 'asisten_lamaran') {
    b.oleh = oleh ?? b.oleh ?? null;
    if (lama) {
      for (const k of ['rekrutmen_id', 'nim', 'nama', 'email', 'ipk', 'nilai_mk', 'motivasi', 'pengalaman', 'kode', 'dikirim']) b[k] = lama[k] ?? null;
      if (b.status !== lama.status) b.diputuskan = b.status === 'masuk' ? null : kini;
    }
    return null;
  }
  if (t === 'lab_pinjam') {
    if (lama) { b.kode = lama.kode ?? null; b.diajukan_pada = lama.diajukan_pada ?? null; if (lama.status === 'diajukan' && b.status !== 'diajukan') b.diputuskan_pada = kini; }
    else b.status ??= 'dipinjam';
    if (!lama && b.status === 'dipinjam' && b.kembali_pada) b.status = 'kembali';
    if (b.status === 'kembali' && !b.kembali_pada) b.kembali_pada = hariWIB();
    if (b.status === 'ditolak' && rapi(b.catatan).length < 5) return 'new row for relation "lab_pinjam" violates check constraint "lab_pinjam_tolak_check"';
    if (['disetujui', 'dipinjam'].includes(b.status) && (!lama || !['disetujui', 'dipinjam'].includes(lama.status))
      && (!b.rencana_kembali || b.rencana_kembali >= b.tanggal_pinjam) && (!b.kembali_pada || b.kembali_pada >= b.tanggal_pinjam)) {
      const stok = +((DB.lab_alat || []).find(x => x.id === b.alat_id)?.jumlah ?? 0), pakai = alatTerpakai(b.alat_id, b.tanggal_pinjam, b.rencana_kembali || b.tanggal_pinjam, b.id);
      if (pakai + (+b.jumlah || 0) > stok) return `Jumlah tidak tersedia: ${stok} unit, terpakai ${pakai} pada tanggal itu, diminta ${b.jumlah}.`;
    }
    b.oleh = oleh ?? b.oleh ?? null; b.diperbarui = kini;
  }
  return null;
}
const sesi = () => email() === 'tamu' ? null : { access_token: 'contoh', user: { email: email() } };
// Ukur kecepatan (2026-12-03): localStorage.mockJeda = milidetik jeda tiap permintaan (meniru jaringan); tiap permintaan
// dicatat di window.__MINTA ({t, apa}) untuk menghitung gelombang tunggu berurutan. Tanpa mockJeda = perilaku biasa.
export function createClient(){
  const k = klienAsli(), jeda = +(localStorage.mockJeda || 0);
  if (!jeda) return k;
  window.__MINTA ||= [];
  const catat = apa => window.__MINTA.push({ t: performance.now(), apa });
  const tunda = () => new Promise(r => setTimeout(r, jeda));
  return { ...k,
    from(t){ const b = k.from(t), asli = b.then;
      b.then = (ok, no) => { catat('from:' + t); return tunda().then(() => asli.call(b, ok, no)); }; return b; },
    rpc(nama, a){ catat('rpc:' + nama); return tunda().then(() => k.rpc(nama, a)); } };
}
function klienAsli(){
  return { from: q,
    rpc(nama, a){
      if (nama === 'kegiatan_rapat_sinkron') return Promise.resolve(kegiatanRapatSinkron(a || {}));   // 252
      if (TA_NILAI.has(nama)) return taNilaiRpc(nama, a || {});
      if (String(nama).startsWith('ttd_')) return Promise.resolve(ttdRpc(nama, a || {}));   // 254
      if (nama === 'sidik_catat' || nama === 'sidik_cek') return Promise.resolve(sidikRpc(nama, a || {}));   // 273
      const pm = pmRpc(nama, a || {});
      if (pm) return Promise.resolve(pm);
      if (KARIER_LAB.has(nama)) return Promise.resolve(karierLabRpc(nama, a || {}));   // 202, 204, 103 (mode coba 2026-11-29)
      // Login dengan email utama atau alternatif (instal-lengkap.sql), tiruan.
      // Rekap evaluasi pembelajaran per TA + semester (instal-lengkap.sql), tiruan sebagian.
      if (nama === 'rekap_evaluasi') { const g = new Map(); (DB.evaluasi_mk || []).forEach(e => { const k = e.tahun_akademik + '|' + e.semester;
          if (!g.has(k)) g.set(k, { tahun_akademik: e.tahun_akademik, semester: e.semester, jumlah: 0, ber_edom: 0, s: 0 }); const x = g.get(k); x.jumlah++;
          if (e.edom != null) { x.ber_edom++; x.s += +e.edom; } });
        return Promise.resolve({ data: [...g.values()].map(({ s, ...x }) => ({ ...x, rerata_edom: x.ber_edom ? Math.round(s / x.ber_edom * 100) / 100 : null })), error: null }); }
      // Foto profil dosen sendiri (instal-lengkap.sql), tiruan: mengisi foto_url pengguna yang login.
      if (nama === 'atur_foto_profil') { const e = String(email()).toLowerCase();
        const d = (DB.dosen || []).find(x => [x.email, x.email_alternatif].some(v => String(v || '').toLowerCase() === e));
        if (d) { d.foto_url = a?.u || null; simpan(); }
        return Promise.resolve({ data: null, error: d ? null : { message: 'Belum masuk sebagai dosen terdaftar.' } }); }
      // RPS K26 tahap 2 (112), tiruan: penyusun = koordinator MK atau pengampu kelas semester terakhir; Kaprodi aktif memutuskan.
      // 118 (pemilik 2026-11-19), tiruan: review sejawat RPS (aturan sama dengan supabase/instal-lengkap.sql).
      if (['rps_review_tunjuk', 'rps_review_batal', 'rps_review_simpan', 'rps_review_mk', 'rps_review_tanggapi', 'rps_review_rekap', 'rps_review_undangan'].includes(nama)) {
        a = a || {};   // rps_review_rekap tanpa argumen
        const e = String(email()).toLowerCase(), saya = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
        const gagal = message => Promise.resolve({ data: null, error: { message } }), ok = data => Promise.resolve({ data, error: null });
        const V = (DB.mk_rps_review ||= []), sini = v => v.kurikulum === a.p_kurikulum && v.kode_mk === a.p_kode;
        const r = (DB.mk_rps || []).find(x => x.kurikulum === a.p_kurikulum && x.kode_mk === a.p_kode);
        const sidik = () => JSON.stringify(r?.data || null);
        const pengelola = saya?.peran === 'admin' || (DB.koordinator || []).some(k => k.dosen_id === saya?.id && k.jabatan === 'kaprodi' && !k.selesai);
        if (nama === 'rps_review_mk') {
          if (!saya) return ok([]);
          return ok(V.filter(sini).map(v => { const d = (DB.dosen || []).find(x => x.id === v.reviewer_id), lihat = v.kirim_pada || v.reviewer_id === saya.id;
            return { reviewer_id: v.reviewer_id, nama: d?.nama_gelar || d?.nama, saya: v.reviewer_id === saya.id, ditunjuk_pada: v.ditunjuk_pada,
              kirim_pada: v.kirim_pada, diperbarui: v.diperbarui, revisi: v.revisi, sama: !!v.sidik && v.sidik === sidik(),
              kesimpulan: lihat ? v.kesimpulan : null, skor: lihat ? v.skor : null, catatan: lihat ? v.catatan : null, umum: lihat ? v.umum : null,
              tanggapan: v.kirim_pada ? v.tanggapan || {} : null, tanggapan_umum: v.kirim_pada ? v.tanggapan_umum || null : null, tanggapan_pada: v.tanggapan_pada || null,
              tanggapan_oleh: (DB.dosen || []).find(x => x.id === v.tanggapan_oleh)?.nama || null, dikabari_pada: v.dikabari_pada || null,
              tenggat: (() => { const d = new Date(v.ditunjuk_pada); d.setDate(d.getDate() + hariRv()); return d.toISOString().slice(0, 10); })() }; }));
        }
        // 119: rekap per MK dan tanggapan penyusun (pengampu MK = boleh_rps tiruan).
        // 120: hari tenggat review dari pengaturan; undangan (data email) untuk Kaprodi/admin.
        function hariRv(){ return +((DB.pengaturan || []).find(x => x.kunci === 'rps_review_hari')?.nilai) || 14; }
        if (nama === 'rps_review_undangan') {
          if (!pengelola) return gagal('Email undangan reviewer dikirim Kaprodi aktif atau admin.');
          const v = V.find(x => sini(x) && x.reviewer_id === a.p_reviewer);
          if (!v) return gagal('Dosen ini tidak ditunjuk sebagai reviewer RPS ini.');
          if (v.kirim_pada) return gagal('Review sudah dikirim; undangan tidak perlu dikirim lagi.');
          const d = (DB.dosen || []).find(x => x.id === v.reviewer_id); v.dikabari_pada = new Date().toISOString(); simpan();
          return ok({ email: d?.email, nama: d?.nama, kurikulum: a.p_kurikulum, kode_mk: a.p_kode });
        }
        if (nama === 'rps_review_rekap') {
          if (!saya) return ok([]);
          const g2 = new Map();
          for (const v of V) { const k = `${v.kurikulum}|${v.kode_mk}`; if (!g2.has(k)) g2.set(k, []); g2.get(k).push(v); }
          return ok([...g2.values()].map(xs => { const t = xs.filter(v => v.kirim_pada), rr = t.map(v => { const n = Object.values(v.skor || {}).map(Number); return n.reduce((a, b) => a + b, 0) / (n.length || 1); });
            return { kurikulum: xs[0].kurikulum, kode_mk: xs[0].kode_mk, ditunjuk: xs.length, terkirim: t.length, kesimpulan: t.map(v => v.kesimpulan),
              rerata: rr.length ? Math.round(rr.reduce((a, b) => a + b, 0) / rr.length * 100) / 100 : null,
              ditanggapi: t.filter(v => v.tanggapan_pada && v.tanggapan_pada >= v.kirim_pada).length }; }));
        }
        if (nama === 'rps_review_tanggapi') {
          const m = (DB.ref_mata_kuliah || []).find(x => x.kurikulum === a.p_kurikulum && x.kode === a.p_kode);
          if (!saya || !m || !(m.pengampu || []).includes(saya.nidn)) return gagal('Review ditanggapi dosen penyusun RPS ini (koordinator MK atau dosen pengampu).');
          const v = V.find(x => sini(x) && x.reviewer_id === a.p_reviewer && x.kirim_pada);
          if (!v) return gagal('Review ini belum dikirim reviewer.');
          if (Object.values(a.p_tanggapan || {}).some(t => !['diperbaiki', 'sebagian', 'tidak_diubah'].includes(t?.status)))
            return gagal('Tanggapan tiap butir: status diperbaiki, sebagian, atau tidak_diubah, dengan uraian teks.');
          Object.assign(v, { tanggapan: a.p_tanggapan || {}, tanggapan_umum: (a.p_umum || '').trim() || null, tanggapan_pada: new Date().toISOString(), tanggapan_oleh: saya.id });
          simpan(); return ok('ditanggapi');
        }
        if (nama === 'rps_review_tunjuk') {
          if (!pengelola) return gagal('Reviewer RPS ditunjuk Kaprodi aktif atau admin.');
          if (r?.data?.pengembang === a.p_dosen) return gagal('Dosen pengembang RPS ini tidak dapat menjadi reviewernya.');
          if (!V.some(v => sini(v) && v.reviewer_id === a.p_dosen))
            V.push({ id: baru(), kurikulum: a.p_kurikulum, kode_mk: a.p_kode, reviewer_id: a.p_dosen, ditunjuk_oleh: saya.id,
              ditunjuk_pada: new Date().toISOString(), skor: {}, catatan: {}, umum: null, kesimpulan: null, kirim_pada: null, diperbarui: new Date().toISOString() });
          simpan(); return ok('ditunjuk');
        }
        if (nama === 'rps_review_batal') {
          if (!pengelola) return gagal('Penunjukan reviewer diubah Kaprodi aktif atau admin.');
          if (V.some(v => sini(v) && v.reviewer_id === a.p_dosen && v.kirim_pada)) return gagal('Review sudah dikirim; penunjukan tidak dapat dibatalkan.');
          DB.mk_rps_review = V.filter(v => !(sini(v) && v.reviewer_id === a.p_dosen)); simpan(); return ok('dibatalkan');
        }
        const v = V.find(x => sini(x) && x.reviewer_id === saya?.id);
        if (!v) return gagal('Anda tidak ditunjuk sebagai reviewer RPS ini.');
        if (Object.values(a.p_skor || {}).some(n => ![1, 2, 3, 4].includes(n))) return gagal('Skor tiap butir harus 1, 2, 3, atau 4.');
        if (a.p_kirim) {
          if (!r) return gagal('RPS MK ini belum diisi; belum ada yang direview.');
          if (!a.p_kesimpulan) return gagal('Pilih kesimpulan review sebelum mengirim.');
          if (!Object.keys(a.p_skor || {}).length) return gagal('Isi skor butir penilaian sebelum mengirim.');
        }
        Object.assign(v, { skor: a.p_skor || {}, catatan: a.p_catatan || {}, umum: (a.p_umum || '').trim() || null, kesimpulan: a.p_kesimpulan,
          diperbarui: new Date().toISOString() }, a.p_kirim ? { kirim_pada: new Date().toISOString(), revisi: r.revisi, sidik: sidik() } : {});
        simpan(); return ok(a.p_kirim ? 'dikirim' : 'disimpan');
      }
      // 121 (pemilik 2026-11-19), tiruan: bahan Word lewat kode QR (tanpa login) dan tautan dokumen RPS elektronik.
      if (nama === 'rps_dokumen') {
        const r = (DB.mk_rps || []).find(x => x.kode_verifikasi && x.kode_verifikasi === a.p_kode && x.sah);
        if (!r) return Promise.resolve({ data: null, error: null });
        const m = (DB.ref_mata_kuliah || []).find(x => x.kurikulum === r.kurikulum && x.kode === r.kode_mk) || {};
        const ids = [r.sah?.rps?.pengembang, r.sah_oleh, r.sah_atas_nama, r.tetap_oleh, r.tetap_atas_nama];
        const seb = (id, j) => (DB.koordinator || []).find(k => k.dosen_id === id && k.jabatan === j && !k.selesai)?.sebutan || null;
        const atur = k => (DB.pengaturan || []).find(x => x.kunci === k)?.nilai ?? null;
        return Promise.resolve({ data: { mk: { kurikulum: m.kurikulum, kode: m.kode, nama: m.nama, sks: m.sks, sks_kuliah: m.sks_kuliah,
            sks_praktikum: m.sks_praktikum, semester: m.semester, sifat: m.sifat, capstone: m.capstone },
          rps: { status: r.status, revisi: r.revisi, sah: r.sah, sah_pada: r.sah_pada, sah_oleh: r.sah_oleh, sah_atas_nama: r.sah_atas_nama,
            tetap_pada: r.tetap_pada || null, tetap_oleh: r.tetap_oleh || null, tetap_atas_nama: r.tetap_atas_nama || null, kode_verifikasi: r.kode_verifikasi },
          log: (DB.mk_rps_pengesahan || []).filter(l => l.kurikulum === r.kurikulum && l.kode_mk === r.kode_mk && ['ajukan', 'sahkan', 'tetapkan'].includes(l.aksi)),
          dosen: (DB.dosen || []).filter(d => ids.includes(d.id)).map(d => ({ id: d.id, nama: d.nama, nama_gelar: d.nama_gelar, nip: d.nip })),
          cpl: (DB.ref_cpl || []).filter(c => c.kurikulum === r.kurikulum), peta_cpl: (DB.ref_mk_cpl || []).filter(p => p.kurikulum === r.kurikulum && p.kode_mk === r.kode_mk),
          sebutan: { kaprodi: seb(r.sah_atas_nama, 'kaprodi'), dekan: r.tetap_pada ? seb(r.tetap_atas_nama, 'dekan') : null },
          tanggal: { ganjil: atur('rps_tanggal_ganjil'), genap: atur('rps_tanggal_genap') },
          dekan_aktif: (DB.koordinator || []).some(k => k.jabatan === 'dekan' && !k.selesai) }, error: null });
      }
      if (nama === 'rps_pasang_tautan') {
        const e = String(email()).toLowerCase(), saya = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
        const jab = j => (DB.koordinator || []).some(k => k.dosen_id === saya?.id && k.jabatan === j && !k.selesai);
        if (!(saya?.peran === 'admin' || jab('kaprodi') || jab('dekan'))) return Promise.resolve({ data: null, error: { message: 'Tautan dokumen RPS dipasang Kaprodi, Dekan, atau admin.' } });
        if (!/^https:\/\/\S+\/$/.test(a.p_situs || '')) return Promise.resolve({ data: null, error: { message: 'Alamat situs tidak sah (harus https://.../).' } });
        const r = (DB.mk_rps || []).find(x => x.kurikulum === a.p_kurikulum && x.kode_mk === a.p_kode);
        if (!r || r.status !== 'disahkan' || !r.kode_verifikasi) return Promise.resolve({ data: 'belum_disahkan', error: null });
        if (!r.tetap_pada && (DB.koordinator || []).some(k => k.jabatan === 'dekan' && !k.selesai)) return Promise.resolve({ data: 'menunggu_dekan', error: null });
        const m = (DB.ref_mata_kuliah || []).find(x => x.kurikulum === a.p_kurikulum && x.kode === a.p_kode);
        if (m) Object.assign(m, { rps_url: `${a.p_situs}verifikasi-rps.html?k=${r.kode_verifikasi}`, rps_ada: true });
        simpan(); return Promise.resolve({ data: 'terpasang', error: null });
      }
      // 116/117 (pemilik 2026-11-19), tiruan: verifikasi publik dari kode QR.
      if (nama === 'rps_verifikasi') {
        const r = (DB.mk_rps || []).find(x => x.kode_verifikasi && x.kode_verifikasi === a.p_kode);
        if (!r) return Promise.resolve({ data: { ditemukan: false }, error: null });
        const nm = id => { const d = (DB.dosen || []).find(x => x.id === id); return d ? d.nama_gelar || d.nama : null; };
        const seb = (id, j) => (DB.koordinator || []).find(k => k.dosen_id === id && k.jabatan === j && !k.selesai)?.sebutan || null;
        const aju = (DB.mk_rps_pengesahan || []).filter(l => l.kurikulum === r.kurikulum && l.kode_mk === r.kode_mk && l.aksi === 'ajukan').pop();
        return Promise.resolve({ data: { ditemukan: true, kurikulum: r.kurikulum, kode_mk: r.kode_mk,
          nama_mk: (DB.ref_mata_kuliah || []).find(m => m.kurikulum === r.kurikulum && m.kode === r.kode_mk)?.nama, revisi: r.revisi, status: r.status,
          berlaku: r.status === 'disahkan', sidik: 'tiruan', diajukan: aju ? { nama: aju.oleh_nama, waktu: aju.waktu } : null,
          disahkan: { waktu: r.sah_pada, atas_nama: nm(r.sah_atas_nama), sebutan: seb(r.sah_atas_nama, 'kaprodi'), oleh: nm(r.sah_oleh), diwakilkan: r.sah_oleh !== r.sah_atas_nama },
          ditetapkan: r.tetap_pada ? { waktu: r.tetap_pada, atas_nama: nm(r.tetap_atas_nama), sebutan: seb(r.tetap_atas_nama, 'dekan'), oleh: nm(r.tetap_oleh),
            diwakilkan: r.tetap_oleh !== r.tetap_atas_nama } : null }, error: null });
      }
      if (['rps_boleh_saya', 'rps_ajukan', 'rps_putuskan', 'rps_unggah_ttd', 'rps_tetapkan'].includes(nama)) {
        const e = String(email()).toLowerCase(), saya = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
        const K = DB.cpl_kelas || [], urut = k => `${k.tahun_akademik}|${k.semester === 'Genap' ? 2 : 1}`;
        const akhir = K.reduce((a, k) => (urut(k) > a ? urut(k) : a), '');
        const boleh = m => !!saya && ((m.pengampu || []).includes(saya.nidn)
          || K.some(k => urut(k) === akhir && String(k.kode_mk).toUpperCase() === String(m.kode).toUpperCase() && String(k.dosen_email).toLowerCase() === e));
        if (nama === 'rps_boleh_saya') return Promise.resolve({ data: (DB.ref_mata_kuliah || []).filter(boleh).map(m => ({ kurikulum: m.kurikulum, kode_mk: m.kode })), error: null });
        const gagal = message => Promise.resolve({ data: null, error: { message } });
        const r = (DB.mk_rps || []).find(x => x.kurikulum === a.p_kurikulum && x.kode_mk === a.p_kode);
        const catat = (aksi, revisi, sendiri = false) => (DB.mk_rps_pengesahan ||= []).push({ id: baru(), kurikulum: a.p_kurikulum, kode_mk: a.p_kode, aksi, oleh_id: saya?.id,
          oleh_nama: saya?.nama_gelar || saya?.nama, catatan: a.p_catatan || null, revisi, penyusun_sendiri: sendiri, waktu: new Date().toISOString() });
        if (nama === 'rps_unggah_ttd') {   // 113: bukti = RPS bertanda tangan Dekan
          const m = (DB.ref_mata_kuliah || []).find(x => x.kurikulum === a.p_kurikulum && x.kode === a.p_kode);
          if (!m || !(boleh(m) || saya?.peran === 'admin')) return gagal('RPS bertanda tangan Dekan diunggah koordinator MK, dosen pengampu MK ini, atau admin prodi.');
          if (r && !(r.revisi > 0)) return gagal('RPS di situs belum disahkan Kaprodi; unggah setelah disahkan dan ditandatangani Dekan.');
          (DB.mk_rps_ttd ||= []).push({ id: baru(), kurikulum: a.p_kurikulum, kode_mk: a.p_kode, url: a.p_url, nama: a.p_nama, revisi: r ? r.revisi : null,
            oleh: email(), waktu: new Date().toISOString() });
          Object.assign(m, { rps_url: a.p_url, rps_ada: true }); simpan(); return Promise.resolve({ data: 'ok', error: null });
        }
        if (nama === 'rps_ajukan') {
          const m = (DB.ref_mata_kuliah || []).find(x => x.kurikulum === a.p_kurikulum && x.kode === a.p_kode);
          if (!m || !boleh(m)) return gagal('RPS diajukan koordinator MK atau dosen pengampu MK ini.');
          if (!r) return gagal('Simpan RPS dulu.');
          if (r.status === 'diajukan') return gagal('RPS sudah diajukan; menunggu pemeriksaan Kaprodi.');
          if (r.status === 'disahkan') return gagal('RPS sudah disahkan dan belum diubah.');
          if ((r.revisi || 0) > 0 && !a.p_catatan) return gagal('Tulis ringkasan perubahan (masuk daftar revisi RPS).');
          r.status = 'diajukan'; catat('ajukan', r.revisi || 0); simpan(); return Promise.resolve({ data: 'diajukan', error: null });
        }
        // 116: admin selalu boleh atas nama pejabat aktif (khusus RPS).
        const pejabat = j => (DB.koordinator || []).filter(k => k.jabatan === j && !k.selesai).map(k => k.dosen_id)[0] || null;
        const admin = saya?.peran === 'admin';
        if (nama === 'rps_tetapkan') {
          const dekan = pejabat('dekan');
          if (!((DB.koordinator || []).some(k => k.dosen_id === saya?.id && k.jabatan === 'dekan' && !k.selesai) || admin))
            return gagal('RPS ditetapkan Dekan aktif atau admin atas nama Dekan (Penugasan koordinator).');
          if (!dekan) return gagal('Dekan aktif belum ditetapkan (Admin › Penugasan koordinator).');
          if (!r || r.status !== 'disahkan') return gagal('RPS belum disahkan Kaprodi.');
          if (r.tetap_pada) return gagal('RPS ini sudah ditetapkan.');
          Object.assign(r, { tetap_pada: new Date().toISOString(), tetap_oleh: saya.id, tetap_atas_nama: dekan });
          (DB.mk_rps_pengesahan ||= []).push({ id: baru(), kurikulum: a.p_kurikulum, kode_mk: a.p_kode, aksi: 'tetapkan', oleh_id: saya.id,
            oleh_nama: saya.nama_gelar || saya.nama, revisi: r.revisi, atas_nama_id: dekan,
            atas_nama_nama: (DB.dosen || []).find(d => d.id === dekan)?.nama, waktu: new Date().toISOString() });
          simpan(); return Promise.resolve({ data: 'ditetapkan', error: null });
        }
        const kaprodi = (DB.koordinator || []).some(k => k.dosen_id === saya?.id && k.jabatan === 'kaprodi' && !k.selesai);
        if (!kaprodi && !admin) return gagal('RPS diperiksa dan disahkan Kaprodi aktif atau admin atas nama Kaprodi (Penugasan koordinator).');
        const kapAktif = pejabat('kaprodi');
        if (!kapAktif) return gagal('Kaprodi aktif belum ditetapkan (Admin › Penugasan koordinator).');
        if (!r || r.status !== 'diajukan') return gagal('RPS tidak sedang diajukan.');
        if (a.p_aksi === 'kembalikan' && !a.p_catatan) return gagal('Tulis catatan untuk dosen.');
        if (a.p_aksi === 'kembalikan') { r.status = 'dikembalikan'; catat('kembalikan', r.revisi || 0); }
        else {
          const m = (DB.ref_mata_kuliah || []).find(x => x.kurikulum === a.p_kurikulum && x.kode === a.p_kode);
          // 114: Kaprodi sekaligus penyusun (boleh_rps) atau pengaju terakhir -> ditandai.
          const aju = (DB.mk_rps_pengesahan || []).filter(l => l.kurikulum === a.p_kurikulum && l.kode_mk === a.p_kode && l.aksi === 'ajukan').pop();
          const sendiri = (!!m && boleh(m)) || aju?.oleh_id === saya.id;
          r.status = 'disahkan'; r.revisi = (r.revisi || 0) + 1; r.sah_pada = new Date().toISOString(); r.sah_oleh = saya.id;
          Object.assign(r, { sah_atas_nama: kapAktif, tetap_pada: null, tetap_oleh: null, tetap_atas_nama: null, kode_verifikasi: crypto.randomUUID() });   // 116
          r.sah = { rps: JSON.parse(JSON.stringify(r.data)), struktur: JSON.parse(JSON.stringify((DB.mk_struktur || []).find(s => s.kurikulum === a.p_kurikulum && s.kode_mk === a.p_kode)?.data || null)),
                    kaprodi_penyusun: sendiri };
          if (m) Object.assign(m, { rps_ada: true, rps_9_komponen: true });   // 113: bukti hanya dari RPS bertanda tangan Dekan
          catat('sahkan', r.revisi, sendiri);
          Object.assign(DB.mk_rps_pengesahan[DB.mk_rps_pengesahan.length - 1], { atas_nama_id: kapAktif, atas_nama_nama: (DB.dosen || []).find(d => d.id === kapAktif)?.nama });
        }
        simpan(); return Promise.resolve({ data: r.status, error: null });
      }
      // Tinjauan RPS (115), tiruan: ajukan oleh pengisi; Kaprodi aktif menyetujui/mengembalikan; revisi -> RPS sasaran draf.
      if (nama === 'tinjauan_ajukan' || nama === 'tinjauan_putuskan') {
        const e = String(email()).toLowerCase(), saya = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
        const t = (DB.mk_rps_tinjauan || []).find(x => x.id === a.p_id);
        const gagal = message => Promise.resolve({ data: null, error: { message } });
        const catat = (aksi, cat = null) => (DB.mk_rps_tinjauan_log ||= []).push({ id: baru(), tinjauan_id: a.p_id, aksi, oleh_id: saya?.id,
          oleh_nama: saya?.nama_gelar || saya?.nama, catatan: cat, penyusun_sendiri: false, waktu: new Date().toISOString() });
        if (!t) return gagal('Tinjauan tidak ditemukan; simpan dulu.');
        if (nama === 'tinjauan_ajukan') {
          if (!['draf', 'dikembalikan'].includes(t.status)) return gagal('Tinjauan sudah diajukan atau disetujui.');
          const d = t.data || {};
          if (['analisis_cpl', 'materi_metode', 'penilaian', 'pembaruan'].some(k => !String(d[k] || '').trim())) return gagal('Isi keempat bagian tinjauan.');
          if (!t.keputusan) return gagal('Pilih keputusan.');
          t.status = 'diajukan'; catat('ajukan'); simpan(); return Promise.resolve({ data: 'diajukan', error: null });
        }
        if (!(DB.koordinator || []).some(k => k.dosen_id === saya?.id && k.jabatan === 'kaprodi' && !k.selesai)) return gagal('Tinjauan RPS disetujui Kaprodi aktif (Penugasan koordinator).');
        if (t.status !== 'diajukan') return gagal('Tinjauan tidak sedang diajukan.');
        if (a.p_aksi === 'kembalikan' && !a.p_catatan) return gagal('Tulis catatan untuk koordinator MK.');
        if (a.p_aksi === 'kembalikan') t.status = 'dikembalikan';
        else {
          const ps = (DB.ref_mk_padanan || []).filter(p => p.kurikulum_lama === t.kurikulum && p.kode_lama === t.kode_mk && !p.tidak_berlanjut);
          const sas = ps.length ? ps.map(p => [p.kurikulum_baru, p.kode_baru]) : [[t.kurikulum, t.kode_mk]];
          t.rps_dasar = Object.fromEntries(sas.map(([k, c]) => [`${k}|${c}`, (DB.mk_rps || []).find(r => r.kurikulum === k && r.kode_mk === c)?.revisi || 0]));
          Object.assign(t, { status: 'disetujui', disetujui_pada: new Date().toISOString(), disetujui_oleh: saya.id });
          if (t.keputusan === 'revisi') for (const r of DB.mk_rps || []) if (sas.some(([k, c]) => r.kurikulum === k && r.kode_mk === c) && r.status === 'disahkan') r.status = 'draf';
        }
        catat(a.p_aksi, a.p_catatan || null); simpan();
        return Promise.resolve({ data: t.status, error: null });
      }
      // Nama dengan gelar dosen sendiri (111), tiruan.
      if (nama === 'atur_nama_gelar') { const e = String(email()).toLowerCase();
        const d = (DB.dosen || []).find(x => [x.email, x.email_alternatif].some(v => String(v || '').toLowerCase() === e));
        if (d) { d.nama_gelar = a?.p || null; simpan(); }
        return Promise.resolve({ data: null, error: d ? null : { message: 'Belum masuk sebagai dosen terdaftar.' } }); }
      // NIP dan NUPTK dosen sendiri (128), tiruan.
      if (nama === 'atur_nip_nuptk') { const e = String(email()).toLowerCase();
        const d = (DB.dosen || []).find(x => [x.email, x.email_alternatif].some(v => String(v || '').toLowerCase() === e));
        if (d) { d.nip = a?.p_nip || null; d.nuptk = a?.p_nuptk || null; simpan(); }
        return Promise.resolve({ data: null, error: d ? null : { message: 'Belum masuk sebagai dosen terdaftar.' } }); }
      // Pemakaian halaman (133), tiruan: catat per hari/halaman/pengguna; rekap admin.
      if (nama === 'catat_kunjungan') { const e = String(email()).toLowerCase(), d = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
        if (d && /^[a-z0-9._-]{1,80}$/.test(a.p_halaman || '')) { const t = new Date().toISOString().slice(0, 10), P = (DB.pemakaian_halaman ||= []);
          const r = P.find(x => x.tanggal === t && x.halaman === a.p_halaman && x.dosen_id === d.id);
          if (r) r.n++; else P.push({ tanggal: t, halaman: a.p_halaman, dosen_id: d.id, peran: d.peran, jabatan: (DB.koordinator || []).filter(k => k.dosen_id === d.id && !k.selesai).map(k => k.jabatan), n: 1 });
          simpan(); }
        return Promise.resolve({ data: null, error: null }); }
      // 237: galat halaman, tiruan (admin saja). Satu contoh galat terbuka supaya bagian Dasbor terlihat di situs coba.
      if (nama === 'galat_daftar' || nama === 'galat_tandai') { const saya = (DB.dosen || []).find(x => x.email === email());
        if (saya?.peran !== 'admin') return Promise.resolve({ data: null, error: { message: 'Daftar galat halaman hanya untuk admin.' } });
        DB.galat_halaman ||= [{ id: 1, sidik: 'contoh', halaman: '/cv-site/kelola-layanan-mahasiswa.html', jenis: 'galat',
          pesan: "Uncaught SyntaxError: Identifier 'JENIS' has already been declared", sumber: '/cv-site/kelola-layanan-mahasiswa.html:212:7',
          peramban: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36', jumlah: 3,
          pertama: new Date(Date.now() - 2 * 864e5).toISOString(), terakhir: new Date(Date.now() - 3600e3).toISOString(), selesai: false }];
        if (nama === 'galat_tandai') { const ids = new Set(a?.p_id || []); let n = 0;
          DB.galat_halaman.forEach(g => { if (ids.has(g.id)) { g.selesai = a?.p_selesai !== false; n++; } }); simpan(); return Promise.resolve({ data: n, error: null }); }
        return Promise.resolve({ data: [...DB.galat_halaman].sort((x, y) => (x.selesai - y.selesai) || String(y.terakhir).localeCompare(String(x.terakhir))), error: null }); }
      // 236: keterlibatan dosen, tiruan (admin atau Kaprodi aktif; dosen aktif berperan dosen/admin).
      if (nama === 'pemakaian_dosen') { const saya = (DB.dosen || []).find(x => x.email === email());
        const boleh = !!saya && (saya.peran === 'admin' || (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'kaprodi' && !k.selesai));
        if (!boleh) return Promise.resolve({ data: [], error: null });
        const P = DB.pemakaian_halaman || [], batas = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
        return Promise.resolve({ data: (DB.dosen || []).filter(d => d.aktif !== false && ['dosen', 'admin'].includes(d.peran))
          .sort((x, y) => String(x.nama).localeCompare(String(y.nama))).map(d => { const xs = P.filter(r => r.dosen_id === d.id);
            return { dosen_id: d.id, terakhir: xs.map(r => r.tanggal).sort().at(-1) || null,
              hari_aktif_30: new Set(xs.filter(r => r.tanggal > batas).map(r => r.tanggal)).size, pernah_masuk: xs.length > 0 }; }), error: null }); }
      if (nama === 'pemakaian_rekap') { const P = DB.pemakaian_halaman || [], g = new Map();
        for (const r of P) { if (!g.has(r.halaman)) g.set(r.halaman, []); g.get(r.halaman).push(r); }
        const hit = (xs, f) => { const o = {}; xs.forEach(x => (f(x) || []).forEach(k => { (o[k] ||= new Set()).add(x.dosen_id); })); return Object.fromEntries(Object.entries(o).map(([k, s]) => [k, s.size])); };
        return Promise.resolve({ data: { mulai_catat: P.map(r => r.tanggal).sort()[0] || null, pengguna_aktif: new Set(P.map(r => r.dosen_id)).size,
          halaman: [...g.entries()].map(([h, xs]) => ({ halaman: h, kunjungan: xs.reduce((a, x) => a + x.n, 0), pengguna: new Set(xs.map(x => x.dosen_id)).size,
            hari: new Set(xs.map(x => x.tanggal)).size, terakhir: xs.map(x => x.tanggal).sort().pop(), peran: hit(xs, x => [x.peran || '-']), jabatan: hit(xs, x => x.jabatan) })) }, error: null }); }
      // Jadwal berhalangan (132), tiruan: jumlah dosen per slot tanpa nama.
      if (nama === 'jadwal_berhalangan_rekap') { const g = new Map();
        for (const r of DB.dosen_berhalangan || []) if (r.tahun_akademik === a.p_ta && r.semester === a.p_semester) {
          const k = `${r.hari}|${r.slot_id}`; if (!g.has(k)) g.set(k, { hari: r.hari, slot_id: r.slot_id, d: new Set() }); g.get(k).d.add(r.dosen_id); }
        return Promise.resolve({ data: { mingguan: [...g.values()].map(x => ({ hari: x.hari, slot_id: x.slot_id, n: x.d.size })), tanggal: [] }, error: null }); }
      // Silabus (129), tiruan: semua MK boleh (seperti mk_boleh_saya tiruan); sahkan hanya Kaprodi aktif; impor admin tanpa menimpa.
      if (['silabus_simpan', 'silabus_ajukan', 'silabus_putuskan', 'silabus_impor'].includes(nama)) {
        const e = String(email()).toLowerCase(), saya = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
        const gagal = message => Promise.resolve({ data: null, error: { message } }), ok = data => { simpan(); return Promise.resolve({ data, error: null }); };
        const S = (DB.mk_silabus ||= []), cari = kode => S.find(x => x.kurikulum === a.p_kurikulum && x.kode_mk === kode);
        const KUNCI = ['nama_en', 'tujuan', 'tujuan_en', 'deskripsi', 'deskripsi_en', 'prasyarat', 'bersamaan', 'pustaka', 'catatan_impor'];
        const rapi = d => Object.fromEntries([['versi', '1'], ...KUNCI.map(k => [k, String(d?.[k] ?? '').trim()])]);
        const catat = (kode, aksi, revisi, catatan) => (DB.mk_silabus_log ||= []).push({ id: baru(), kurikulum: a.p_kurikulum, kode_mk: kode, aksi,
          oleh_id: saya?.id, oleh_nama: saya?.nama_gelar || saya?.nama, catatan: catatan || null, revisi, waktu: new Date().toISOString() });
        if (!saya) return gagal('Belum masuk sebagai dosen terdaftar.');
        if (nama === 'silabus_impor') {
          if (saya.peran !== 'admin') return gagal('Impor silabus hanya oleh admin.');
          let masuk = 0, ada = 0; const tidak = [];
          for (const b of a.p_baris || []) {
            if (!(DB.ref_mata_kuliah || []).some(m => m.kurikulum === a.p_kurikulum && m.kode === b.kode)) { tidak.push(b.kode); continue; }
            if (cari(b.kode)) { ada++; continue; }
            S.push({ kurikulum: a.p_kurikulum, kode_mk: b.kode, data: rapi(b.data), status: 'draf', revisi: 0, sah: null, oleh: email(), diperbarui: new Date().toISOString() });
            catat(b.kode, 'impor', null, b.data?.catatan_impor); masuk++;
          }
          return ok({ masuk, sudah_ada: ada, tidak_ada: tidak });
        }
        const r = cari(a.p_kode);
        if (nama === 'silabus_simpan') {
          if (r?.status === 'diajukan') return gagal('Silabus sedang diajukan; tunggu keputusan Kaprodi.');
          if (r) Object.assign(r, { data: rapi(a.p_data), status: 'draf', oleh: email(), diperbarui: new Date().toISOString() });
          else S.push({ kurikulum: a.p_kurikulum, kode_mk: a.p_kode, data: rapi(a.p_data), status: 'draf', revisi: 0, sah: null, oleh: email(), diperbarui: new Date().toISOString() });
          return ok('draf');
        }
        if (nama === 'silabus_ajukan') {
          if (!r) return gagal('Simpan silabus dulu.');
          if (r.status === 'diajukan') return gagal('Silabus sudah diajukan; menunggu Kaprodi.');
          if (r.status === 'disahkan') return gagal('Silabus sudah disahkan dan belum diubah.');
          const kurang = ['nama_en', 'tujuan', 'tujuan_en', 'deskripsi', 'deskripsi_en', 'pustaka'].filter(k => !r.data[k]);
          if (kurang.length) return gagal(`Lengkapi dulu: ${kurang.join(', ')}.`);
          if (r.data.catatan_impor) return gagal('Periksa isi awal hasil impor, lalu hapus catatan impor sebelum diajukan.');
          if (r.revisi > 0 && !a.p_catatan) return gagal('Tulis ringkasan perubahan dari versi yang disahkan.');
          r.status = 'diajukan'; catat(a.p_kode, 'ajukan', r.revisi, a.p_catatan); return ok('diajukan');
        }
        if (!(DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'kaprodi' && !k.selesai))
          return gagal('Silabus disahkan Kaprodi aktif (Penugasan koordinator).');
        if (!r || r.status !== 'diajukan') return gagal('Silabus tidak sedang diajukan.');
        if (a.p_aksi === 'kembalikan' && !a.p_catatan) return gagal('Tulis catatan untuk penyusun.');
        if (a.p_aksi === 'kembalikan') r.status = 'dikembalikan';
        else Object.assign(r, { status: 'disahkan', revisi: r.revisi + 1, sah: r.data, sah_pada: new Date().toISOString(), sah_oleh: saya.id });
        catat(a.p_kode, a.p_aksi, r.revisi, a.p_catatan); return ok(r.status);
      }
      // Cari waktu rapat (138), tiruan: mingguan per semester tanggal, isian tanggal, rentang, rapat lain; nama hanya pengatur jadwal.
      if (nama === 'cari_waktu_rapat') {
        const e = String(email()).toLowerCase(), saya = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
        if (!saya) return Promise.resolve({ data: null, error: { message: 'Masuk sebagai dosen terdaftar dulu.' } });
        const jab = j => (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === j && !k.selesai);
        const namaBoleh = saya.peran === 'admin' || ['kaprodi', 'koordinator_ta', 'koordinator_kp'].some(jab);
        const peserta = new Set(a.p_peserta || []), slot = (DB.jadwal_slot || []).filter(x => x.aktif !== false), hari = (DB.jadwal_hari || []).map(x => +x.hari);
        const hISO = t => { const d = new Date(Date.parse(t + 'T00:00:00Z')).getUTCDay(); return d === 0 ? 7 : d; };
        const sem = t => { const y = +t.slice(0, 4), m = +t.slice(5, 7); return m >= 9 ? [`${y}/${y + 1}`, 'Ganjil'] : [`${y - 1}/${y}`, m <= 2 ? 'Ganjil' : 'Genap']; };
        const mnt = x => { const [h, mm] = String(x || '').split(':'); return +h * 60 + +mm; };
        const g = new Map(), catat = (t, sid, d) => { const k = `${t}|${sid}`; if (!g.has(k)) g.set(k, { tanggal: t, slot_id: sid, d: new Set() }); g.get(k).d.add(d); };
        for (let t = a.p_dari; t <= a.p_sampai; t = new Date(Date.parse(t + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10)) {
          if (!hari.includes(hISO(t))) continue;
          const [ta, sm] = sem(t);
          for (const b of DB.dosen_berhalangan || []) if (peserta.has(b.dosen_id) && b.tahun_akademik === ta && b.semester === sm && +b.hari === hISO(t) && slot.some(s => s.id === b.slot_id)) catat(t, b.slot_id, b.dosen_id);
          for (const x of DB.dosen_berhalangan_tgl || []) if (peserta.has(x.dosen_id) && x.tanggal === t) for (const s of slot) if (x.slot_id == null || x.slot_id === s.id) catat(t, s.id, x.dosen_id);
          for (const r of DB.dosen_berhalangan_rentang || []) if (peserta.has(r.dosen_id) && r.mulai <= t && t <= r.selesai && (!r.hari?.length || r.hari.map(Number).includes(hISO(t))))
            for (const s of slot) if (!r.slot_ids?.length || r.slot_ids.includes(s.id)) catat(t, s.id, r.dosen_id);
          for (const ra of DB.rapat || []) if (ra.id !== a.p_kecuali && String(ra.tanggal).slice(0, 10) === t && ra.mulai && ra.selesai)
            for (const p of (DB.rapat_peserta || []).filter(p => p.rapat_id === ra.id && peserta.has(p.dosen_id)))
              for (const s of slot) if (mnt(s.mulai) < mnt(ra.selesai) && mnt(s.selesai) > mnt(ra.mulai)) catat(t, s.id, p.dosen_id);
        }
        return Promise.resolve({ data: { nama: namaBoleh, sibuk: [...g.values()].map(x => ({ tanggal: x.tanggal, slot_id: x.slot_id, n: x.d.size,
          ...(namaBoleh ? { dosen: [...x.d] } : {}) })) }, error: null });
      }
      // Jadwal kuliah (150, pemilik 2026-11-22), tiruan: admin/Kaprodi menyusun, hanya Kaprodi mengesahkan; setelah sah hanya
      // ruang yang berubah; impor melewati kelas berkunci. Aturan sama dengan supabase/instal-lengkap.sql.
      if (['jadwal_simpan', 'jadwal_impor', 'jadwal_sahkan'].includes(nama)) {
        const e = String(email()).toLowerCase(), saya = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
        const gagal = message => Promise.resolve({ data: null, error: { message } }), ok = data => { simpan(); return Promise.resolve({ data, error: null }); };
        const kaprodi = !!saya && (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'kaprodi' && !k.selesai);
        const K = DB.kelas_kuliah || [], J = (DB.jadwal_kuliah ||= []), S = (DB.jadwal_kuliah_sah ||= []);
        const sah = (ta, sm) => S.some(x => x.tahun_akademik === ta && x.semester === sm);
        if (nama === 'jadwal_sahkan') {
          if (!kaprodi) return gagal('Jadwal kuliah disahkan Kaprodi aktif.');
          const i = S.findIndex(x => x.tahun_akademik === a.p_ta && x.semester === a.p_semester);
          if (!a.p_sah) { if (i >= 0) S.splice(i, 1); return ok({ sah: false }); }
          const ks = K.filter(k => k.tahun_akademik === a.p_ta && k.semester === a.p_semester);
          if (!ks.length) return gagal(`Belum ada kelas ${a.p_semester} ${a.p_ta}.`);
          const tanpa = ks.filter(k => !J.some(j => j.kelas_id === k.id)).length;
          if (tanpa) return gagal(`${tanpa} dari ${ks.length} kelas ${a.p_semester} ${a.p_ta} belum berjadwal.`);
          if (i < 0) S.push({ tahun_akademik: a.p_ta, semester: a.p_semester, sah_oleh: email(), sah_pada: new Date().toISOString() });
          return ok({ sah: true, kelas: ks.length });
        }
        if (!(saya?.peran === 'admin' || kaprodi)) return gagal('Jadwal kuliah disusun admin atau Kaprodi aktif.');
        if (nama === 'jadwal_simpan') {
          const p = a.p || {}, k = K.find(x => x.id === +p.kelas_id);
          if (!k) return gagal('Kelas tidak ditemukan.');
          const j = J.find(x => x.kelas_id === k.id), jj = v => String(v || '').slice(0, 5);
          if (sah(k.tahun_akademik, k.semester) && (!j || +p.hari !== +j.hari || jj(p.mulai) !== jj(j.mulai) || jj(p.selesai) !== jj(j.selesai)))
            return gagal(`Jadwal ${k.semester} ${k.tahun_akademik} sudah disahkan Kaprodi: hari dan jam terkunci (ruang tetap boleh diisi). Minta Kaprodi membuka kembali.`);
          if (!p.hari) { const i = J.findIndex(x => x.kelas_id === k.id); if (i >= 0) J.splice(i, 1); return ok({ kelas_id: k.id, hapus: true }); }
          if (!p.mulai || !p.selesai || jj(p.selesai) <= jj(p.mulai)) return gagal(`Kelas ${k.kode_mk} ${k.kelas}: jam selesai harus sesudah jam mulai.`);
          const isi = { kelas_id: k.id, hari: +p.hari, mulai: jj(p.mulai) + ':00', selesai: jj(p.selesai) + ':00', ruang: String(p.ruang || '').trim() || null,
            kunci: 'kunci' in p ? !!p.kunci : !!j?.kunci, oleh: email() };
          if (j) Object.assign(j, isi); else J.push(isi);
          return ok({ kelas_id: k.id, hapus: false });
        }
        if (sah(a.p_ta, a.p_semester)) return gagal(`Jadwal ${a.p_semester} ${a.p_ta} sudah disahkan Kaprodi. Minta Kaprodi membuka kembali sebelum mengimpor.`);
        let masuk = 0, berkunci = 0, dihapus = 0; const galat = [], ids = new Set();
        (a.p_baris || []).forEach((b, n) => {
          const k = K.find(x => x.id === +b.kelas_id && x.tahun_akademik === a.p_ta && x.semester === a.p_semester);
          if (!k) return galat.push(`Baris ${n + 1} (kelas ${b.kelas_id}): kelas tidak ada di ${a.p_semester} ${a.p_ta}.`);
          ids.add(k.id);
          const j = J.find(x => x.kelas_id === k.id);
          if (j?.kunci) { berkunci++; return; }
          const isi = { hari: +b.hari, mulai: b.mulai + ':00', selesai: b.selesai + ':00', oleh: email() };
          if (j) Object.assign(j, isi); else J.push({ kelas_id: k.id, ruang: null, kunci: false, ...isi });
          masuk++;
        });
        if (a.p_ganti) for (let i = J.length - 1; i >= 0; i--) {
          const k = K.find(x => x.id === J[i].kelas_id);
          if (k && k.tahun_akademik === a.p_ta && k.semester === a.p_semester && !J[i].kunci && !ids.has(k.id)) { J.splice(i, 1); dihapus++; }
        }
        return ok({ masuk, berkunci, dihapus, galat });
      }
      // Laporan akhir semester (214), tiruan: simpan admin/Kaprodi aktif, sahkan Kaprodi aktif, verifikasi publik, tautan AMI.
      if (['laporan_simpan', 'laporan_sahkan', 'laporan_verifikasi', 'ami_laporan_semester'].includes(nama)) {
        const e = String(email()).toLowerCase(), saya = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
        const gagal = message => Promise.resolve({ data: null, error: { message } }), ok = data => { simpan(); return Promise.resolve({ data, error: null }); };
        const L = (DB.laporan_semester ||= []), hari = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
        const jab = (DB.koordinator || []).find(k => saya && k.dosen_id === saya.id && k.jabatan === 'kaprodi' && (!k.mulai || k.mulai <= hari) && (!k.selesai || k.selesai >= hari));
        if (nama === 'laporan_verifikasi') {
          const l = L.find(x => x.kode_verifikasi && x.kode_verifikasi === a.p_kode && x.status === 'disahkan');
          return Promise.resolve({ data: l ? { ditemukan: true, tahun_akademik: l.tahun_akademik, semester: l.semester, sidik: 'tiruan',
            penandatangan: { nama: l.sah?.penandatangan?.nama, sebutan: l.sah?.penandatangan?.sebutan, waktu: l.sah_pada } } : { ditemukan: false }, error: null });
        }
        if (nama === 'ami_laporan_semester')
          return Promise.resolve({ data: L.filter(l => l.status === 'disahkan' && amiCakup(a.p_token, l.tahun_akademik))
            .map(l => ({ id: l.id, tahun_akademik: l.tahun_akademik, semester: l.semester, isi: l.isi, sah: l.sah, sah_pada: l.sah_pada, kode_verifikasi: l.kode_verifikasi })), error: null });
        if (nama === 'laporan_simpan') {
          if (!(saya?.peran === 'admin' || jab)) return gagal('Hanya admin atau Kaprodi yang menyimpan laporan akhir semester.');
          let l = L.find(x => x.tahun_akademik === a.p_ta && x.semester === a.p_sm);
          if (!l) L.push(l = { id: baru(), tahun_akademik: a.p_ta, semester: a.p_sm });
          Object.assign(l, { isi: a.p_isi, status: 'diajukan', diajukan_oleh: email(), diajukan_pada: new Date().toISOString(), sah: null, sah_oleh: null, sah_pada: null, kode_verifikasi: null });
          return ok(l.id);
        }
        if (!jab) return gagal('Hanya Kaprodi yang sedang menjabat yang mengesahkan laporan.');
        const l = L.find(x => x.id === +a.p_id && x.status === 'diajukan');
        if (!l) return gagal('Laporan tidak ditemukan atau sudah disahkan.');
        Object.assign(l, { status: 'disahkan', sah: { penandatangan: { nama: saya.nama_gelar || saya.nama, nip: saya.nip || null, sebutan: jab.sebutan || null } },
          sah_oleh: saya.id, sah_pada: new Date().toISOString(), kode_verifikasi: crypto.randomUUID() });
        return ok(l.kode_verifikasi);
      }
      // Penyusunan kelas (136), tiruan: admin/Kaprodi aktif; tepat satu koordinator; impor NIDN/email; salin ke cpl_kelas.
      if (['kelas_simpan', 'kelas_impor', 'kelas_ke_cpl'].includes(nama)) {
        const e = String(email()).toLowerCase(), saya = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
        const gagal = message => Promise.resolve({ data: null, error: { message } }), ok = data => { simpan(); return Promise.resolve({ data, error: null }); };
        const kaprodi = !!saya && (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === 'kaprodi' && !k.selesai);
        if (!(saya?.peran === 'admin' || kaprodi)) return gagal('Kelas disusun admin atau Kaprodi aktif.');
        const K = (DB.kelas_kuliah ||= []), KD = (DB.kelas_dosen ||= []);
        const simpanSatu = p => {
          const ds = p.dosen || [];
          // 151 (pemilik 2026-11-22): MKU (universitas) dan MK fakultas boleh tanpa dosen prodi.
          const unit = (DB.ref_mata_kuliah || []).find(m => m.kurikulum === p.kurikulum && m.kode === p.kode_mk)?.unit_penyelenggara;
          if (!ds.length && !['universitas', 'fakultas'].includes(unit)) throw new Error(`Kelas ${p.kode_mk} ${p.kelas}: pilih minimal satu dosen.`);
          if (ds.length && ds.filter(d => d.peran === 'koordinator').length !== 1) throw new Error(`Kelas ${p.kode_mk} ${p.kelas}: tetapkan tepat satu koordinator kelas.`);
          let k = p.id ? K.find(x => x.id === +p.id) : K.find(x => x.tahun_akademik === p.tahun_akademik && x.semester === p.semester
            && x.kurikulum === p.kurikulum && x.kode_mk === p.kode_mk && x.kelas === String(p.kelas).trim());
          if (!k) K.push(k = { id: baru(), tahun_akademik: p.tahun_akademik, semester: p.semester, kurikulum: p.kurikulum, kode_mk: p.kode_mk });
          Object.assign(k, { kelas: String(p.kelas).trim(), kapasitas: p.kapasitas ?? null, angkatan: p.angkatan || null, catatan: p.catatan || null, oleh: email() });
          for (let i = KD.length - 1; i >= 0; i--) if (KD[i].kelas_id === k.id) KD.splice(i, 1);
          ds.forEach((d, i) => KD.push({ kelas_id: k.id, dosen_id: d.dosen_id, peran: d.peran, pertemuan: d.pertemuan ?? null, urutan: i }));
          return k;
        };
        try {
          if (nama === 'kelas_simpan') return ok(simpanSatu(a.p).id);
          if (nama === 'kelas_impor') {
            let masuk = 0, dihapus = 0; const galat = [], kunci = new Set();
            (a.p_baris || []).forEach((b, n) => {
              const ket = `Baris ${n + 1} (${b.kode_mk} ${b.kelas})`;
              if (!(DB.ref_mata_kuliah || []).some(m => m.kurikulum === b.kurikulum && m.kode === b.kode_mk)) return galat.push(`${ket}: MK tidak ada di ${b.kurikulum}.`);
              const ids = (b.dosen || []).map(t => (DB.dosen || []).find(d => d.aktif !== false && (String(d.nidn) === t || String(d.email).toLowerCase() === t.toLowerCase()))?.id);
              if (ids.some(x => !x)) return galat.push(`${ket}: dosen tidak terdaftar/aktif.`);
              try { simpanSatu({ ...b, id: null, tahun_akademik: a.p_ta, semester: a.p_semester, dosen: ids.map((id, i) => ({ dosen_id: id, peran: i ? 'anggota' : 'koordinator' })) });
                masuk++; kunci.add(`${b.kurikulum}|${b.kode_mk}|${String(b.kelas).trim()}`); } catch (x) { galat.push(`${ket}: ${x.message}`); }
            });
            if (a.p_ganti) for (let i = K.length - 1; i >= 0; i--) { const k = K[i];
              if (k.tahun_akademik === a.p_ta && k.semester === a.p_semester && !kunci.has(`${k.kurikulum}|${k.kode_mk}|${k.kelas}`)) { K.splice(i, 1); dihapus++; } }
            return ok({ masuk, dihapus, galat });
          }
          const C = (DB.cpl_kelas ||= []), grup = new Map(); let disalin = 0; const bentrok = [], tanpa = [];
          K.filter(k => k.tahun_akademik === a.p_ta && k.semester === a.p_semester).forEach(k => { const g = `${k.kode_mk}|${k.kelas}`; grup.set(g, [...(grup.get(g) || []), k]); });
          for (const [g, ks] of grup) {
            const [kode, kelas] = g.split('|');
            if (ks.length > 1) { bentrok.push(`${kode} ${kelas}`); continue; }
            // 210: koordinator kelas yang bisa masuk; bila tidak (dosen luar DTPS): anggota DTPS kelas, Koordinator MK, lalu admin.
            const bisa = d => d && d.email && d.aktif !== false && d.boleh_masuk !== false, Dn = id => (DB.dosen || []).find(d => d.id === id);
            const dsK = KD.filter(d => d.kelas_id === ks[0].id);
            if (!dsK.length) { tanpa.push(`${kode} ${kelas}`); continue; }
            let pengunggah = Dn(dsK.find(d => d.peran === 'koordinator')?.dosen_id), sebab = '';
            if (!bisa(pengunggah)) {
              const mkI = (DB.ref_mata_kuliah || []).find(m => m.kurikulum === ks[0].kurikulum && m.kode === kode);
              pengunggah = dsK.map(d => Dn(d.dosen_id)).find(d => bisa(d) && d.dtps); sebab = 'anggota DTPS kelas';
              if (!pengunggah) { pengunggah = (DB.dosen || []).find(d => bisa(d) && mkI?.koordinator_nidn && String(d.nidn) === String(mkI.koordinator_nidn)); sebab = 'koordinator MK'; }
              if (!pengunggah) { pengunggah = (DB.dosen || []).filter(d => d.peran === 'admin' && d.aktif !== false && d.email)
                .sort((x, y) => (y.id === saya.id) - (x.id === saya.id) || String(x.nama).localeCompare(String(y.nama)))[0]; sebab = 'admin prodi'; }
              if (!pengunggah) { tanpa.push(`${kode} ${kelas}`); continue; }
              (DB._pengganti ||= []).push(`${kode} ${kelas}: ${pengunggah.nama_gelar || pengunggah.nama} (${sebab})`);
            }
            const em = pengunggah.email;
            const nm = (DB.ref_mata_kuliah || []).find(m => m.kurikulum === ks[0].kurikulum && m.kode === kode)?.nama;
            const ada = C.find(c => c.tahun_akademik === a.p_ta && c.semester === a.p_semester && c.kode_mk === kode && c.kelas === kelas);
            if (ada) Object.assign(ada, { nama_mk: nm, dosen_email: em.toLowerCase() });
            else C.push({ id: baru(), tahun_akademik: a.p_ta, semester: a.p_semester, kode_mk: kode, nama_mk: nm, kelas, dosen_email: em.toLowerCase() });
            disalin++;
          }
          const pengganti = DB._pengganti || []; delete DB._pengganti;
          return ok({ disalin, bentrok_kurikulum: bentrok, tanpa_koordinator: tanpa, pengganti });
        } catch (x) { return gagal(x.message); }
      }
      // Ekuivalensi MK (134), tiruan: Kaprodi aktif sahkan, Dekan aktif tetapkan; pemicu "berubah -> draf" tidak ditiru (diuji di PGlite).
      if (['padanan_sahkan', 'padanan_tetapkan', 'padanan_kembalikan'].includes(nama)) {
        const e = String(email()).toLowerCase(), saya = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
        const gagal = message => Promise.resolve({ data: null, error: { message } }), ok = data => { simpan(); return Promise.resolve({ data, error: null }); };
        const jab = j => !!saya && (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === j && !k.selesai);
        const nm = saya?.nama_gelar || saya?.nama, kini = new Date().toISOString();
        const S = (DB.mk_padanan_sah ||= []);
        let r = S.find(x => x.kurikulum_lama === a.p_lama && x.kurikulum_baru === a.p_baru);
        const catat = (aksi, revisi) => (DB.mk_padanan_sah_log ||= []).push({ id: baru(), kurikulum_lama: a.p_lama, kurikulum_baru: a.p_baru, aksi,
          oleh_id: saya?.id, oleh_nama: nm, catatan: a.p_catatan || null, revisi, pada: kini });
        const salinan = () => ({ kurikulum_lama: a.p_lama, kurikulum_baru: a.p_baru,
          mk_lama: (DB.ref_mata_kuliah || []).filter(m => m.kurikulum === a.p_lama).map(({ kode, nama, sks, semester, sifat }) => ({ kode, nama, sks, semester, sifat })),
          mk_baru: (DB.ref_mata_kuliah || []).filter(m => m.kurikulum === a.p_baru).map(({ kode, nama, sks, semester, sifat }) => ({ kode, nama, sks, semester, sifat })),
          padanan: (DB.ref_mk_padanan || []).filter(p => p.kurikulum_lama === a.p_lama && (p.kurikulum_baru === a.p_baru || p.tidak_berlanjut))
            .map(({ kode_lama, kode_baru, model, tidak_berlanjut, catatan }) => ({ kode_lama, kode_baru, model, tidak_berlanjut, catatan })) });
        if (nama === 'padanan_sahkan') {
          if (!jab('kaprodi')) return gagal('Tabel ekuivalensi disahkan Kaprodi aktif (Penugasan koordinator).');
          const s = salinan(), ada = new Set(s.padanan.map(p => p.kode_lama)), belum = s.mk_lama.filter(m => !ada.has(m.kode)).map(m => m.kode);
          if (belum.length) return gagal(`${belum.length} MK ${a.p_lama} belum punya baris padanan (isi padanan atau TIDAK_BERLANJUT): ${belum.slice(0, 10).join(', ')}`);
          if (!r) S.push(r = { kurikulum_lama: a.p_lama, kurikulum_baru: a.p_baru, status: 'draf', revisi: 0 });
          if (r.status !== 'draf') return gagal(r.status === 'disahkan' ? 'Sudah disahkan, menunggu penetapan Dekan.' : 'Sudah ditetapkan Dekan; sunting padanan dulu bila ada perubahan.');
          Object.assign(r, { status: 'disahkan', usulan: s, sah_pada: kini, sah_oleh: saya.id, sah_nama: nm, catatan: null });
          catat('sahkan', r.revisi); return ok('disahkan');
        }
        if (nama === 'padanan_tetapkan') {
          if (!jab('dekan')) return gagal('Tabel ekuivalensi ditetapkan Dekan aktif (Penugasan koordinator).');
          if (r?.status !== 'disahkan') return gagal('Belum disahkan Kaprodi.');
          r.revisi += 1;
          Object.assign(r, { status: 'ditetapkan', tetap_pada: kini, tetap_oleh: saya.id, tetap_nama: nm, terbit_pada: kini,
            terbit: { ...r.usulan, revisi: r.revisi, disahkan: { nama: r.sah_nama, pada: r.sah_pada }, ditetapkan: { nama: nm, pada: kini } } });
          catat('tetapkan', r.revisi); return ok('ditetapkan');
        }
        if (!(jab('kaprodi') || jab('dekan'))) return gagal('Dikembalikan oleh Kaprodi atau Dekan aktif.');
        if (!a.p_catatan) return gagal('Tulis catatan perbaikan untuk admin.');
        if (r?.status !== 'disahkan') return gagal('Hanya isi yang sedang menunggu penetapan yang bisa dikembalikan.');
        Object.assign(r, { status: 'draf', usulan: null, catatan: a.p_catatan });
        catat('kembalikan', r.revisi); return ok('draf');
      }
      // Ruang KP (105), tiruan: rekap tanpa identitas, pelaksanaan per mitra, bakukan nama.
      if (nama === 'kp_tolak_rekap') { const g = new Map();   // 106, tiruan
        for (const t of DB.kp_tolak_instansi || []) { const k = String(t.instansi).toLowerCase(), x = g.get(k) || { instansi: t.instansi, n: 0, terakhir: t.dibuat };
          x.n++; if (t.dibuat > x.terakhir) x.terakhir = t.dibuat; g.set(k, x); }
        return Promise.resolve({ data: [...g.values()].sort((a, b) => b.n - a.n), error: null }); }
      if (nama === 'kp_rekap_baris') return Promise.resolve({ data: PM().filter(p => p.jenis === 'kp' && p.status !== 'draf').map(p => ({
        id: p.id, instansi: p.data?.instansi, program: p.data?.program || 'kp', status: p.status, tahap: p.tahap || 'pengajuan',
        mulai: pmAcuanSks(p.data) || p.data_selesai?.tanggal_mulai || p.data?.tanggal_mulai || p.data?.rencana_mulai || null, dibuat: p.dibuat, pembimbing_id: p.pembimbing_id,
        jawaban: p.data?.jawaban_instansi || null })), error: null });
      if (nama === 'kp_pelaksanaan_mitra') { const kk = s => String(s ?? '').trim().replace(/[.,]/g, '').replace(/\s+/g, ' ').toLowerCase(), g = new Map();
        for (const k of DB.lkps_kerjasama || []) for (const p of PM()) {
          if (p.jenis !== 'kp' || p.tahap !== 'selesai' || p.status !== 'disetujui' || kk(p.data?.instansi) !== kk(k.mitra)) continue;
          const th = +String(p.data_selesai?.tanggal_mulai || p.data?.rencana_mulai || p.dibuat).slice(0, 4), key = k.id + '|' + th;
          const x = g.get(key) || { kerjasama_id: k.id, tahun: th, kp: 0, magang: 0 }; x[p.data?.program === 'magang' ? 'magang' : 'kp']++; g.set(key, x); }
        return Promise.resolve({ data: [...g.values()], error: null }); }
      if (nama === 'kp_bakukan_instansi') { const kk = s => String(s ?? '').trim().replace(/[.,]/g, '').replace(/\s+/g, ' ').toLowerCase();
        const p0 = PM().find(p => p.id === a.p_id), baru = String(a.p_baru).trim().replace(/\s+/g, ' '); let n = 0;
        for (const p of PM()) if (p.jenis === 'kp' && (p.id === a.p_id || (a.p_semua && kk(p.data?.instansi) === kk(p0?.data?.instansi))) && p.data?.instansi !== baru) {
          p.data = { instansi_asli: p.data?.instansi, ...p.data, instansi: baru }; n++; }
        simpan(); return Promise.resolve({ data: n, error: null }); }
      // CPMK dan portofolio MK (102/103), tiruan: semua MK boleh (peran contoh), kelas dan refleksi apa adanya.
      // boleh_mk (102), tiruan: admin/GKM semua MK; dosen lain MK yang pengampunya memuat NIDN-nya (kelas semester terakhir tidak ditiru).
      // Koordinator dan tim MK (158), tiruan: Kaprodi aktif atau admin; koordinator di depan daftar pengampu.
      if (nama === 'mk_atur_tim') { const e = String(email()).toLowerCase(), d = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
        const kap = !!d && (DB.koordinator || []).some(k => k.dosen_id === d.id && k.jabatan === 'kaprodi' && !k.selesai);
        const gagal = message => Promise.resolve({ data: null, error: { message } });
        if (!(d?.peran === 'admin' || kap)) return gagal('Koordinator dan tim MK ditetapkan Kaprodi aktif atau admin prodi.');
        const m = (DB.ref_mata_kuliah || []).find(x => x.kurikulum === a.p_kurikulum && x.kode === a.p_kode);
        if (!m) return gagal('Mata kuliah tidak ditemukan.');
        const koor = a.p_koordinator || null, tim = [...new Set((a.p_tim || []).filter(n => n && n !== koor))];
        if (!koor && tim.length) return gagal('Pilih koordinator MK lebih dulu.');
        m.koordinator_nidn = koor; m.pengampu = koor ? [koor, ...tim] : []; simpan();
        return Promise.resolve({ data: null, error: null }); }
      if (nama === 'mk_boleh_saya') { const e = String(email()).toLowerCase(), d = (DB.dosen || []).find(x => String(x.email || '').toLowerCase() === e);
        const gkm = !!d && (DB.koordinator || []).some(k => k.dosen_id === d.id && k.jabatan === 'gkm' && !k.selesai);
        // 137: juga MK kelas yang saya ajar (kelas_dosen, termasuk team teaching) pada semester berjalan atau sesudahnya.
        const urut = (ta, sm) => +String(ta).split('/')[0] * 10 + (sm === 'Ganjil' ? 1 : sm === 'Genap' ? 2 : 3);
        const kini = (() => { const t = new Date(), y = t.getFullYear(), m = t.getMonth() + 1; return m >= 9 ? y * 10 + 1 : m <= 2 ? (y - 1) * 10 + 1 : (y - 1) * 10 + 2; })();
        const ajar = new Set((DB.kelas_kuliah || []).filter(k => d && urut(k.tahun_akademik, k.semester) >= kini
          && (DB.kelas_dosen || []).some(x => x.kelas_id === k.id && x.dosen_id === d.id)).map(k => `${k.kurikulum}|${k.kode_mk}`));
        const xs = (DB.ref_mata_kuliah || []).filter(m => d && (d.peran === 'admin' || gkm || (m.pengampu || []).includes(d.nidn) || ajar.has(`${m.kurikulum}|${m.kode}`)));
        return Promise.resolve({ data: xs.map(m => ({ kurikulum: m.kurikulum, kode_mk: m.kode })), error: null }); }
      if (nama === 'portofolio_ringkas') return Promise.resolve({ data: {
        kelas: (DB.cpl_kelas || []).map(k => ({ ...k, nilai: (DB.cpl_berkas || []).some(b => b.kelas_id === k.id) })),
        evaluasi: (DB.evaluasi_mk || []).map(e => ({ tahun_akademik: e.tahun_akademik, semester: e.semester, kode_mk: e.kode_mk, refleksi: e.rps_sesuai != null })) },
        error: null });
      if (nama === 'id_dosen_login') { const e = String(email()).toLowerCase(); const d = (DB.dosen || []).find(x => [x.email, x.email_alternatif].some(v => String(v || '').toLowerCase() === e));
        return Promise.resolve({ data: d ? d.id : null, error: null }); }
      // 246: baris dosen + jabatan koordinator sekaligus (jabatan hanya terbaca dosen aktif, sama dengan koordinator_baca).
      if (nama === 'saya_masuk') { const e = String(email()).toLowerCase(); const d = (DB.dosen || []).find(x => [x.email, x.email_alternatif].some(v => String(v || '').toLowerCase() === e));
        const koor = d && d.aktif !== false ? (DB.koordinator || []).filter(k => k.dosen_id === d.id)
          .map(k => ({ jabatan: k.jabatan, laboratorium_id: k.laboratorium_id ?? null, mulai: k.mulai ?? null, selesai: k.selesai ?? null })) : [];
        return Promise.resolve({ data: { dosen: d ? { ...d } : null, koordinator: koor }, error: null }); }

      // Tiruan fungsi survei (instal-lengkap.sql), hanya untuk uji sandbox.
      if (nama === 'survei_buka') { const s = (DB.survei || []).find(x => x.token === a.p_token && !x.dicabut); const h = new Date().toISOString().slice(0, 10);
        return Promise.resolve({ data: s ? { ...s, buka: h >= s.mulai && h <= s.selesai } : null, error: null }); }
      if (nama === 'survei_kirim') { const s = (DB.survei || []).find(x => x.token === a.p_token && !x.dicabut);
        if (!s) return Promise.resolve({ data: null, error: { message: 'Survei ini tidak sedang dibuka.' } });
        DB.survei_jawaban = DB.survei_jawaban || [];
        if (DB.survei_jawaban.some(j => j.survei_id === s.id && j.klien === a.p_klien)) return Promise.resolve({ data: null, error: { message: 'Survei ini sudah Anda isi dari perangkat ini. Terima kasih.' } });
        if (s.pertanyaan.some(q => q.jenis === 'skala' && ![1, 2, 3, 4].includes(a.p_jawaban[q.id]))) return Promise.resolve({ data: null, error: { message: 'Semua pertanyaan berskala wajib dijawab (1–4).' } });
        DB.survei_jawaban.push({ id: baru(), survei_id: s.id, klien: a.p_klien, diisi: new Date().toISOString(), jawaban: a.p_jawaban }); simpan();
        return Promise.resolve({ data: true, error: null }); }
      // Rekap survei (54; 130: publik hanya salinan yang diterbitkan admin), tiruan.
      const rekapSv = s => { const js = (DB.survei_jawaban || []).filter(j => j.survei_id === s.id); const hit = {};
        s.pertanyaan.filter(q => q.jenis === 'skala').forEach(q => { hit[q.id] = [1, 2, 3, 4].map(v => js.filter(j => j.jawaban[q.id] === v).length); });
        return { n: js.length, pertanyaan: s.pertanyaan.filter(q => q.jenis === 'skala'), hitung: hit }; };
      if (nama === 'survei_rekap') { const h = new Date().toISOString().slice(0, 10);
        return Promise.resolve({ data: (DB.survei || []).filter(s => s.publik && s.rekap_terbit && s.mulai <= h).map(s => ({ ...s.rekap_terbit,
          id: s.id, judul: s.judul, kelompok: s.kelompok, tahun_ts: s.tahun_ts, mulai: s.mulai, selesai: s.selesai, terbit_pada: s.terbit_pada })), error: null }); }
      if (['survei_terbitkan', 'survei_tarik_terbit'].includes(nama)) { const s = (DB.survei || []).find(x => x.id === a.p_id);
        if (!s) return Promise.resolve({ data: null, error: { message: 'Survei tidak ada.' } });
        if (nama === 'survei_terbitkan') Object.assign(s, { rekap_terbit: rekapSv(s), terbit_pada: new Date().toISOString(), terbit_oleh: email() });
        else Object.assign(s, { rekap_terbit: null, terbit_pada: null, terbit_oleh: null });
        simpan(); return Promise.resolve({ data: nama === 'survei_terbitkan' ? s.rekap_terbit.n : null, error: null }); }
      if (nama === 'ami_buka') { const x = (DB.tautan_ami || []).find(r => r.token === a.p_token && !r.dicabut && new Date(r.sampai) > new Date()); return Promise.resolve({ data: x ? { ...x, iku: DB.lkps_target_kinerja || [], temuan: DB.ami_temuan || [], bukti_temuan: (DB.lkps_bukti || []).filter(b => b.tabel === 'ami_temuan'), cpl: ((DB.cpl_ringkasan || []).slice(-1)[0] || null) } : null, error: null }); }
      if (nama === 'rbk_prodi') return Promise.resolve({ data: ['2025/2026', '2024/2025', '2023/2024'].map(t => ({ tahun_akademik: t, rbk: 13.6, rbk_lebih: 14.2, n_dosen: 10, n_lengkap: 10 })), error: null });
      if (nama === 'unsur_bukti') return Promise.resolve({ data: (DB.lkps_bukti || []).filter(x => x.unsur && ['ref_mata_kuliah','lkps_peta_jalan'].includes(x.tabel)).map(({ tabel, baris_id, unsur }) => ({ tabel, baris_id, unsur })).concat((DB.butir_bukti || []).filter(x => x.unsur).map(x => ({ tabel: 'butir', baris_id: x.butir, unsur: x.unsur }))), error: null });
      // Rekap hibah (instal-lengkap.sql), tiruan.
      if (nama === 'hibah_rekap') { const g = new Map();
        for (const h of DB.hibah_ajuan || []) { const s = (DB.ref_skema_dana || []).find(x => x.kode === h.skema_kode);
          const k = [h.tahun_usulan, h.kategori, s?.nama || 'Belum dipilih', h.status].join('|');
          if (!g.has(k)) g.set(k, { tahun: h.tahun_usulan, kategori: h.kategori, skema: s?.nama || 'Belum dipilih', kelompok: s?.kelompok || '', status: h.status, n: 0, dana_usulan: 0, dana_disetujui: 0 });
          const x = g.get(k); x.n++; x.dana_usulan += +h.dana_usulan || 0; x.dana_disetujui += +h.dana_disetujui || 0; }
        return Promise.resolve({ data: [...g.values()], error: null }); }
      // Rapat (instal-lengkap.sql), tiruan sederhana.
      // 166: isi notulen (pembahasan) hanya bila final atau saya pembuat/admin/pimpinan/peserta/PJ.
      if (nama === 'rapat_isi') { const r = (DB.rapat || []).find(x => x.id === a.p_id), d = (DB.dosen || []).find(x => x.email === email());
        const boleh = !!r && !!d && (r.status === 'final' && !r.terbatas || r.dibuat_oleh === d.id || ['admin', 'pimpinan'].includes(d.peran)
          || (DB.rapat_peserta || []).some(p => p.rapat_id === r.id && p.dosen_id === d.id)
          || (DB.rapat_tindak || []).some(t => t.rapat_id === r.id && t.pj_dosen_id === d.id));
        return Promise.resolve({ data: { boleh, pembahasan: boleh ? r.pembahasan ?? null : null }, error: null }); }
      if (nama === 'perbarui_tindak_lanjut') { const t = (DB.rapat_tindak || []).find(x => x.id === a.p_id);
        if (t) { t.status = a.p_status; if (a.p_catatan) t.catatan = a.p_catatan; t.tanggal_selesai = a.p_status === 'selesai' ? new Date().toISOString().slice(0, 10) : null; simpan(); }
        return Promise.resolve({ data: null, error: t ? null : { message: 'Tindak lanjut tidak ditemukan.' } }); }
      if (nama === 'rapat_buka_hadir') { const r = (DB.rapat || []).find(x => x.token_hadir === a.p_token && new Date(x.hadir_sampai) > new Date());
        return Promise.resolve({ data: r ? { judul: r.judul, tanggal: r.tanggal, tempat: r.tempat, sampai: r.hadir_sampai,
          jumlah: (DB.rapat_peserta || []).filter(p => p.rapat_id === r.id).length, dosen: DB.dosen.map(d => ({ id: d.id, nama: d.nama })),
          sudah: (DB.rapat_peserta || []).filter(p => p.rapat_id === r.id && p.dosen_id).map(p => p.dosen_id) } : null, error: null }); }
      if (nama === 'rapat_hadir') { const r = (DB.rapat || []).find(x => x.token_hadir === a.p_token && new Date(x.hadir_sampai) > new Date());
        if (!r) return Promise.resolve({ data: null, error: { message: 'Daftar hadir rapat ini tidak sedang dibuka.' } });
        DB.rapat_peserta = DB.rapat_peserta || [];
        const d = a.p_dosen ? DB.dosen.find(x => x.id === a.p_dosen) : null;
        if (DB.rapat_peserta.some(p => p.rapat_id === r.id && (d ? p.dosen_id === d.id : p.klien === a.p_klien))) return Promise.resolve({ data: 'sudah', error: null });
        DB.rapat_peserta.push({ id: baru(), rapat_id: r.id, dosen_id: d?.id || null, nama: d ? d.nama : a.p_nama, instansi: a.p_instansi, peran: 'peserta', hadir: true, cara: 'daring', klien: a.p_klien });
        simpan(); return Promise.resolve({ data: 'tercatat', error: null }); }
      if (nama === 'prestasi_mirip') return Promise.resolve({ data: [], error: null });
      if (nama === 'jumlah_rujukan') return Promise.resolve({ data: 0, error: null });
      if (nama === 'cari_sha256') return Promise.resolve({ data: [], error: null });
      // ---- Pengajaran dan SK (uji alur semester 2026-11-28): aturan dan pesan sama dengan SQL; diuji penuh di PGlite. ----
      {
        a = a || {};
        const e = String(email()).toLowerCase(), saya = (DB.dosen || []).find(x => [x.email, x.email_alternatif].some(v => String(v || '').toLowerCase() === e));
        const gagal = message => Promise.resolve({ data: null, error: { message } }), ok = data => { simpan(); return Promise.resolve({ data, error: null }); };
        const jabat = j => !!saya && (DB.koordinator || []).some(k => k.dosen_id === saya.id && k.jabatan === j && !k.selesai);
        const admin = saya?.peran === 'admin' && saya?.aktif !== false, kelola = admin || jabat('kaprodi');
        const hariIni = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
        const jejak = (id, aksi, catatan = null) => (DB.surat_jejak ||= []).push({ id: baru(), surat_id: id, aksi, oleh_id: saya?.id, oleh_nama: saya?.nama_gelar || saya?.nama, catatan, waktu: new Date().toISOString() });
        // 208: dosen luar DTPS ditulis manual dari Penyusunan kelas.
        if (nama === 'dosen_luar_tambah') {
          if (!kelola) return gagal('Dosen luar DTPS ditambahkan admin atau Kaprodi aktif.');
          const p = a.p || {}, nm = String(p.nama || '').trim().replace(/\s+/g, ' '), kat = { dt: 'tetap', dtt: 'tidak_tetap', industri: 'industri' }[p.kelompok];
          let nidn = String(p.nidn || '').trim();
          if (nm.length < 3 || nm.length > 120) return gagal('Tulis nama dosen (3–120 huruf).');
          if (!kat) return gagal('Pilih kelompok: dosen tetap prodi lain (DT), dosen tidak tetap (DTT), atau industri.');
          if (nidn && !/^[A-Za-z0-9.-]{4,30}$/.test(nidn)) return gagal('NIDN/NIDK: 4–30 huruf, angka, titik, atau strip.');
          const ada = (DB.dosen || []).find(d => (nidn && String(d.nidn).toLowerCase() === nidn.toLowerCase())
            || [d.nama, d.nama_gelar].some(x => String(x || '').trim().replace(/\s+/g, ' ').toLowerCase() === nm.toLowerCase()));
          if (ada) return gagal(nidn && String(ada.nidn).toLowerCase() === nidn.toLowerCase() ? `NIDN ${nidn} sudah terdaftar atas nama ${ada.nama}; pilih dari daftar dosen.` : `Nama ${ada.nama} sudah terdaftar; pilih dari daftar dosen.`);
          nidn ||= 'LUAR-' + uuid().replace(/-/g, '').slice(0, 8).toUpperCase();
          const d = { id: uuid(), nidn, nama: nm, email: null, peran: 'dosen', aktif: true, dtps: false, kategori: kat, boleh_masuk: false, pendidikan: p.pendidikan || null };
          (DB.dosen ||= []).push(d);
          return ok({ id: d.id, nidn, nama: nm, kategori: kat });
        }
        // 201: Surat dan SK.
        const S = id => (DB.surat || []).find(x => x.id === +id), J = k => (DB.surat_jenis || []).find(x => x.kode === k) || {};
        const bolehTanda = s => jabat(J(s.jenis).penandatangan === 'dekan' ? 'dekan' : 'kaprodi');
        if (nama === 'surat_ajukan') {
          if (!kelola) return gagal('Surat disusun admin atau Kaprodi aktif.');
          const s = S(a.p_id); if (!s) return gagal('Surat tidak ditemukan.');
          if (a.p_tarik) { if (s.status !== 'diajukan') return gagal('Hanya surat yang sedang diajukan yang bisa ditarik.'); s.status = 'draf'; jejak(s.id, 'tarik'); return ok('draf'); }
          if (!['draf', 'dikembalikan'].includes(s.status)) return gagal('Surat ini tidak dalam draf.');
          if (J(s.jenis).aktif === false) return gagal('Jenis surat ini tidak aktif.');
          Object.assign(s, { status: 'diajukan', penandatangan: J(s.jenis).penandatangan || 'kaprodi' }); jejak(s.id, 'ajukan'); return ok('diajukan');
        }
        if (nama === 'surat_putuskan') {
          const s = S(a.p_id); if (!s) return gagal('Surat tidak ditemukan.');
          const j = J(s.jenis), jab = j.penandatangan === 'dekan' ? 'Dekan' : 'Kaprodi';
          if (!bolehTanda(s)) return gagal(`${j.nama} ditandatangani ${jab} aktif sendiri (Penugasan koordinator); tidak bisa diwakilkan.`);
          if (s.status !== 'diajukan') return gagal('Surat tidak sedang diajukan.');
          if (!['sahkan', 'kembalikan'].includes(a.p_aksi)) return gagal('Aksi tidak dikenal.');
          const cat = String(a.p_catatan || '').trim();
          if (a.p_aksi === 'kembalikan') { if (!cat) return gagal('Tulis catatan untuk penyusun surat.'); Object.assign(s, { status: 'dikembalikan', catatan: cat.slice(0, 2000) }); jejak(s.id, 'kembalikan', cat); return ok('dikembalikan'); }
          if (!j.kode_nomor) return gagal(`Kode nomor jenis "${j.nama}" belum diatur admin (Surat dan SK › Pengaturan nomor).`);
          const tgl = hariIni(), th = +tgl.slice(0, 4), U = (DB.surat_nomor_urut ||= []);
          let u = U.find(x => x.urutan === j.urutan && x.tahun === th); if (!u) U.push(u = { urutan: j.urutan, tahun: th, terakhir: 0 });
          u.terakhir++;
          const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'], bl = +tgl.slice(5, 7);
          const nomor = String(j.pola || '{urut}/{kode}/{bulan_romawi}/{tahun}').replace('{urut}', String(u.terakhir).padStart(j.lebar_urut || 3, '0'))
            .replace('{kode}', j.kode_nomor).replace('{bulan_romawi}', ROM[bl - 1]).replace('{bulan}', tgl.slice(5, 7)).replace('{tahun}', String(th));
          if ((DB.surat || []).some(x => x.nomor === nomor)) return gagal(`Nomor ${nomor} sudah dipakai surat lain; periksa nomor urut terakhir di Pengaturan nomor.`);
          const k = (DB.koordinator || []).find(x => x.dosen_id === saya.id && x.jabatan === (jab === 'Dekan' ? 'dekan' : 'kaprodi') && !x.selesai);
          const sah = { jenis: j.kode, jenis_nama: j.nama, nomor, tanggal: tgl, perihal: s.perihal, tujuan: s.tujuan, isi: s.isi,
            dosen: (s.dosen_ids || []).map(id => (DB.dosen || []).find(d => d.id === id)).filter(Boolean).map(d => ({ nama: d.nama_gelar || d.nama, nidn: d.nidn })),
            penandatangan: { jabatan: j.penandatangan, nama: saya.nama_gelar || saya.nama, nip: saya.nip || null, sebutan: k?.sebutan || null },
            ...(s.rincian ? { rincian: s.rincian } : {}) };   // 209: lampiran tabel ikut disahkan
          Object.assign(s, { status: 'disahkan', nomor, urut: u.terakhir, tanggal: tgl, penandatangan: j.penandatangan, sah_pada: new Date().toISOString(),
            sah_oleh: saya.id, kode_verifikasi: uuid(), catatan: null, sah });
          jejak(s.id, 'sahkan', nomor); return ok(nomor);
        }
        if (nama === 'surat_batalkan') {
          const s = S(a.p_id); if (!s) return gagal('Surat tidak ditemukan.');
          if (!(kelola || bolehTanda(s))) return gagal('Tidak berwenang membatalkan surat ini.');
          if (s.status !== 'disahkan') return gagal('Hanya surat yang sudah disahkan yang dibatalkan.');
          const al = String(a.p_alasan || '').trim(); if (al.length < 5) return gagal('Tulis alasan pembatalan.');
          Object.assign(s, { status: 'dibatalkan', alasan_batal: al.slice(0, 1000), batal_pada: new Date().toISOString() }); jejak(s.id, 'batalkan', al); return ok('dibatalkan');
        }
        if (nama === 'surat_verifikasi') {
          const s = (DB.surat || []).find(x => x.kode_verifikasi === a.p_kode && ['disahkan', 'dibatalkan'].includes(x.status));
          return Promise.resolve({ data: s ? { ditemukan: true, nomor: s.nomor, tanggal: s.tanggal, jenis: s.sah?.jenis_nama, perihal: s.sah?.perihal,
            berlaku: s.status === 'disahkan', status: s.status, batal_pada: s.batal_pada || null, penandatangan: { nama: s.sah?.penandatangan?.nama,
            sebutan: s.sah?.penandatangan?.sebutan, jabatan: s.penandatangan, waktu: s.sah_pada }, sidik: 'tiruan' } : { ditemukan: false }, error: null });
        }
        // 195: validasi soal ujian.
        if (nama === 'soal_ajukan' || nama === 'soal_putuskan') {
          const MK = (kur, kode) => (DB.ref_mata_kuliah || []).find(m => m.kurikulum === kur && m.kode === kode) || {};
          const pengampu = m => !!saya && [...(m.pengampu || []), m.koordinator_nidn].map(String).includes(String(saya.nidn));
          const V = (DB.soal_validasi ||= []), now = new Date().toISOString();
          if (nama === 'soal_ajukan') {
            const m = MK(a.p_kurikulum, a.p_kode);
            if (!(admin || jabat('gkm') || jabat('kaprodi') || pengampu(m))) return gagal('Hanya penyusun mata kuliah ini yang bisa mengajukan validasi soal.');
            const as = String(a.p_asesmen || '').trim(); if (!as) return gagal('Pilih asesmen (mis. UTS, UAS).');
            if (!(DB.portofolio_berkas || []).some(b => b.tahun_akademik === a.p_ta && b.semester === a.p_sm && b.kurikulum === a.p_kurikulum
              && b.kode_mk === a.p_kode && b.komponen === 'soal' && String(b.asesmen || '').trim().toLowerCase() === as.toLowerCase()))
              return gagal(`Unggah dulu berkas soal ${as} di Portofolio mata kuliah.`);
            let v = V.find(x => x.tahun_akademik === a.p_ta && x.semester === a.p_sm && x.kurikulum === a.p_kurikulum && x.kode_mk === a.p_kode && x.asesmen.toLowerCase() === as.toLowerCase());
            if (v?.status === 'layak') return gagal(`Soal ${as} sudah dinyatakan layak.`);
            if (!v) V.push(v = { id: baru(), tahun_akademik: a.p_ta, semester: a.p_sm, kurikulum: a.p_kurikulum, kode_mk: a.p_kode, asesmen: as, cek: {}, riwayat: [] });
            Object.assign(v, { status: 'diajukan', diajukan_oleh: email(), diajukan_pada: now }); v.riwayat.push({ waktu: now, status: 'diajukan', oleh: email() });
            return ok(v.id);
          }
          const v = V.find(x => x.id === +a.p_id); if (!v) return gagal('Pengajuan validasi tidak ditemukan.');
          if (!((admin || jabat('gkm') || jabat('kaprodi')) && !pengampu(MK(v.kurikulum, v.kode_mk))))
            return gagal('Validator adalah GKM, Kaprodi, atau admin yang bukan pengampu mata kuliah ini.');
          if (v.status !== 'diajukan') return gagal('Soal ini tidak sedang menunggu validasi.');
          if (!['layak', 'revisi'].includes(a.p_status)) return gagal('Keputusan harus layak atau revisi.');
          const cek = a.p_cek; if (!cek || typeof cek !== 'object' || Array.isArray(cek)) return gagal('Daftar periksa tidak sah.');
          if (a.p_status === 'layak') for (const k of ['cpmk', 'bloom', 'bobot', 'jelas', 'waktu', 'kunci'])
            if (cek[k] !== true) return gagal(`Soal layak bila semua butir daftar periksa terpenuhi (belum: ${k}).`);
          const cat = String(a.p_catatan || '').trim() || null;
          if (a.p_status === 'revisi' && !cat) return gagal('Tulis catatan revisi untuk penyusun.');
          Object.assign(v, { status: a.p_status, cek, catatan: cat, validator_id: saya?.id, divalidasi_pada: now });
          v.riwayat.push({ waktu: now, status: a.p_status, oleh: email(), catatan: cat });
          return ok(a.p_status);
        }
      }
      // Draf karya (instal-lengkap.sql), tiruan sederhana tanpa RLS.
      if (nama === 'ubah_karya' || nama === 'ajukan_karya') {
        const k = (DB.karya || []).find(x => x.id === a.k);
        if (!k) return Promise.resolve({ data: null, error: { message: 'Karya tidak ditemukan.' } });
        if (nama === 'ubah_karya') { Object.assign(k, a.d?.karya || {}); if (k.status !== 'draf') k.status = 'diajukan'; }
        else if (k.status !== 'draf') return Promise.resolve({ data: null, error: { message: 'Hanya draf yang bisa diajukan.' } });
        else if (!k.tingkat) return Promise.resolve({ data: null, error: { message: 'Lengkapi tingkat karya sebelum diajukan.' } });
        else k.status = 'diajukan';
        simpan();
        return Promise.resolve({ data: null, error: null });
      }
      return Promise.resolve({ data: null, error: null });
    },
    auth: { getSession: async () => ({ data: { session: sesi() } }), onAuthStateChange(){ return { data: { subscription: { unsubscribe(){} } } }; },
      signOut: async () => { localStorage.mockSaya = 'tamu'; }, signInWithOtp: async () => ({ error: null }) },
    storage: { from: () => ({ createSignedUrl: async () => ({ data: null }) }) } };
}

// 223: tanggal acuan semester SKS KP (sama dengan acuanSemesterKP di pengajuan-mhs.js dan kp_acuan_semester di SQL).
function pmAcuanSks(d){
  const m = String(d?.sks_ta || '').match(/^(\d{4})\/(\d{4})$/); return !m ? '' : d.sks_semester === 'Ganjil' ? `${m[1]}-09-01` : d.sks_semester === 'Genap' ? `${m[2]}-03-01` : '';
}

// 225: KP saat libur dihitung semester sesudahnya (sama dengan geserLiburKP dan kp_geser_libur).
function pmGeserLibur(t){
  const m = String(t || '').match(/^(\d{4})-(\d{2})/); if (!m) return String(t || '');
  return +m[2] >= 6 && +m[2] <= 8 ? `${m[1]}-09-01` : +m[2] <= 2 ? `${m[1]}-03-01` : String(t);
}

// 227: nilai akhir KP (sama dengan nilaiAkhir di seminar-kp.js dan kp_nilai_akhir).
function pmNilaiAkhir(s, bobot){
  const ok = (n, k) => !!n && k.every(x => typeof n[x] === 'number');
  if (!s || !ok(s.nilai_instansi, ['b2', 'c2', 'c3', 'd1', 'd5', 'f2']) || !ok(s.nilai_prodi, ['b2', 'c1', 'c2', 'd1', 'd5', 'f1'])) return null;
  const r = n => Object.values(n).reduce((a, b) => a + b, 0) / Object.values(n).length;
  return Math.round((bobot / 100 * r(s.nilai_instansi) + (100 - bobot) / 100 * r(s.nilai_prodi)) * 100) / 100;
}
