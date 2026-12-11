// Laporan akhir semester pembelajaran (Word) dari Pantauan semester (pemilik 2026-11-29, "kerjakan nomor 3"): dokumen SPMI tiap
// semester, ditandatangani Kaprodi. Isi: identitas, ringkasan, pelaksanaan per kelas (pantauan-semester.js), evaluasi pembelajaran
// (evaluasi-pembelajaran.js: EDOM, refleksi, tindak lanjut), CPL belum tercapai per MK (ringkasan nilai CPL), dan tindak lanjut.
// Fungsi murni kecuali buatLaporanSemester (JSZip).
import { para, run, teks, tabel, buatDocx, gambar } from './docx-dasar.js?v=d9254d42';
import { tglPanjang, PENANDATANGAN } from './surat.js?v=93f3901e';
import { rekapSemester, statusEvaluasi, cplPerMK, angka, RPS, AMBANG_BAWAAN } from './evaluasi-pembelajaran.js?v=31901a2f';
import { ringkasPantauan, LABEL_JURNAL, LABEL_NILAI, teksJurnal, akhirMasa } from './pantauan-semester.js?v=3e2ee689';
import { JENIS } from './pengajuan-mhs.js?v=a1351d4d';

const atas = s => String(s ?? '').trim().toUpperCase();
const dari = (a, b) => `${a} dari ${b}`;
const LABEL_RPS_SESUAI = Object.fromEntries(RPS);
const LABEL_TL = { tidak_perlu: 'tidak perlu', belum: 'belum ada', proses: 'dalam proses', selesai: 'selesai' };

// Bimbingan TA/KP dan nilai layanan (pemilik 2026-11-29, "4 lalu 2"). Semester sebuah tanggal sama dengan semester_tanggal() di SQL:
// Ganjil September-Februari, Genap Maret-Agustus; cap waktu dibaca dalam WIB.
export function semesterDari(ts){
  const t = Date.parse(ts); if (Number.isNaN(t)) return null;
  const d = new Date(t + 7 * 3600e3), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
  return m >= 9 ? { ta: `${y}/${y + 1}`, sm: 'Ganjil' } : m <= 2 ? { ta: `${y - 1}/${y}`, sm: 'Ganjil' } : { ta: `${y - 1}/${y}`, sm: 'Genap' };
}
/** Nilai layanan (layanan_nilai, patch 194) yang diberikan pada semester itu, per jenis layanan: [{jenis, label, n, rerata}]. Tanpa komentar. */
export function rekapLayanan(rows, ta, sm){
  const per = new Map();
  for (const r of rows || []) {
    const s = semesterDari(r.dinilai); if (!s || s.ta !== ta || s.sm !== sm || !(r.skor >= 1 && r.skor <= 5)) continue;
    const x = per.get(r.jenis) || { jenis: r.jenis, label: JENIS[r.jenis]?.label || r.jenis, n: 0, jumlah: 0 };
    x.n++; x.jumlah += r.skor; per.set(r.jenis, x);
  }
  return [...per.values()].map(({ jumlah, ...x }) => ({ ...x, rerata: Math.round(jumlah / x.n * 100) / 100 }))
    .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'id'));
}
const NAMA_TAHAP_TA = [['seminar_proposal', 'Seminar proposal'], ['seminar_kemajuan', 'Seminar kemajuan'], ['sidang_akhir', 'Sidang akhir']];

/**
 * Bahan laporan (tanpa XML, untuk uji dan tampilan). o = { ta, sm, pantauan: hasil pantauanSemester, evaluasi: evaluasi_mk semester
 * itu, tindak: evaluasi_tindak, ringkasanCpl: cpl_ringkasan.data terbaru, ambang, namaDosen: id -> nama }.
 */
export function bahanLaporan(o){
  const baris = o.pantauan?.baris || [];
  const ambang = o.ambang ?? AMBANG_BAWAAN;
  const ev = (o.evaluasi || []).filter(e => e.tahun_akademik === o.ta && e.semester === o.sm);
  const tindakPer = new Map();
  for (const t of o.tindak || []) { if (!tindakPer.has(t.evaluasi_id)) tindakPer.set(t.evaluasi_id, []); tindakPer.get(t.evaluasi_id).push(t); }
  const cpl = cplPerMK(o.ringkasanCpl, o.ta, o.sm);
  const rekap = rekapSemester(ev, cpl, ambang, tindakPer);
  const nama = o.namaDosen || (id => id);
  const evaluasi = ev.map(e => ({ e, nama: nama(e.dosen_id), s: statusEvaluasi(e, cpl.get(atas(e.kode_mk)), ambang, tindakPer.get(e.id) || []) }))
    .sort((a, b) => atas(a.e.kode_mk).localeCompare(atas(b.e.kode_mk)) || String(a.nama).localeCompare(String(b.nama), 'id'));
  const cplBelum = [...cpl.entries()].filter(([, x]) => x.belum.length).map(([kode, x]) => ({ kode, belum: x.belum }))
    .sort((a, b) => a.kode.localeCompare(b.kode));
  const tindakLanjut = [
    ...baris.filter(b => b.perhatian.length).map(b => [`${b.kode_mk} ${b.nama_mk} kelas ${b.kelas}`.replace(/\s+/g, ' '), b.perhatian.join('; ')]),
    ...evaluasi.filter(x => x.s.tl === 'belum').map(x => [`${x.e.kode_mk} ${x.e.nama_mk || ''} (${x.nama})`.replace(/\s+/g, ' '),
      `evaluasi perlu tindak lanjut: ${x.s.alasan.join('; ')}`])];
  return { ringkas: ringkasPantauan(baris), rekap, ambang, evaluasi, cplAda: cpl.size > 0, cplBelum, tindakLanjut, baris };
}

/** Isi <w:body>. o = bahan untuk bahanLaporan + { prodi, institusi, tanggal (ISO), kaprodi: {nama, nip, sebutan} }. */
export function isiLaporanSemester(o){
  const b = bahanLaporan(o), r = b.ringkas, k = b.rekap, p = o.pantauan || {};
  const out = [];
  const kop = [o.institusi, o.prodi].filter(Boolean);
  kop.forEach((x, i) => out.push(para(run(x.toUpperCase(), { b: true, sz: i ? 24 : 22 }), { jc: 'center', before: 0, after: i === kop.length - 1 ? 200 : 0 })));
  out.push(para(run('LAPORAN AKHIR SEMESTER PEMBELAJARAN', { b: true, sz: 26 }), { jc: 'center', after: 0 }));
  out.push(para(run(`Semester ${o.sm} ${o.ta}`, { b: true }), { jc: 'center', after: 200 }));
  const sementara = p.akhir && o.tanggal && o.tanggal <= p.akhir;
  out.push(tabel([['Isian', 'Keterangan'], ['Program studi', o.prodi || ''], ['Semester', `${o.sm} ${o.ta}`],
    ['Masa kuliah', p.mulai && p.akhir ? `${tglPanjang(p.mulai)} sampai ${tglPanjang(p.akhir)}` : '—'],
    ['Tanggal laporan', o.tanggal ? tglPanjang(o.tanggal) : '—']], [25, 75]));
  if (sementara) out.push(para(run('Laporan sementara: masa kuliah belum berakhir, sehingga nilai CPL dan refleksi evaluasi belum lengkap.', { i: true }), { jc: 'left' }));

  const h = t => para(run(t, { b: true, sz: 24 }), { jc: 'left', before: 240, after: 100, keep: true });
  out.push(h('1. Ringkasan'));
  out.push(tabel([['Indikator', 'Capaian'],
    ['Kelas dan mata kuliah', `${r.kelas} kelas, ${r.mk} mata kuliah`],
    ['Mata kuliah dengan RPS disahkan', dari(r.rpsSah, r.mk)],
    ['Kelas dengan jurnal lengkap atau BAP diunggah', dari(r.jurnalSelesai, r.kelas) + (r.tertinggal ? `; ${r.tertinggal} kelas jurnal tertinggal` : '')],
    ['Mata kuliah dengan soal ujian tervalidasi layak', dari(r.soalLayak, r.mk)],
    ['Kelas dengan berkas nilai CPL', dari(r.nilai, r.kelas)],
    ['Mata kuliah dengan refleksi evaluasi', dari(r.refleksi, r.mk)],
    ['Rerata EDOM', k.berEdom ? `${angka(k.rerata)} (${k.berEdom} dosen-MK); ${k.bawah} di bawah ambang ${angka(b.ambang)}` : 'belum ada data EDOM'],
    ['Evaluasi yang perlu tindak lanjut', k.jumlah ? `${k.perlu} dari ${k.jumlah}; ${k.tlSelesai} selesai, ${k.perluBelumTL} belum ada rencana` : 'belum ada baris evaluasi']], [45, 55]));

  out.push(h('2. Pelaksanaan perkuliahan per kelas'));
  out.push(b.baris.length ? tabel([['Mata kuliah', 'Kelas', 'Pengajar', 'RPS', 'Jurnal', 'Validasi soal', 'Nilai CPL'],
    ...b.baris.map(x => [`${x.kode_mk} ${x.nama_mk}`.trim(), x.kelas, x.pengajar.map(q => q.nama).join(', ') || '—', x.rps.label,
      `${LABEL_JURNAL[x.jurnal.kode]} (${teksJurnal(x.jurnal)})`, x.soal.label, LABEL_NILAI[x.nilai]])], [20, 7, 20, 12, 17, 12, 12])
    : teks('Belum ada kelas pada semester ini di Penyusunan kelas.'));

  out.push(h('3. Evaluasi pembelajaran'));
  out.push(b.evaluasi.length ? tabel([['Mata kuliah', 'Dosen', 'EDOM', 'Kesesuaian dengan RPS', 'Perlu tindak lanjut', 'Tindak lanjut'],
    ...b.evaluasi.map(({ e, nama, s }) => [`${e.kode_mk} ${e.nama_mk || ''}`.trim(), nama, angka(e.edom),
      LABEL_RPS_SESUAI[e.rps_sesuai] || 'belum diisi', s.alasan.join('; ') || 'tidak', LABEL_TL[s.tl]])], [18, 18, 8, 14, 28, 14])
    : teks('Belum ada baris evaluasi pembelajaran semester ini (Evaluasi pembelajaran › Siapkan dari daftar kelas).'));

  out.push(h('4. Capaian CPL'));
  if (!b.cplAda) out.push(teks('Ringkasan nilai CPL semester ini belum tersedia (ringkasan diunggah dari Berkas nilai CPL setelah nilai diolah).'));
  else if (!b.cplBelum.length) out.push(teks('Semua CPL pada kelas yang tercatat di ringkasan nilai CPL semester ini tercapai.'));
  else out.push(tabel([['Mata kuliah', 'CPL belum tercapai'], ...b.cplBelum.map(x => [x.kode, x.belum.join('; ')])], [20, 80]));

  // 5-6 (pemilik 2026-11-29): hanya pada laporan yang bahannya memuat kedua kunci ini; laporan yang disimpan sebelumnya tetap 5 bagian.
  const tambahan = 'bimbingan' in o || 'layanan' in o;
  if (tambahan) {
    out.push(h('5. Bimbingan tugas akhir dan kerja praktik'));
    const bb = o.bimbingan;
    if (!bb) out.push(teks('Rekap bimbingan belum tersedia (fungsi laporan_bimbingan_semester, patch 220, belum dijalankan atau tidak terbaca).'));
    else {
      const t = bb.ta_tahap || {};
      out.push(tabel([['Tahap TA', 'Selesai', 'Lulus', 'Lulus dengan revisi', 'Mengulang', 'Masih terjadwal atau ditunda'],
        ...NAMA_TAHAP_TA.map(([k, l]) => { const x = t[k] || {}; return [l, String(x.selesai || 0), String(x.lulus || 0), String(x.lulus_revisi || 0),
          String(x.mengulang || 0), String((x.terjadwal || 0) + (x.ditunda || 0))]; })], [30, 12, 12, 16, 12, 18]));
      out.push(tabel([['Indikator', 'Jumlah'], ['Pengajuan pembimbing TA disahkan', String(bb.ta_penetapan || 0)],
        ['Pengajuan KP disetujui', String(bb.kp_disetujui || 0)], ['KP selesai (laporan selesai disahkan)', String(bb.kp_selesai || 0)]], [70, 30]));
      out.push((bb.dosen || []).length ? tabel([['Dosen', 'DTPS', 'Pembimbing seminar/sidang', 'Penguji', 'KP selesai'],
        ...bb.dosen.map(d => [d.nama, d.dtps ? 'ya' : 'tidak', String(d.bimbing), String(d.uji), String(d.kp_selesai)])], [36, 10, 20, 14, 20])
        : teks('Belum ada seminar, sidang, atau KP selesai pada semester ini.'));
    }
    out.push(h('waktu' in o ? '6. Nilai dan waktu layanan mahasiswa' : '6. Nilai layanan mahasiswa'));
    const ly = o.layanan;
    out.push(!ly ? teks('Nilai layanan tidak terbaca (hanya admin, Kaprodi, dan GKM yang membaca layanan_nilai).')
      : ly.length ? tabel([['Layanan', 'Jumlah penilaian', 'Rerata (1-5)'], ...ly.map(x => [x.label, String(x.n), angka(x.rerata)])], [50, 25, 25])
      : teks('Belum ada penilaian layanan dari mahasiswa pada semester ini.'));
    // Waktu layanan (pemilik 2026-12-01, waktu-layanan.js): hari kerja dari masuk antrean prodi sampai diputuskan, episode yang
    // diputuskan pada semester ini. Hanya pada laporan yang bahannya memuat kunci waktu (laporan lama tetap).
    if ('waktu' in o) {
      const wk = o.waktu;
      out.push(!wk ? teks('Waktu layanan tidak terbaca (riwayat pengajuan hanya terbaca admin dan koordinator bidangnya).')
        : wk.length ? tabel([['Layanan', 'Diputuskan', 'Rata-rata (hari kerja)', 'Median', 'Target', 'Tepat waktu', 'Terlama'],
            ...wk.map(x => [x.label, String(x.n), angka(x.rerata), angka(x.median), x.target == null ? '-' : String(x.target),
              `${x.tepat} (${x.persen}%)`, String(x.terlama)])], [28, 12, 16, 10, 10, 14, 10])
        : teks('Belum ada pengajuan mahasiswa yang diputuskan pada semester ini.'));
      if (wk && wk.length) out.push(teks('Waktu layanan dihitung dalam hari kerja (Senin-Jumat, tanpa hari libur) sejak pengajuan masuk antrean '
        + 'prodi sampai diputuskan (disetujui, dikembalikan, atau ditolak); seminar/sidang TA dihitung sampai dijadwalkan.'));
    }
  }

  out.push(h(`${tambahan ? 7 : 5}. Tindak lanjut`));
  out.push(b.tindakLanjut.length ? tabel([['Mata kuliah / kelas', 'Hal yang perlu ditindaklanjuti'], ...b.tindakLanjut], [35, 65])
    : teks('Tidak ada hal yang perlu ditindaklanjuti.'));

  // Tanda tangan (rata kanan), pola surat.js: tanggal, jabatan, ruang tanda tangan, nama, NIP.
  const kanan = (isi, x = {}) => para(isi, { jc: 'right', before: 0, after: 0, ...x });
  const kp = o.kaprodi || {};
  // 214: laporan yang disahkan memakai tanggal pengesahan dan QR verifikasi (o.qr, o.url), seperti surat.
  const tgl = o.sahPada || o.tanggal;
  out.push(kanan(run(tgl ? tglPanjang(tgl) : '……'), { before: 360 }));
  out.push(kanan(run(kp.sebutan || PENANDATANGAN.kaprodi)));
  out.push(o.qr ? kanan(gambar('rIdQR', 1080000, 1080000, 1, 'QR'), { before: 80, after: 80 }) : kanan(run(''), { after: 720 }));
  out.push(kanan(run(kp.nama || '(……………………………)', { b: true })));
  if (kp.nip) out.push(kanan(run(`NIP ${kp.nip}`)));
  if (o.url && o.qr) out.push(para(run(`Disahkan secara elektronik melalui situs program studi. Periksa keaslian dengan memindai kode QR atau membuka ${o.url}`,
    { i: true, sz: 16, warna: '555555' }), { before: 300 }));
  out.push(para(run(`Disusun dari data situs program studi${o.tanggal ? ` pada ${tglPanjang(o.tanggal)}` : ''}: Penyusunan kelas, RPS, jurnal perkuliahan, `
    + 'validasi soal, berkas dan ringkasan nilai CPL, serta evaluasi pembelajaran'
    + ('bimbingan' in o || 'layanan' in o ? ', jadwal seminar/sidang TA, pengajuan mahasiswa, nilai layanan' + ('waktu' in o ? ', dan riwayat pengajuan.' : '.') : '.'), { i: true, sz: 16, warna: '555555' }), { before: 300 }));
  return out.join('');
}

export const buatLaporanSemester = (o, qrPng = null) =>
  buatDocx(isiLaporanSemester({ ...o, qr: !!qrPng }), { gambar: qrPng ? [{ rid: 'rIdQR', png: qrPng }] : [] });
/** Alamat verifikasi laporan (isi QR) dari alamat halaman saat ini. */
export const urlVerifikasiLaporan = (kode, dasar) => new URL(`verifikasi-laporan.html?k=${kode}`, dasar).href;

/**
 * Isi yang disimpan untuk disahkan (214, laporan_semester.isi): bahan laporan saat itu, dengan nama dosen dibekukan dan ringkasan
 * CPL hanya baris semester itu. o = bahan isiLaporanSemester (tanpa kaprodi). opsiDariIsi(isi) mengembalikannya untuk Word.
 */
export function isiSimpan(o){
  const ev = (o.evaluasi || []).filter(e => e.tahun_akademik === o.ta && e.semester === o.sm);
  const idEv = new Set(ev.map(e => e.id));
  const ids = new Set([...ev.map(e => e.dosen_id), ...(o.pantauan?.baris || []).flatMap(b => b.pengajar.map(p => p.id))]);
  const nama = o.namaDosen || (id => id);
  const cocok = t => { const m = String(t || '').match(/(\d{4})\s*\/\s*(\d{4})\s*(ganjil|genap)/i);
    return !!m && `${m[1]}/${m[2]}` === o.ta && m[3].toLowerCase() === String(o.sm).toLowerCase(); };
  return { versi: 1, ta: o.ta, sm: o.sm, tanggal: o.tanggal, prodi: o.prodi || '', institusi: o.institusi || '', ambang: o.ambang ?? null,
    pantauan: o.pantauan, evaluasi: ev, tindak: (o.tindak || []).filter(t => idEv.has(t.evaluasi_id)),
    ringkasanCpl: o.ringkasanCpl ? { kelas: (o.ringkasanCpl.kelas || []).filter(r => cocok(r.term)) } : null,
    // pemilik 2026-11-29: ikut dibekukan bila ada di bahan (bahanKini selalu mengisinya; null = tidak terbaca).
    ...('bimbingan' in o ? { bimbingan: o.bimbingan ?? null } : {}), ...('layanan' in o ? { layanan: o.layanan ?? null } : {}),
    ...('waktu' in o ? { waktu: o.waktu ?? null } : {}),   // 2026-12-01
    nama: Object.fromEntries([...ids].filter(Boolean).map(id => [id, nama(id)])) };
}
export const opsiDariIsi = isi => ({ ...isi, ambang: isi.ambang ?? undefined, namaDosen: id => isi.nama?.[id] || '?' });
/** Tanggal WIB (YYYY-MM-DD) dari cap waktu timestamptz; slice(0, 10) memberi tanggal UTC (pengesahan 00.00-06.59 WIB mundur sehari). */
export const tanggalWib = ts => ts ? new Date(Date.parse(ts) + 7 * 3600e3).toISOString().slice(0, 10) : null;
export const namaBerkasLaporan = (ta, sm) => `Laporan_Akhir_Semester_${sm}_${String(ta).replace('/', '-')}.docx`;

export const HARI_INGAT_LAPORAN = 120;   // pengingat berhenti 120 hari setelah masa kuliah berakhir (laporan lama tidak ditagih terus)
/**
 * Tugas saya (214, pemilik 2026-11-29): laporan akhir semester setelah masa kuliah berakhir. d = { admin, kaprodi (aktif),
 * semester: [{ta, sm}] yang punya kelas, laporan: laporan_semester [{tahun_akademik, semester, status}], kalender, hariIni }.
 * Admin/Kaprodi: belum disimpan; Kaprodi: menunggu pengesahan. -> [{ jenis: 'laporan', judul, rinci, href }].
 */
export function tugasLaporan(d){
  if (!d.admin && !d.kaprodi) return [];
  const out = [], hari = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
  const unik = [...new Map((d.semester || []).map(s => [`${s.ta}|${s.sm}`, s])).values()];
  for (const { ta, sm } of unik) {
    const akhir = akhirMasa(d.kalender || [], ta, sm);
    if (!(d.hariIni > akhir) || hari(akhir, d.hariIni) > HARI_INGAT_LAPORAN) continue;
    const l = (d.laporan || []).find(x => x.tahun_akademik === ta && x.semester === sm);
    const href = `pantauan-semester.html?sem=${encodeURIComponent(`${ta}|${sm}`)}#arsip`;
    if (!l) out.push({ jenis: 'laporan', judul: `Simpan laporan akhir semester ${sm} ${ta}`,
      rinci: `Masa kuliah berakhir ${tglPanjang(akhir)}. Periksa Pantauan semester, lalu Simpan untuk disahkan.`, href });
    else if (l.status === 'diajukan' && d.kaprodi) out.push({ jenis: 'laporan', judul: `Sahkan laporan akhir semester ${sm} ${ta}`,
      rinci: 'Laporan sudah disimpan dan menunggu pengesahan Kaprodi.', href });
  }
  return out;
}
