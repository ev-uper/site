// Formulir penggantian pembimbing dan perubahan judul TA bertanda tangan QR (instal-lengkap.sql,
// pemilik 2026-12-08). Mahasiswa mengajukan dari tautan pengajuannya (pengajuan.html); pembimbing lama/baru atau semua
// pembimbing menyetujui dengan QR; Koordinator TA mengesahkan (pembimbing) atau mengetahui (judul) di Pengajuan mahasiswa.
// Pembimbing lama yang tidak menanggapi: Koordinator TA boleh mengesahkan 7 hari sesudah diajukan. PDF formulir dirangkai
// di peramban (pdf-lib) dengan QR 20 mm tiap tanda tangan yang sudah diberikan. Fungsi murni diuji di tests/js/ta_ubah.test.mjs.
import { matriksQR, gambarQR, bubuhkanKaki, QR_TTD_PT } from './stempel-pdf.js?v=f9953f94';
import { isiQrTtd, ECC_QR_TTD, tanggalTtd, teksKaki } from './tanda-tangan.js?v=b17de87d';
import { teksAman, bungkus } from './form-yudisium.js?v=7e82b731';

export const PDFLIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
export const HARI_LAMA = 7;   // sama dengan interval '7 days' di ta_ubah_sahkan
export const STATUS_UBAH = { menunggu: 'Menunggu persetujuan', disahkan: 'Disahkan', ditolak: 'Ditolak', dibatalkan: 'Dibatalkan' };
export const JUDUL_FORMULIR = { pembimbing: 'Formulir penggantian pembimbing Tugas Akhir', judul: 'Formulir perubahan judul Tugas Akhir' };
export const SKALA = { kecil: 'perubahan kecil (seminar tidak diulang)', besar: 'perubahan besar (seminar proposal diulang)' };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tgl = iso => (iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }) : '');
const namaPb = x => x?.nama || '—';

/** Baris tanda tangan pembimbing (bukan koordinator) yang belum diputuskan. */
export const sedangMenunggu = u => (u.ttd || []).filter(t => t.peran !== 'koordinator' && !t.keputusan && !t.terlewati);
/** Koordinator TA boleh mengesahkan: semua pembimbing baru / pembimbing setuju, dan pembimbing lama setuju atau sudah 7 hari. */
export function bolehSahkan(u){
  if (u.status !== 'menunggu') return false;
  const t = u.ttd || [];
  if (t.some(x => ['pembimbing_baru', 'pembimbing'].includes(x.peran) && x.keputusan !== 'setuju')) return false;
  return !t.some(x => x.peran === 'pembimbing_lama' && !x.keputusan && !x.terlewati) || !!u.lewat_7_hari;
}
/** Keadaan satu tanda tangan untuk halaman dan PDF. */
export function teksTtd(t, u){
  if (t.keputusan === 'setuju') return `Ditandatangani secara elektronik, ${tanggalTtd(t.waktu)}${t.skala ? `; ${SKALA[t.skala]}` : ''}`;
  if (t.keputusan === 'tolak') return `Menolak${t.catatan ? `: ${t.catatan}` : ''}`;
  if (t.terlewati) return `Tidak menanggapi ${HARI_LAMA} hari sejak diajukan`;
  return u.status === 'menunggu' ? 'Belum menandatangani' : '—';
}
/** Tugas saya (ta_ubah_tugas): [{id, jenis, nama, nim, tugas, dibuat}] -> [{judul, rinci, href}]. */
export function tugasUbahTa(xs){
  return (xs || []).map(x => ({
    judul: `${x.tugas === 'sahkan' ? (x.jenis === 'judul' ? 'Ketahui' : 'Sahkan') : 'Setujui'} ${x.jenis === 'judul' ? 'perubahan judul' : 'penggantian pembimbing'} TA: ${x.nama}`,
    rinci: x.tugas === 'sahkan' ? 'Semua persetujuan pembimbing sudah lengkap (atau pembimbing lama tidak menanggapi 7 hari).'
      : 'Beri persetujuan dengan tanda tangan QR, atau tolak dengan alasan.',
    href: `pengajuan-mahasiswa.html#ubah-ta-${x.id}` }));
}

// ---------- Tampilan bersama ----------
function htmlRingkas(u){
  const isi = u.jenis === 'judul'
    ? `<div>Judul lama: ${esc(u.judul_lama || '—')}</div><div>Judul baru: <b>${esc(u.judul_baru)}</b></div>`
    : `<div>Pembimbing lama: 1. ${esc(namaPb(u.lama1))}${u.lama2 ? `; 2. ${esc(namaPb(u.lama2))}` : ''}</div>
       <div>Pembimbing baru: <b>1. ${esc(namaPb(u.baru1))}</b>${u.baru2 ? `; 2. ${esc(namaPb(u.baru2))}` : u.pb2 === 'tanpa' ? '; tanpa pembimbing 2' : ''}</div>`;
  return `${isi}<div>Alasan: ${esc(u.alasan)}</div>
    <table class="ds" style="margin-top:6px"><tbody>${(u.ttd || []).map(t => `<tr><td>${esc(t.label)}</td><td>${esc(t.nama || (t.peran === 'koordinator' ? 'Koordinator TA' : '—'))}</td>
      <td class="ket">${esc(teksTtd(t, u))}</td></tr>`).join('')}</tbody></table>`;
}
const htmlStatus = u => `<b>${esc(JUDUL_FORMULIR[u.jenis])}</b> #${u.id} · ${esc(STATUS_UBAH[u.status] || u.status)} · diajukan ${esc(tgl(u.dibuat))}
  ${u.catatan && u.status !== 'menunggu' ? `<div class="ket">Catatan: ${esc(u.catatan)}</div>` : ''}`;

async function unduhPdf(u, D, tombol){
  tombol.disabled = true;
  try {
    const bytes = await buatPdfUbah(u, D, location.href);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    a.download = `${u.jenis === 'judul' ? 'Perubahan_judul_TA' : 'Penggantian_pembimbing_TA'}_${u.nim}_${u.id}.pdf`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (e) { alert('PDF gagal dibuat: ' + (e.message || e)); }
  finally { tombol.disabled = false; }
}
const dataSitus = () => fetch('data.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : {})).catch(() => ({}));

// ---------- Mahasiswa (pengajuan.html) ----------
/** dosen = pembimbing_pilihan_ta() [{id, nama, kk, kk_cocok}]. */
export async function pasangUbahMhs(el, sb, token, dosen = []){
  const { data: M, error } = await sb.rpc('ta_ubah_mhs', { p_token: token });
  if (error || !M) { el.innerHTML = ''; return; }
  const pen = M.penetapan, terbuka = (M.ubah || []).some(u => u.status === 'menunggu');
  const urut = [...dosen].sort((a, b) => (b.kk_cocok || []).includes(pen.kk_ta) - (a.kk_cocok || []).includes(pen.kk_ta) || a.nama.localeCompare(b.nama));
  const opsi = (pilih = '') => `<option value="">(pilih)</option>` + urut.map(d => `<option value="${esc(d.id)}"${d.id === pilih ? ' selected' : ''}>${esc(d.nama)}${
    pen.kk_ta && !(d.kk_cocok || []).includes(pen.kk_ta) ? ' (KK lain)' : ''}</option>`).join('');
  el.innerHTML = `<h3 class="sub-h" id="ubah-ta">Ganti pembimbing atau ubah judul</h3>
    <p class="ket">Sekarang: pembimbing 1 <b>${esc(namaPb(pen.p1))}</b>${pen.p2 ? `, pembimbing 2 <b>${esc(namaPb(pen.p2))}</b>` : ''}; judul
      <b>${esc(pen.judul || '—')}</b>. Perubahan diajukan dengan formulir yang ditandatangani (QR) oleh pembimbing, lalu
      disahkan atau diketahui Koordinator TA. Penggantian pembimbing: pembimbing lama dan pembimbing baru menyetujui. Perubahan judul:
      semua pembimbing menyetujui dan menilai perubahan kecil atau besar (besar = seminar proposal diulang).</p>
    ${terbuka ? '<p class="ket"><b>Masih ada formulir yang menunggu persetujuan.</b> Formulir baru bisa diajukan setelah itu diputuskan atau dibatalkan.</p>'
      : `<details class="kotak"><summary><b>Ajukan formulir</b></summary>
      <div class="fld"><label>Jenis</label><select id="ub_jenis"><option value="pembimbing">Ganti pembimbing</option><option value="judul">Ubah judul</option></select></div>
      <div id="ub_pb"><div class="dua"><div class="fld"><label>Pembimbing 1 baru</label><select id="ub_b1">${opsi(pen.p1?.id)}</select></div>
        <div class="fld"><label>Pembimbing 2</label><select id="ub_pb2"><option value="tetap">tetap (${esc(namaPb(pen.p2) === '—' ? 'tidak ada' : namaPb(pen.p2))})</option>
          <option value="ganti">ganti</option><option value="tanpa">tanpa pembimbing 2</option></select></div></div>
        <div class="fld" id="ub_b2_f" hidden><label>Pembimbing 2 baru</label><select id="ub_b2">${opsi()}</select></div></div>
      <div class="fld" id="ub_jd" hidden><label>Judul baru</label><input id="ub_judul" maxlength="300" value="${esc(pen.judul || '')}"></div>
      <div class="fld"><label>Alasan</label><textarea id="ub_alasan" maxlength="600" placeholder="mis. topik bergeser ke ..., atau pembimbing tugas belajar"></textarea></div>
      <p><button type="button" class="b utama" id="ub_kirim">Ajukan</button> <span class="msg" id="ub_msg"></span></p></details>`}
    ${(M.ubah || []).map(u => `<div class="kotak" style="margin-top:8px">${htmlStatus(u)}${htmlRingkas(u)}
      <p>${u.status === 'menunggu' ? `<button type="button" class="b kecil" data-ub-batal="${u.id}">Batalkan</button> ` : ''}
        <button type="button" class="b kecil" data-ub-pdf="${u.id}">Unduh formulir (PDF)</button></p></div>`).join('')}`;
  const $ = id => el.querySelector('#' + id);
  if ($('ub_jenis')) {
    const atur = () => { const j = $('ub_jenis').value; $('ub_pb').hidden = j !== 'pembimbing'; $('ub_jd').hidden = j !== 'judul';
      $('ub_b2_f').hidden = j !== 'pembimbing' || $('ub_pb2').value !== 'ganti'; };
    $('ub_jenis').onchange = atur; $('ub_pb2').onchange = atur; atur();
    $('ub_kirim').onclick = async () => {
      const j = $('ub_jenis').value, m = $('ub_msg');
      const arg = { p_token: token, p_jenis: j, p_alasan: $('ub_alasan').value.trim(), p_judul: j === 'judul' ? $('ub_judul').value.trim() : null,
        p_baru1: j === 'pembimbing' ? $('ub_b1').value || null : null, p_pb2: j === 'pembimbing' ? $('ub_pb2').value : null,
        p_baru2: j === 'pembimbing' && $('ub_pb2').value === 'ganti' ? $('ub_b2').value || null : null };
      if (!confirm(`Ajukan ${j === 'judul' ? 'perubahan judul' : 'penggantian pembimbing'}? Pembimbing dan Koordinator TA akan diminta menyetujui.`)) return;
      $('ub_kirim').disabled = true; m.className = 'msg'; m.textContent = 'Mengirim…';
      const { error: e } = await sb.rpc('ta_ubah_ajukan', arg);
      if (e) { m.className = 'msg buruk'; m.textContent = e.message; $('ub_kirim').disabled = false; return; }
      await pasangUbahMhs(el, sb, token, dosen);
    };
  }
  let D = null;
  el.querySelectorAll('[data-ub-batal]').forEach(b => { b.onclick = async () => {
    if (!confirm('Batalkan formulir ini? Tanda tangan yang sudah diberikan dicabut.')) return;
    b.disabled = true;
    const { error: e } = await sb.rpc('ta_ubah_batal', { p_token: token, p_id: +b.dataset.ubBatal });
    if (e) { alert(e.message); b.disabled = false; return; }
    await pasangUbahMhs(el, sb, token, dosen);
  }; });
  el.querySelectorAll('[data-ub-pdf]').forEach(b => { b.onclick = async () => {
    D ??= await dataSitus(); await unduhPdf(M.ubah.find(u => u.id === +b.dataset.ubPdf), D, b); }; });
}

// ---------- Dosen dan Koordinator TA (pengajuan-mahasiswa.html) ----------
/** koordTA = pengguna Koordinator TA aktif (tombol Sahkan/Ketahui); kosong = bagian tidak tampil. */
export async function pasangUbahDosen(el, sb, saya, koordTA = false){
  const { data, error } = await sb.rpc('ta_ubah_daftar');
  if (error || !Array.isArray(data) || !data.length) { el.innerHTML = ''; return; }
  const buka = data.filter(u => u.status === 'menunggu'), lalu = data.filter(u => u.status !== 'menunggu');
  const kartu = u => {
    const saya1 = (u.ttd || []).find(t => t.peran !== 'koordinator' && t.dosen_id === saya.id && !t.keputusan && !t.terlewati);
    const sah = koordTA && bolehSahkan(u), kata = u.jenis === 'judul' ? 'Ketahui' : 'Sahkan';
    const tunggu7 = koordTA && u.status === 'menunggu' && !sah && !sedangMenunggu(u).some(t => t.peran !== 'pembimbing_lama')
      ? `<p class="ket">Pembimbing lama belum menanggapi; pengesahan tanpa tanda tangannya terbuka ${HARI_LAMA} hari sesudah diajukan.</p>` : '';
    return `<div class="kotak" id="ubah-ta-${u.id}" style="margin-top:8px">${htmlStatus(u)}<div>${esc(u.nama)} (${esc(u.nim)})</div>${htmlRingkas(u)}
      ${saya1 ? `<div class="baris" style="margin-top:6px">${u.jenis === 'judul' ? `<label><input type="radio" name="sk_${u.id}" value="kecil"> perubahan kecil</label>
          <label><input type="radio" name="sk_${u.id}" value="besar"> perubahan besar (seminar proposal diulang)</label>` : ''}
        <button type="button" class="b utama kecil" data-ub-setuju="${u.id}">Setujui (${esc(saya1.label)})</button>
        <button type="button" class="b kecil" data-ub-tolak="${u.id}">Tolak</button></div>` : ''}
      ${sah ? `<div class="baris" style="margin-top:6px"><button type="button" class="b utama kecil" data-ub-sah="${u.id}">${kata} (Koordinator TA)</button>
        <button type="button" class="b kecil" data-ub-sahtolak="${u.id}">Tolak</button></div>` : tunggu7}
      <p><button type="button" class="b kecil" data-ub-pdf="${u.id}">Unduh formulir (PDF)</button> <span class="msg" id="ub_msg_${u.id}"></span></p></div>`;
  };
  el.innerHTML = `<div class="kartu"><h2 id="ubah-ta">Ganti pembimbing dan ubah judul TA</h2>
    <p class="ket">Formulir yang diajukan mahasiswa. Persetujuan = tanda tangan QR Anda di formulir; menolak menutup formulir (alasan wajib).
      Koordinator TA mengesahkan penggantian pembimbing dan mengetahui perubahan judul setelah pembimbing menyetujui.</p>
    ${buka.length ? buka.map(kartu).join('') : '<p class="kosong">Tidak ada formulir yang menunggu.</p>'}
    ${lalu.length ? `<details style="margin-top:8px"><summary>Sudah diputuskan (${lalu.length})</summary>${lalu.map(kartu).join('')}</details>` : ''}</div>`;
  const ulang = () => pasangUbahDosen(el, sb, saya, koordTA);
  const tulis = (id, c, t) => { const m = el.querySelector('#ub_msg_' + id); if (m) { m.className = 'msg ' + c; m.textContent = t; } };
  el.querySelectorAll('[data-ub-setuju]').forEach(b => { b.onclick = async () => {
    const id = +b.dataset.ubSetuju, u = data.find(x => x.id === id), sk = el.querySelector(`input[name="sk_${id}"]:checked`)?.value || null;
    if (u.jenis === 'judul' && !sk) return tulis(id, 'buruk', 'Pilih perubahan kecil atau besar.');
    if (!confirm('Setujui dan bubuhkan tanda tangan QR Anda pada formulir ini?')) return;
    b.disabled = true;
    const { error: e } = await sb.rpc('ta_ubah_putus', { p_id: id, p_setuju: true, p_skala: sk, p_catatan: null });
    if (e) { tulis(id, 'buruk', e.message); b.disabled = false; } else await ulang();
  }; });
  const tolak = (attr, fn) => el.querySelectorAll(`[${attr}]`).forEach(b => { b.onclick = async () => {
    const id = +b.getAttribute(attr), alasan = prompt('Alasan penolakan (dibaca mahasiswa):');
    if (alasan == null) return;
    b.disabled = true;
    const { error: e } = await fn(id, alasan.trim());
    if (e) { tulis(id, 'buruk', e.message); b.disabled = false; } else await ulang();
  }; });
  tolak('data-ub-tolak', (id, c) => sb.rpc('ta_ubah_putus', { p_id: id, p_setuju: false, p_skala: null, p_catatan: c }));
  tolak('data-ub-sahtolak', (id, c) => sb.rpc('ta_ubah_sahkan', { p_id: id, p_setuju: false, p_catatan: c }));
  el.querySelectorAll('[data-ub-sah]').forEach(b => { b.onclick = async () => {
    const id = +b.dataset.ubSah, u = data.find(x => x.id === id);
    const lama = (u.ttd || []).some(t => t.peran === 'pembimbing_lama' && !t.keputusan && !t.terlewati);
    if (!confirm((u.jenis === 'judul' ? 'Ketahui perubahan judul ini? Judul baru langsung berlaku.'
      : 'Sahkan penggantian pembimbing? Pembimbing langsung berganti.') + (lama ? `\n\nPembimbing lama tidak menanggapi ${HARI_LAMA} hari; formulir mencatatnya.` : ''))) return;
    b.disabled = true;
    const { error: e } = await sb.rpc('ta_ubah_sahkan', { p_id: id, p_setuju: true, p_catatan: null });
    if (e) { tulis(id, 'buruk', e.message); b.disabled = false; } else await ulang();
  }; });
  let D = null;
  el.querySelectorAll('[data-ub-pdf]').forEach(b => { b.onclick = async () => {
    D ??= await dataSitus(); await unduhPdf(data.find(u => u.id === +b.dataset.ubPdf), D, b); }; });
  if (location.hash.startsWith('#ubah-ta-')) el.querySelector(location.hash)?.scrollIntoView({ block: 'center' });
}

// ---------- PDF ----------
/** Isi tabel formulir: [[label, isi]]. */
export function barisFormulir(u, D = {}){
  const r = [['Nama mahasiswa', u.nama], ['NIM', u.nim], ['Program studi', [D.prodi, D.institusi].filter(Boolean).join(', ') || '—']];
  if (u.jenis === 'judul') {
    r.push(['Judul lama', u.judul_lama || '—'], ['Judul baru', u.judul_baru || '—'],
      ['Pembimbing', [u.lama1 && `1. ${namaPb(u.lama1)}`, u.lama2 && `2. ${namaPb(u.lama2)}`].filter(Boolean).join('; ')]);
    const sk = (u.ttd || []).filter(t => t.skala).map(t => `${t.label}: ${t.skala}`);
    if (sk.length) r.push(['Penilaian perubahan', sk.join('; ') + ((u.ttd || []).some(t => t.skala === 'besar') ? ' (seminar proposal diulang)' : '')]);
  } else {
    r.push(['Judul TA', u.judul_lama || '—'],
      ['Pembimbing lama', [u.lama1 && `1. ${namaPb(u.lama1)}`, u.lama2 && `2. ${namaPb(u.lama2)}`].filter(Boolean).join('; ') || '—'],
      ['Pembimbing baru', [`1. ${namaPb(u.baru1)}`, u.baru2 ? `2. ${namaPb(u.baru2)}` : u.pb2 === 'tanpa' ? '2. (tanpa pembimbing 2)' : ''].filter(Boolean).join('; ')]);
  }
  r.push(['Alasan', u.alasan], ['Diajukan', tgl(u.dibuat)], ['Status', `${STATUS_UBAH[u.status] || u.status}${u.diputuskan ? `, ${tgl(u.diputuskan)}` : ''}`]);
  return r;
}

/** PDF (Uint8Array). dasar = alamat halaman untuk QR (v.html di situs yang sama). */
export async function buatPdfUbah(u, D, dasar){
  const L = await import(PDFLIB), doc = await L.PDFDocument.create();
  const f = await doc.embedFont(L.StandardFonts.Helvetica), fb = await doc.embedFont(L.StandardFonts.HelveticaBold);
  const LB = 595.28, TG = 841.89, M = 56, W = LB - 2 * M, WL = 140, UK = 10, LH = 13, hitam = L.rgb(0, 0, 0), abu = L.rgb(0.5, 0.5, 0.5);
  let hal = doc.addPage([LB, TG]), y = TG - M;
  const teks = (s, x, yy, o = {}) => hal.drawText(teksAman(s), { x, y: yy, size: o.size || UK, font: o.b ? fb : f, color: hitam });
  const lebar = (s, o = {}) => (o.b ? fb : f).widthOfTextAtSize(teksAman(s), o.size || UK);
  const garis = (x1, y1, x2, y2) => hal.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.6, color: abu });
  const tengah = (s, o) => teks(s, (LB - lebar(s, o)) / 2, y, o);
  y -= 12; tengah(JUDUL_FORMULIR[u.jenis].toUpperCase(), { b: true, size: 12 });
  const sub = [D.prodi && `Program Studi ${D.prodi}`, D.institusi].filter(Boolean).join(', ');
  if (sub) { y -= 15; tengah(sub, { size: 10 }); }
  y -= 18;
  for (const [l, isi] of barisFormulir(u, D)) {
    const ls = bungkus(String(isi ?? '—'), W - WL - 10, s => lebar(s)), h = Math.max(1, ls.length) * LH + 8;
    if (y - h < M + 40) { hal = doc.addPage([LB, TG]); y = TG - M; }
    garis(M, y, M + W, y); garis(M, y - h, M + W, y - h); garis(M, y, M, y - h); garis(M + WL, y, M + WL, y - h); garis(M + W, y, M + W, y - h);
    teks(l, M + 5, y - LH + 1, { b: true });
    ls.forEach((s, i) => teks(s, M + WL + 5, y - (i + 1) * LH + 1));
    y -= h;
  }
  // Kotak tanda tangan: tiga per baris, urut lama -> baru -> koordinator.
  const ttd = u.ttd || [], kol = 3, wk = W / kol, hk = QR_TTD_PT + 62;
  y -= 18;
  if (y - hk < M + 20) { hal = doc.addPage([LB, TG]); y = TG - M; }
  teks('Persetujuan dan pengesahan', M, y, { b: true }); y -= 8;
  for (let i = 0; i < ttd.length; i += kol) {
    if (y - hk < M + 20) { hal = doc.addPage([LB, TG]); y = TG - M; }
    for (const [j, t] of ttd.slice(i, i + kol).entries()) {
      const x = M + j * wk, cx = x + wk / 2;
      const lab = t.label; teks(lab, cx - lebar(lab, { b: true, size: 9 }) / 2, y - 12, { b: true, size: 9 });
      if (t.keputusan === 'setuju' && t.kode) {
        const m = await matriksQR(isiQrTtd(t.kode, dasar), ECC_QR_TTD);
        gambarQR(hal, m, cx - QR_TTD_PT / 2, y - 18 - QR_TTD_PT, QR_TTD_PT, L.rgb);
      }
      const nama = t.nama || (t.peran === 'koordinator' ? 'Koordinator TA' : '—');
      bungkus(nama, wk - 8, s => lebar(s, { size: 9 })).slice(0, 2).forEach((s, n) => teks(s, cx - lebar(s, { size: 9 }) / 2, y - 30 - QR_TTD_PT - n * 11, { size: 9 }));
      bungkus(teksTtd(t, u), wk - 8, s => lebar(s, { size: 7 })).slice(0, 3).forEach((s, n) => teks(s, cx - lebar(s, { size: 7 }) / 2, y - 52 - QR_TTD_PT - n * 9, { size: 7 }));
    }
    y -= hk + 10;
  }
  y -= 4;
  const cat = 'Tanda tangan elektronik: pindai QR untuk memeriksa nama penanda tangan dan tanggalnya. Formulir ini dicetak dari situs prodi.';
  for (const s of bungkus(cat, W, x => lebar(x, { size: 8 }))) { if (y - 10 < M) { hal = doc.addPage([LB, TG]); y = TG - M; } y -= 10; teks(s, M, y, { size: 8 }); }
  const kodeKaki = ttd.find(t => t.peran === 'koordinator' && t.kode)?.kode || ttd.find(t => t.kode)?.kode;
  await bubuhkanKaki(doc, L, (i, n) => (kodeKaki ? teksKaki(kodeKaki, i, n) : `Formulir #${u.id} · hal. ${i}/${n}`));
  return doc.save();
}
