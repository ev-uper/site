// Penguji dan jadwal seminar/sidang TA (249, pemilik 2026-12-03): Koordinator TA menetapkan dua penguji (penguji 1 = ketua sidang
// pada sidang akhir), lalu admin prodi mengisi tanggal, jam, dan ruang. Formulir dan tombolnya dipakai pengajuan-mahasiswa.html
// dan mahasiswa-ta.html. Pemeriksaan jadwal dosen (pemilik 2026-11-22/12-02) dipindah dari pengajuan-mahasiswa.html; pesertanya
// pembimbing + penguji yang sudah ditetapkan.
import { usulPenguji, bebanUji, tsDari, saranPengujiLuar, dtpsYa } from './usulan-penguji.js?v=2227a6e6';
import { usulanWaktu } from './cari-waktu.js?v=35fd65b4';
import { bacaJam, formatJam, sibukSidang, gabungSibuk, periksaWaktu, belumIsiBerhalangan } from './jadwal-sidang.js?v=9df2969a';
import { semesterKini } from './evaluasi-pembelajaran.js?v=31901a2f';
import { TAHAP_TA, daftarPenguji, labelPenguji, appsScript, teksKabarMhs } from './pengajuan-mhs.js?v=a1351d4d';
import { HARI_KOORDINASI, hariKerjaBerikut, luangDosen, teksKoordinasi } from './ta-koordinasi.js?v=3356cee3';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LUAR = '__luar';
const namaTahap = t => ((TAHAP_TA.find(x => x[0] === t) || [, 'seminar/sidang'])[1]);

/**
 * ctx = { sb, cari(id) -> pengajuan {id, data, pembimbing_id, ta_penguji, ta_penguji_luar}, jadwalDari(id) -> baris jadwal_ta atau null,
 *   dosen() -> dosen aktif [{id, nidn, nama, dtps}], calon() -> calon penguji (calonTA), semuaJadwal() -> jadwal_ta, model() -> mesin
 *   Cari pembimbing (boleh null), sebelumJadwal?(id) (mis. catat cek kemiripan), kabari(id) -> Promise<teks>, selesai(id, teks) -> Promise }
 */
export function isiTA(ctx){
  const $ = id => document.getElementById(id);
  const DOSEN = () => ctx.dosen() || [];
  const nmNidn = n => DOSEN().find(d => d.nidn === n)?.nama || n;
  const pbIds = p => [p.pembimbing_id, p.data?.pembimbing_2].filter(Boolean);
  const pengujiOf = (p, j) => (p.ta_penguji?.length || p.ta_penguji_luar) ? { uji: p.ta_penguji || [], luar: p.ta_penguji_luar }
    : { uji: j?.penguji || [], luar: j?.penguji_luar || null };
  const tulis = (el, kelas, teks) => { const m = $(el); if (m) { m.className = 'msg ' + kelas; m.textContent = teks; } };
  const tokenSaya = async () => (await ctx.sb.auth.getSession()).data.session?.access_token;

  // ---------- Penguji (Koordinator TA) ----------
  function htmlUsulan(p){
    const kecuali = new Set(DOSEN().filter(x => pbIds(p).includes(x.id)).map(x => x.nidn));
    const ts = tsDari(new Date().toISOString().slice(0, 10));
    const xs = usulPenguji(p.data?.judul, ctx.model(), (ctx.calon() || []).filter(dtpsYa), { kecuali, beban: bebanUji(ctx.semuaJadwal() || [], ts) });
    if (!xs.length) return `<p class="ket">Usulan penguji: ${ctx.model() ? 'tidak ada dosen yang cocok dengan judul ini; pilih manual.' : 'data keahlian belum termuat.'}</p>`;
    const JN = { topik: 'topik keahlian', bidang: 'bidang', publikasi: 'publikasi', kegiatan: 'penelitian/PkM' };
    return `<div class="usulan"><div class="ket" style="margin-top:6px">Usulan penguji (cocok dengan judul; beban menguji TS ${ts - 1}/${ts}):</div>
      <ol>${xs.map(x => `<li><b>${esc(x.nama)}</b> <span class="ket">· beban ${x.beban}${x.alasan?.length ? ' · ' + esc(x.alasan.slice(0, 2)
        .map(a => `${JN[a.jenis] || a.jenis}: ${String(a.label).slice(0, 70)}`).join('; ')) : ''}</span></li>`).join('')}</ol>
      <button class="b" type="button" data-tp-usul="${p.id}" data-nidn="${esc(xs.slice(0, 2).map(x => x.nidn).join(','))}">Pakai ${Math.min(2, xs.length)} usulan teratas</button></div>`;
  }

  function htmlPenguji(p, { judul = null } = {}){
    const id = p.id, t = p.data?.tahap_ta, pb = pbIds(p), ts = tsDari(new Date().toISOString().slice(0, 10));
    const beban = bebanUji(ctx.semuaJadwal() || [], ts);
    const calon = (ctx.calon() || []).filter(x => dtpsYa(x) && !pb.includes(x.id));
    const [u1, u2] = p.ta_penguji || [], luar = p.ta_penguji_luar || '';
    const opsi = pilih => `<option value="">— pilih dosen DTPS —</option>${calon.map(x => `<option value="${esc(x.nidn)}"${x.nidn === pilih ? ' selected' : ''}>${esc(x.nama)}`
      + ` (menguji ${beban.get(x.nidn) || 0})</option>`).join('')}`;
    const saran = saranPengujiLuar(DOSEN(), ctx.semuaJadwal() || []);
    return `<div class="jadwal-form"><b>${esc(judul || (p.ta_penguji?.length ? 'Ubah penguji ' : 'Penguji ') + namaTahap(t).toLowerCase())}</b>
      <span class="ket">(Koordinator TA)</span>
      ${htmlUsulan(p)}
      <div class="baris"><label>${esc(labelPenguji(t, 0))} <select id="tp1_${id}">${opsi(u1)}</select></label></div>
      <div class="baris"><label>${esc(labelPenguji(t, 1))} <select id="tp2_${id}" data-tp-dua="${id}">${opsi(u2)}
          <option value="${LUAR}"${!u2 && luar ? ' selected' : ''}>Dari luar prodi (ketik nama)</option></select></label>
        <label id="tplb_${id}"${!u2 && luar ? '' : ' hidden'}>Nama, instansi <input id="tpl_${id}" list="tpls_${id}" size="34" maxlength="300"
          autocomplete="off" value="${esc(!u2 ? luar : '')}"></label><datalist id="tpls_${id}">${saran.map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div class="baris"><button class="b utama" type="button" data-tp-simpan="${id}">Simpan penguji</button><span class="msg" id="tpm_${id}" role="status"></span></div>
      <p class="ket">Dua penguji wajib; pembimbing tidak bisa menguji mahasiswanya sendiri. ${t === 'sidang_akhir' ? 'Pada sidang akhir penguji 1 menjadi ketua sidang. ' : ''}
        Setelah penguji disimpan, admin prodi mengisi jadwal dan ruang.</p></div>`;
  }

  async function simpanPenguji(id, b){
    const v1 = $('tp1_' + id).value, v2 = $('tp2_' + id).value, luar = ($('tpl_' + id)?.value || '').trim();
    if (!v1) return tulis('tpm_' + id, 'buruk', 'Pilih penguji 1.');
    if (!v2 || (v2 === LUAR && luar.length < 3)) return tulis('tpm_' + id, 'buruk', v2 === LUAR ? 'Ketik nama penguji 2 dari luar prodi.' : 'Pilih penguji 2.');
    if (v1 === v2) return tulis('tpm_' + id, 'buruk', 'Penguji 1 dan penguji 2 harus berbeda.');
    b.disabled = true;
    const { error } = await ctx.sb.rpc('ta_tetapkan_penguji', { p_id: id, p_penguji_1: v1, p_penguji_2: v2 === LUAR ? null : v2,
      p_penguji_2_luar: v2 === LUAR ? luar : null });
    if (error) { b.disabled = false; return tulis('tpm_' + id, 'buruk', /ta_tetapkan_penguji/.test(error.message) ? 'Patch 249 belum dijalankan.' : error.message); }
    // 251: mahasiswa dikabari penguji yang ditetapkan (gagal kirim tidak membatalkan penyimpanan).
    let kabar = '';
    try { kabar = teksKabarMhs(await appsScript({ kind: 'mhs_kabari', token: await tokenSaya(), pengajuan_id: id, catatan: '', peristiwa: 'penguji' })); }
    catch (e) { kabar = ' Email ke mahasiswa gagal (' + e.message + ').'; }
    await ctx.selesai(id, 'Penguji disimpan; admin prodi bisa mengisi jadwal.' + kabar);
  }

  // ---------- Jadwal dan ruang (admin prodi; Koordinator TA juga boleh) ----------
  function htmlJadwal(p, { judul = null } = {}){
    const id = p.id, t = p.data?.tahap_ta, j = ctx.jadwalDari(id), pj = pengujiOf(p, j);
    const uji = daftarPenguji(t, pj.uji, pj.luar, nmNidn);
    return `<div class="jadwal-form"><b>${esc(judul || (j ? 'Ubah jadwal ' : 'Jadwal ') + namaTahap(t).toLowerCase())}</b> <span class="ket">(admin prodi)</span>
      <div class="ket" style="margin:4px 0">${uji.length ? uji.map(x => `${esc(x.label)}: <b>${esc(x.nama)}</b>`).join(' · ') : 'Penguji belum ditetapkan.'}</div>
      <div class="baris"><label>Tanggal <input type="date" id="jt_${id}" value="${esc(j?.tanggal || '')}"></label>
        <label>Jam <input id="jj_${id}" placeholder="09.00–10.30" size="12" value="${esc(j?.jam || '')}"></label>
        <label>Ruang <input id="jr_${id}" size="14" maxlength="120" value="${esc(j?.ruang || '')}"></label>
        <label>Tautan daring <input id="jd_${id}" type="url" placeholder="https://… (bila daring)" size="24" value="${esc(j?.tautan_daring || '')}"></label></div>
      <div class="baris"><label>Durasi <input type="number" id="jdur_${id}" value="90" min="30" max="300" step="15" style="width:70px"> menit</label>
        <button class="b" type="button" data-jd-cek="${id}">Periksa jadwal dosen</button>
        <span class="ket">pembimbing + penguji: berhalangan, mengajar, rapat, dan sidang TA lain; plus usulan jam kosong 14 hari</span></div>
      <div id="jcek_${id}"></div>
      ${uji.length >= 2 ? `<div class="baris"><button class="b" type="button" data-jd-koor="${id}">Email koordinasi ke mahasiswa</button>
        <span class="ket">waktu luang pembimbing dan penguji ${HARI_KOORDINASI} hari kerja ke depan; tembusan ke dosen</span></div>
      <div id="jko_${id}"></div>` : ''}
      <div class="baris"><button class="b utama" type="button" data-jd-simpan="${id}">${j ? 'Simpan perubahan jadwal' : 'Jadwalkan'}</button>
        <span class="msg" id="jdm_${id}" role="status"></span></div>
      <p class="ket">Isi ruang, atau tautan daring bila daring. Saat disimpan, jadwal dosen pada tanggal dan jam itu diperiksa otomatis; bentrok
        atau dosen yang belum mengisi jadwal berhalangan hanya diberi peringatan. ${j ? 'Mahasiswa dikabari perubahan jadwal lewat email.'
        : 'Jadwalkan = pengajuan disetujui; mahasiswa dikabari lewat email lalu menginput ke SIUP. Jadwal tampil di Layanan mahasiswa.'}</p></div>`;
  }

  const pesertaDari = id => {
    const p = ctx.cari(id), pj = pengujiOf(p, ctx.jadwalDari(id));
    const uji = pj.uji.map(n => DOSEN().find(d => d.nidn === n)?.id).filter(Boolean);
    return [...new Set([...pbIds(p), ...uji])];
  };
  let SLOT = null;
  async function siapkanSlot(){
    if (SLOT) return SLOT;
    const [s, h] = await Promise.all([ctx.sb.from('jadwal_slot').select('id,mulai,selesai').eq('aktif', true).order('mulai'), ctx.sb.from('jadwal_hari').select('hari')]);
    SLOT = { slot: s.data || [], hari: (h.data || []).map(x => +x.hari) };
    return SLOT;
  }
  const tglPanjang = t => new Date(t + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  async function periksaJadwalDosen(id, b){
    const el = $('jcek_' + id), peserta = pesertaDari(id), namaD = x => DOSEN().find(d => d.id === x)?.nama || '?';
    const durasi = Math.min(300, Math.max(30, +$('jdur_' + id).value || 90));
    const hariIni = new Date().toISOString().slice(0, 10), dari = $('jt_' + id).value && $('jt_' + id).value >= hariIni ? $('jt_' + id).value : hariIni;
    const sampai = new Date(Date.parse(dari + 'T00:00:00Z') + 13 * 864e5).toISOString().slice(0, 10);
    if (!peserta.length) { el.innerHTML = '<p class="pesan buruk">Belum ada pembimbing atau penguji.</p>'; return; }
    b.disabled = true; el.innerHTML = '<p class="ket">Memeriksa…</p>';
    try {
      const S = await siapkanSlot();
      if (!S.slot.length) throw new Error('Slot jam kuliah belum diatur (Jadwal berhalangan, admin).');
      const { data, error } = await ctx.sb.rpc('cari_waktu_rapat', { p_peserta: peserta, p_dari: dari, p_sampai: sampai });
      if (error) throw error;
      const tanggal = [];
      for (let t = Date.parse(dari + 'T00:00:00Z'); t <= Date.parse(sampai + 'T00:00:00Z'); t += 864e5) {
        const d = new Date(t), h = d.getUTCDay() || 7;
        if (!S.hari.length || S.hari.includes(h)) tanggal.push(d.toISOString().slice(0, 10));
      }
      const semua = ctx.semuaJadwal() || [];
      const sid = sibukSidang({ jadwal: semua, slot: S.slot, dosen: DOSEN(), tanggal, kecuali: id, durasi });
      const sibuk = gabungSibuk(data.sibuk || [], data.nama ? sid : []);
      const k = new Date(), kini = { tanggal: hariIni, menit: k.getHours() * 60 + k.getMinutes() };
      const u = usulanWaktu({ tanggal, slot: S.slot, sibuk, durasi, kini, maks: 6 });
      let html = '';
      const w = $('jt_' + id).value ? bacaJam($('jj_' + id).value, durasi) : null;
      if (w) {
        const r = periksaWaktu({ tanggal: $('jt_' + id).value, mulai: w.mulai, selesai: w.selesai, slot: S.slot, sibukRapat: data.sibuk || [],
          jadwal: data.nama ? semua : [], dosen: DOSEN(), peserta, kecuali: id, nama: namaD, durasi });
        const waktu = `${tglPanjang($('jt_' + id).value)}, ${formatJam(w.mulai, w.selesai)}`;
        html += r.bentrok.length || r.tanpaNama
          ? `<div class="pesan buruk"><b>Bentrok pada ${esc(waktu)}:</b><ul>${r.bentrok.map(x => `<li>${esc(x.nama)}: ${esc(x.sebab.join('; '))}</li>`).join('')}`
            + `${r.tanpaNama ? `<li>${r.tanpaNama} dosen tidak bisa</li>` : ''}</ul></div>`
          : `<p class="pesan ok">Semua ${peserta.length} dosen bisa pada ${esc(waktu)}.</p>`;
        html += r.tidakTerbaca.map(x => `<p class="ket">${esc(x)}</p>`).join('');
      } else if ($('jt_' + id).value && $('jj_' + id).value) html += '<p class="ket">Jam belum terbaca; tulis seperti 09.00–10.30.</p>';
      const jm = x => x.replace(':', '.');
      html += u.length ? `<div class="ket" style="margin-top:6px">Usulan jam (${durasi} menit) untuk ${peserta.length} dosen, ${esc(tglPanjang(dari))} s.d. ${esc(tglPanjang(sampai))}:</div><ul>`
        + u.map(x => `<li>${esc(tglPanjang(x.tanggal))}, ${esc(jm(x.mulai))}–${esc(jm(x.selesai))} · `
          + (x.n ? `<span class="buruk">${x.dosen ? 'tidak bisa: ' + esc(x.dosen.map(namaD).join(', ')) : x.n + ' dosen tidak bisa'}</span>` : '<b>semua bisa</b>')
          + ` <button class="b" type="button" data-pakai="${id}" data-t="${x.tanggal}" data-j="${jm(x.mulai)}–${jm(x.selesai)}">Pakai</button></li>`).join('') + '</ul>'
        : '<p class="ket">Tidak ada jam kuliah yang cukup panjang dalam 14 hari itu.</p>';
      if (!data.nama) html += '<p class="ket">Nama dosen yang tidak bisa dan sidang TA lain hanya terlihat oleh pengatur jadwal (admin, Kaprodi, koordinator TA/KP).</p>';
      el.innerHTML = html;
      el.querySelectorAll('[data-pakai]').forEach(x => { x.onclick = () => { $('jt_' + id).value = x.dataset.t; $('jj_' + id).value = x.dataset.j; periksaJadwalDosen(id, b); }; });
    } catch (e) { el.innerHTML = `<p class="pesan buruk">${esc(/cari_waktu_rapat/.test(e.message || '') ? 'Fungsi Cari waktu belum ada (patch 138).' : (e.message || String(e)))}</p>`; }
    b.disabled = false;
  }

  // Dosen yang belum mengisi jadwal berhalangan semester tanggal itu (isian dosen lain hanya terbaca pengatur jadwal). -> [id]
  async function belumBerhalangan(peserta, tanggal){
    const sem = semesterKini(new Date(tanggal + 'T00:00:00'));
    const [mg, tg, rt, kf] = await Promise.all([
      ctx.sb.from('dosen_berhalangan').select('dosen_id,tahun_akademik,semester').in('dosen_id', peserta).eq('tahun_akademik', sem.ta).eq('semester', sem.sm).limit(1000),
      ctx.sb.from('dosen_berhalangan_tgl').select('dosen_id,tanggal').in('dosen_id', peserta).eq('tanggal', tanggal),
      ctx.sb.from('dosen_berhalangan_rentang').select('dosen_id,mulai,selesai').in('dosen_id', peserta).lte('mulai', tanggal).gte('selesai', tanggal),
      ctx.sb.from('berhalangan_konfirmasi').select('dosen_id,tahun_akademik,semester').in('dosen_id', peserta).eq('tahun_akademik', sem.ta).eq('semester', sem.sm)]);
    return { sem, belum: belumIsiBerhalangan({ peserta, tanggal, ta: sem.ta, sm: sem.sm, mingguan: mg.data || [], tanggalan: tg.data || [],
      rentang: rt.data || [], konfirmasi: kf.error ? [] : kf.data || [] }) };
  }

  // ---------- Email koordinasi (251, pemilik 2026-12-03): Koordinator TA atau admin -> mahasiswa, tembusan ke dosen ----------
  // Panel tersendiri untuk tombol di Daftar mahasiswa TA (pemilik 2026-12-03): tanpa isian jadwal; id elemen sama dengan htmlJadwal.
  function htmlKoordinasi(p, { judul = null } = {}){
    const id = p.id, t = p.data?.tahap_ta, pj = pengujiOf(p, ctx.jadwalDari(id));
    const uji = daftarPenguji(t, pj.uji, pj.luar, nmNidn);
    return `<div class="jadwal-form"><b>${esc(judul || 'Email koordinasi jadwal — ' + p.nama)}</b> <span class="ket">(Koordinator TA atau admin prodi)</span>
      <div class="ket" style="margin:4px 0">${uji.map(x => `${esc(x.label)}: <b>${esc(x.nama)}</b>`).join(' · ')}</div>
      <div class="baris"><label>Durasi <input type="number" id="jdur_${id}" value="90" min="30" max="300" step="15" style="width:70px"> menit</label>
        <button class="b" type="button" data-jd-koor="${id}">Hitung ulang waktu luang</button>
        <span class="ket">pembimbing dan penguji, ${HARI_KOORDINASI} hari kerja ke depan; email ke mahasiswa, tembusan ke dosen</span></div>
      <div id="jko_${id}"></div></div>`;
  }

  async function siapkanKoordinasi(id, b){
    const el = $('jko_' + id), p = ctx.cari(id), t = p.data?.tahap_ta, pj = pengujiOf(p, ctx.jadwalDari(id));
    const durasi = Math.min(300, Math.max(30, +$('jdur_' + id).value || 90));
    const dosen = [
      ...[[p.pembimbing_id, 'Pembimbing 1'], [p.data?.pembimbing_2, 'Pembimbing 2']].filter(([x]) => x)
        .map(([x, peran]) => ({ id: x, nama: DOSEN().find(d => d.id === x)?.nama || '?', peran })),
      ...pj.uji.map((n, i) => ({ id: DOSEN().find(d => d.nidn === n)?.id, nama: nmNidn(n), peran: labelPenguji(t, i) })).filter(x => x.id)];
    const luar = [...(p.data?.pembimbing_2_lain ? [`${p.data.pembimbing_2_lain} (Pembimbing 2)`] : []),
      ...(pj.luar ? [`${pj.luar} (${labelPenguji(t, pj.uji.length)})`] : [])];
    b.disabled = true; el.innerHTML = '<p class="ket">Menghitung waktu luang…</p>';
    try {
      const S = await siapkanSlot();
      if (!S.slot.length) throw new Error('Slot jam kuliah belum diatur (Jadwal berhalangan, admin).');
      const tanggal = hariKerjaBerikut(new Date().toISOString().slice(0, 10), HARI_KOORDINASI, S.hari);
      const peserta = dosen.map(d => d.id);
      const { data, error } = await ctx.sb.rpc('cari_waktu_rapat', { p_peserta: peserta, p_dari: tanggal[0], p_sampai: tanggal.at(-1) });
      if (error) throw error;
      if (!data.nama) throw new Error('Waktu luang per dosen hanya terlihat oleh pengatur jadwal (admin, Koordinator TA).');
      const sid = sibukSidang({ jadwal: ctx.semuaJadwal() || [], slot: S.slot, dosen: DOSEN(), tanggal, kecuali: id, durasi });
      const sibuk = gabungSibuk(data.sibuk || [], sid);
      const bersama = usulanWaktu({ tanggal, slot: S.slot, sibuk, durasi, maks: 40 }).filter(u => !u.n);
      const luang = new Map(dosen.map(d => [d.id, luangDosen({ tanggal, slot: S.slot, sibuk, dosenId: d.id })]));
      const { belum } = await belumBerhalangan(peserta, tanggal[0]);
      const susun = catatan => teksKoordinasi({ p: { nama: p.nama, tahap: namaTahap(t), judul: p.data?.judul }, dosen, luar, tanggal, bersama,
        luang, durasi, belum: belum.map(x => dosen.find(d => d.id === x)?.nama || '?'), catatan });
      el.innerHTML = `<div class="jadwal-form"><b>Pratinjau email ke ${esc(p.nama)}</b>
        <span class="ket">(tembusan: ${esc(dosen.map(d => d.nama).join(', '))}${luar.length ? '; dosen luar prodi tidak ditembuskan' : ''})</span>
        <pre id="jkp_${id}" style="white-space:pre-wrap;max-height:320px;overflow:auto;font-size:13px">${esc(susun(''))}</pre>
        <label>Catatan tambahan <span class="ket">(opsional)</span><textarea id="jkc_${id}" rows="2" maxlength="1000" style="width:100%"></textarea></label>
        <div class="baris"><button class="b utama" type="button" data-jk-kirim="${id}">Kirim email</button>
          <button class="b" type="button" data-jk-batal="${id}">Batal</button><span class="msg" id="jkm_${id}" role="status"></span></div></div>`;
      $('jkc_' + id).oninput = () => { $('jkp_' + id).textContent = susun($('jkc_' + id).value); };
      el.querySelector('[data-jk-batal]').onclick = () => { el.innerHTML = ''; };
      el.querySelector('[data-jk-kirim]').onclick = async e => {
        const k = e.target; k.disabled = true; tulis('jkm_' + id, '', 'Mengirim…');
        try {
          const r = await appsScript({ kind: 'ta_koordinasi', token: await tokenSaya(), pengajuan_id: id, isi: susun($('jkc_' + id).value) });
          tulis('jkm_' + id, 'ok', `Terkirim ke mahasiswa${r.tembusan ? `, tembusan ke ${r.tembusan} dosen` : ''}.`);
        } catch (x) { k.disabled = false; tulis('jkm_' + id, 'buruk', /ta_koordinasi/.test(x.message) ? 'Patch 251 atau Apps Script belum diperbarui.' : x.message); }
      };
    } catch (e) { el.innerHTML = `<p class="pesan buruk">${esc(/cari_waktu_rapat/.test(e.message || '') ? 'Fungsi Cari waktu belum ada (patch 138).' : (e.message || String(e)))}</p>`; }
    b.disabled = false;
  }

  // Peringatan sebelum menyimpan (pemilik 2026-12-02): bentrok pada tanggal+jam dan dosen yang belum mengisi jadwal berhalangan.
  async function peringatanJadwal(id){
    const tanggal = ($('jt_' + id).value || '').trim(), peserta = pesertaDari(id), namaD = x => DOSEN().find(d => d.id === x)?.nama || '?';
    const durasi = Math.min(300, Math.max(30, +$('jdur_' + id).value || 90));
    const out = [];
    try {
      const S = await siapkanSlot();
      const { data, error } = await ctx.sb.rpc('cari_waktu_rapat', { p_peserta: peserta, p_dari: tanggal, p_sampai: tanggal });
      if (error) throw error;
      const w = bacaJam($('jj_' + id).value, durasi);
      if (!w) out.push('Jam belum terbaca (tulis seperti 09.00–10.30), jadi bentrok jam tidak diperiksa.');
      else {
        const r = periksaWaktu({ tanggal, mulai: w.mulai, selesai: w.selesai, slot: S.slot, sibukRapat: data.sibuk || [],
          jadwal: data.nama ? ctx.semuaJadwal() || [] : [], dosen: DOSEN(), peserta, kecuali: id, nama: namaD, durasi });
        r.bentrok.forEach(x => out.push(`${x.nama}: ${x.sebab.join('; ')}`));
        if (r.tanpaNama) out.push(`${r.tanpaNama} dosen berhalangan pada jam itu`);
      }
      if (data.nama) {   // isian dosen lain hanya terbaca pengatur jadwal
        const { sem, belum } = await belumBerhalangan(peserta, tanggal);
        if (belum.length) out.push(`Belum mengisi jadwal berhalangan ${sem.sm} ${sem.ta}: ${belum.map(namaD).join(', ')} (bentrok tidak bisa dipastikan)`);
      }
    } catch (e) { out.push('Jadwal dosen tidak bisa diperiksa: ' + (e.message || String(e))); }
    return out;
  }

  async function jadwalkan(id, b, paksa = false){
    const v = k => ($(k + id)?.value || '').trim(), el = $('jcek_' + id);
    if (!v('jt_')) return tulis('jdm_' + id, 'buruk', 'Isi tanggal.');
    if (!v('jr_') && !v('jd_')) return tulis('jdm_' + id, 'buruk', 'Isi ruang, atau tautan daring bila daring.');
    if (v('jd_') && !/^https:\/\/\S+$/i.test(v('jd_'))) return tulis('jdm_' + id, 'buruk', 'Tautan daring harus diawali https://');
    b.disabled = true;
    tulis('jdm_' + id, '', '');   // pesan galat isian sebelumnya tidak tertinggal
    if (!paksa) {
      el.innerHTML = '<p class="ket">Memeriksa jadwal dosen…</p>';
      const pr = await peringatanJadwal(id);
      if (pr.length) {
        el.innerHTML = `<div class="pesan buruk"><b>Peringatan jadwal:</b><ul>${pr.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
          Jadwal tetap bisa ditetapkan; pastikan langsung ke dosen yang bersangkutan.
          <div style="margin-top:6px"><button class="b utama" type="button" data-paksa="${id}">Tetap simpan</button>
          <button class="b" type="button" data-ubahjadwal="${id}">Ubah jadwal dulu</button></div></div>`;
        el.querySelector('[data-paksa]').onclick = e => jadwalkan(id, e.target, true);
        el.querySelector('[data-ubahjadwal]').onclick = () => { el.innerHTML = ''; $('jt_' + id).focus(); };
        b.disabled = false;
        return;
      }
      el.innerHTML = '';
    }
    try {
      if (ctx.sebelumJadwal) await ctx.sebelumJadwal(id);
      const ubah = !!ctx.jadwalDari(id);
      const { error } = await ctx.sb.rpc('pengajuan_jadwalkan', { p_id: id, p_tanggal: v('jt_'), p_jam: v('jj_'), p_ruang: v('jr_') || null,
        p_tautan: v('jd_') || null });
      if (error) throw new Error(error.message);
      const kabar = await ctx.kabari(id);
      await ctx.selesai(id, `${ubah ? 'Jadwal diubah' : 'Terjadwal'}.${kabar}`);
    } catch (e) { tulis('jdm_' + id, 'buruk', e.message); b.disabled = false; }
  }

  function pasang(root = document){
    root.querySelectorAll('[data-tp-simpan]').forEach(b => { b.onclick = () => simpanPenguji(+b.dataset.tpSimpan, b); });
    root.querySelectorAll('[data-tp-dua]').forEach(s => { s.onchange = () => { $('tplb_' + s.dataset.tpDua).hidden = s.value !== LUAR; }; });
    root.querySelectorAll('[data-tp-usul]').forEach(b => { b.onclick = () => {
      const [a, c] = b.dataset.nidn.split(','), id = b.dataset.tpUsul;
      if (a) $('tp1_' + id).value = a;
      if (c) { $('tp2_' + id).value = c; $('tplb_' + id).hidden = true; }
    }; });
    root.querySelectorAll('[data-jd-cek]').forEach(b => { b.onclick = () => periksaJadwalDosen(+b.dataset.jdCek, b); });
    root.querySelectorAll('[data-jd-simpan]').forEach(b => { b.onclick = () => jadwalkan(+b.dataset.jdSimpan, b); });
    root.querySelectorAll('[data-jd-koor]').forEach(b => { b.onclick = () => siapkanKoordinasi(+b.dataset.jdKoor, b); });
  }

  return { htmlPenguji, htmlJadwal, htmlKoordinasi, pasang };
}
