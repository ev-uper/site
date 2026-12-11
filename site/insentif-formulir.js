// Formulir Pengajuan Insentif Publikasi Dosen (instal-lengkap.sql, pemilik 2026-12-04): lampiran memo ke Dekan.
// Memonya dibuat di sistem surat universitas (Andin); situs hanya membuat formulir ini (Word), terisi dari data karya dan
// isian klaim (insentif_publikasi.formulir). Susunan mengikuti formulir contoh pemilik 2026-12-02. Diuji di
// tests/js/insentif-formulir.test.mjs. Word: tanda tangan dibubuhkan dosen sendiri. 266: model yang sama dipakai
// insentif-pdf.js untuk lampiran PDF (formulir bertanda tangan spesimen + artikel).
import { para, run, LEBAR, buatDocx } from './docx-dasar.js?v=d9254d42';

export const JENIS_FORMULIR = {
  buku: 'Buku Referensi / Monograf',
  bab_buku: 'Book Chapter',
  jurnal_int: 'Jurnal Internasional Terindeks SCOPUS atau Thomson Web of Science',
  prosiding_int: 'Prosiding Internasional Terindeks SCOPUS atau Thomson Web of Science',
  jurnal_nas: 'Jurnal Nasional Terakreditasi DIKTI',
  jurnal_uper: 'Jurnal Nasional Tidak Terakreditasi (Terbitan UPER)',
};
const BERKALA = ['jurnal_int', 'prosiding_int', 'jurnal_nas', 'jurnal_uper'];

/** Tebakan awal dari karya {jenis, indeksasi}: jenis formulir, kuartil (Scopus), pilihan Sinta (indeksasi karya per pasangan). */
export function tebakFormulir(karya = {}){
  const ix = String(karya.indeksasi || ''), j = karya.jenis;
  const intl = /^scopus_q[1-4]$/.test(ix) || ix === 'wos', sinta = ix.match(/^sinta_(\d)_(\d)$/);
  const jenis = j === 'buku' ? 'buku' : j === 'bab_buku' ? 'bab_buku' : j === 'prosiding' && intl ? 'prosiding_int'
    : j === 'jurnal' && intl ? 'jurnal_int' : j === 'jurnal' && sinta ? 'jurnal_nas' : '';
  return { jenis, kuartil: /^scopus_q[1-4]$/.test(ix) ? 'Q' + ix.slice(-1) : '', sintaPilihan: sinta ? [sinta[1], sinta[2]] : ['1', '2', '3', '4', '5', '6'] };
}

/**
 * Isian yang masih kurang (kalimat pendek, urut tampil). f = insentif_publikasi.formulir; mahasiswa = [{nim, nama, sipil}].
 * Kosong = formulir lengkap.
 */
export function kurangFormulir(f = {}, mahasiswa = []){
  const out = [], ada = k => String(f[k] ?? '').trim() !== '';
  if (!JENIS_FORMULIR[f.jenis]) return ['jenis publikasi'];
  if (f.jenis === 'jurnal_int' && !ada('kuartil')) out.push('kuartil (Q1–Q4)');
  if (f.jenis === 'jurnal_nas' && !ada('sinta')) out.push('peringkat Sinta');
  if (f.jenis === 'bab_buku' && !ada('nama_buku')) out.push('nama buku');
  if (['buku', 'bab_buku'].includes(f.jenis)) ['isbn', 'penerbit'].forEach(k => { if (!ada(k)) out.push(k === 'isbn' ? 'ISBN' : 'penerbit'); });
  if (typeof f.hibah !== 'boolean') out.push('luaran hibah penelitian (ya/tidak)');
  else if (f.hibah && !ada('nama_hibah')) out.push('nama hibah penelitian');
  const prodi = f.prodi_mahasiswa || {};
  if (mahasiswa.some(m => !m.sipil && !String(prodi[m.nim] || '').trim())) out.push('program studi penulis mahasiswa');
  return out;
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
/** Tanggal panjang WIB, mis. "4 Desember 2026". */
export const tanggalFormulir = (kini = new Date()) => { const d = new Date(kini.getTime() + 7 * 3600e3);
  return `${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

const p0 = (isi, o = {}) => para(isi, { before: 0, after: 40, jc: 'left', ...o });
// Tabel dua kolom tanpa kepala (label | isi beberapa paragraf), garis tipis.
function tabelForm(xs){
  const w = [Math.round(LEBAR * 0.27), LEBAR - Math.round(LEBAR * 0.27)];
  const garis = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(s => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`).join('');
  const sel = (lebar, ps) => `<w:tc><w:tcPr><w:tcW w:w="${lebar}" w:type="dxa"/></w:tcPr>${ps.join('') || p0('')}</w:tc>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${LEBAR}" w:type="dxa"/><w:tblBorders>${garis}</w:tblBorders><w:tblLayout w:type="fixed"/>` +
    `<w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `<w:tblGrid>${w.map(x => `<w:gridCol w:w="${x}"/>`).join('')}</w:tblGrid>` +
    xs.map(r => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${sel(w[0], [p0(run(r.label, { b: true }))])}${sel(w[1], r.isi)}</w:tr>`).join('') + '</w:tbl>';
}
// Isi formulir sebagai model (266): satu sumber untuk Word (isiFormulir) dan PDF (insentif-pdf.js). Butir isi kolom kanan:
//   { t, b?, ind? }            teks (ind 1 = rincian, 2 = rincian mahasiswa)
//   { kotak: boolean, t }      kotak centang + teks
//   { pilihan: [[label, bool]], ind } deret kotak dalam satu baris (kuartil, Sinta)
// before = jarak sebelum butir (twip Word; PDF memakai before / 20 pt).
const tk = (t, o = {}) => ({ t: String(t ?? ''), ...o });
const kt = (x, t, before) => ({ kotak: !!x, t, ...(before ? { before } : {}) });
const rinci = (label, nilai) => tk(`${label}: ${nilai || ''}`, { ind: 1 });
export const CATATAN_FORMULIR = [
  'Daftar jurnal internasional terindeks SCOPUS atau Thomson Web of Science dapat dilihat pada website Scimago Journal & Country Rank '
    + 'melalui tautan www.scimagojr.com dan/atau Scopus melalui tautan https://www.scopus.com/sources',
  'Daftar jurnal nasional terindeks DIKTI dapat dilihat melalui tautan http://sinta2ristekdikti.go.id'];

/**
 * Model formulir. d = { dosen: {nama, nip}, prodi, institusi, kota, tanggal (teks), karya: {judul, nama_terbitan, volume, nomor,
 * halaman, url, doi}, korespondensi: boolean, mahasiswa: [{nim, nama, sipil}], f: insentif_publikasi.formulir }.
 * Hasil { judul, baris: [{label, isi: [butir]}], tempat, pengaju, catatan }.
 */
export function modelFormulir(d){
  const f = d.f || {}, k = d.karya || {}, inst = d.institusi || 'Universitas', jn = f.jenis;
  const buku = jn === 'buku', bab = jn === 'bab_buku', berkala = BERKALA.includes(jn);
  const pilihQ = ['Q1', 'Q2', 'Q3', 'Q4'].map(q => [q, jn === 'jurnal_int' && f.kuartil === q]);
  const pilihS = ['1', '2', '3', '4', '5', '6'].map(s => ['Sinta ' + s, jn === 'jurnal_nas' && String(f.sinta) === s]);
  const jenis = [
    kt(buku, JENIS_FORMULIR.buku), rinci('ISBN', buku ? f.isbn : ''), rinci('Penerbit', buku ? f.penerbit : ''),
    rinci('Jumlah Halaman', buku ? f.jumlah_halaman : ''),
    kt(bab, JENIS_FORMULIR.bab_buku, 80), rinci('Nama Buku', bab ? f.nama_buku : ''), rinci('ISBN', bab ? f.isbn : ''),
    rinci('Penerbit', bab ? f.penerbit : ''), rinci('Jumlah Halaman', bab ? f.jumlah_halaman : ''),
    kt(jn === 'jurnal_int', JENIS_FORMULIR.jurnal_int, 80), { pilihan: pilihQ, ind: 1 },
    kt(jn === 'prosiding_int', JENIS_FORMULIR.prosiding_int, 80),
    kt(jn === 'jurnal_nas', JENIS_FORMULIR.jurnal_nas, 80), { pilihan: pilihS, ind: 1 },
    kt(jn === 'jurnal_uper', JENIS_FORMULIR.jurnal_uper, 80),
    tk(berkala ? 'Keterangan terbitan:' : 'Keterangan terbitan (jurnal/prosiding):', { b: true, before: 120 }),
    rinci('Nama Jurnal', berkala ? k.nama_terbitan : ''), rinci('ISSN', berkala ? f.issn : ''),
    rinci('Volume', berkala ? [k.volume, k.nomor && `No. ${k.nomor}`].filter(Boolean).join(', ') : ''), rinci('Halaman', berkala ? k.halaman : ''),
    rinci('URL', berkala ? (k.url || (k.doi ? `https://doi.org/${String(k.doi).replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')}` : '')) : ''),
    rinci('Institusi yang menerbitkan', berkala ? f.institusi_penerbit : ''),
  ];
  const mhs = d.mahasiswa || [], prodiM = f.prodi_mahasiswa || {};
  const ket = [tk(`Nama Dosen : ${d.dosen?.nama || ''}`), tk(`NIP : ${d.dosen?.nip || ''}`),
    kt(mhs.length > 0, `Terdapat mahasiswa ${inst} di antara nama-nama penulis.`, 80),
    ...(mhs.length ? mhs.flatMap((m, i) => [tk(`${i + 1}. Nama Mahasiswa: ${m.nama || ''}`, { ind: 1 }),
      tk(`Program Studi: ${m.sipil ? (d.prodi || '') : (prodiM[m.nim] || '')}`, { ind: 2 }), tk(`NIM: ${m.nim || ''}`, { ind: 2 })])
      : [rinci('Nama Mahasiswa', ''), rinci('Program Studi', ''), rinci('NIM', '')]),
    kt(mhs.length === 0, `Tidak terdapat nama mahasiswa ${inst} di antara nama-nama penulis.`, 80)];
  const hibah = [kt(f.hibah === true, 'Publikasi merupakan luaran dari kegiatan/hibah penelitian (nama hibah penelitian dicantumkan pada bagian acknowledgment).'),
    rinci('Nama Hibah Penelitian', f.hibah === true ? f.nama_hibah : ''),
    kt(f.hibah === false, 'Publikasi bukan merupakan luaran dari kegiatan penelitian.', 80)];
  const baris = (label, isi) => ({ label, isi });
  return {
    judul: 'FORMULIR PENGAJUAN INSENTIF PUBLIKASI DOSEN',
    baris: [baris('Nama Dosen', [tk(d.dosen?.nama)]), baris('NIP', [tk(d.dosen?.nip)]), baris('Program Studi', [tk(d.prodi)]),
      baris('Judul Publikasi', [tk(k.judul)]), baris('Jenis Publikasi', jenis),
      baris('Peran Authorship Dosen', [kt(!!d.korespondensi, `Dosen ${inst} menjadi corresponding author (dibuktikan dengan penyertaan bukti korespondensi).`)]),
      baris('Keterlibatan Mahasiswa dalam Publikasi', ket), baris('Luaran Kegiatan Penelitian', hibah)],
    tempat: `${d.kota || ''}, ${d.tanggal || ''}`, pengaju: d.dosen?.nama || '', catatan: CATATAN_FORMULIR,
  };
}

// Word: satu paragraf per butir (☒/☐ sebagai huruf, rincian diberi spasi di depan).
const SPASI = ['', '      ', '          '];
const KOTAK = (x, t) => run(`${x ? '☒' : '☐'} ${t}`);
const keWord = it => p0(it.pilihan ? run(SPASI[it.ind || 0] + it.pilihan.map(([l, c]) => `${c ? '☒' : '☐'} ${l}`).join('   '))
  : 'kotak' in it ? KOTAK(it.kotak, it.t) : run(SPASI[it.ind || 0] + it.t, it.b ? { b: true } : {}), it.before ? { before: it.before } : {});

/** Isi <w:body> formulir Word (data sama dengan modelFormulir). */
export function isiFormulir(d){
  const m = modelFormulir(d);
  const out = [p0(run(m.judul, { b: true, sz: 26 }), { jc: 'center', after: 240 })];
  out.push(tabelForm(m.baris.map(r => ({ label: r.label, isi: r.isi.map(keWord) }))));
  // Tempat dan tanggal, pengaju (Word: tanda tangan dibubuhkan dosen; PDF 266: spesimen), catatan rujukan daftar jurnal.
  const kanan = (isi, o = {}) => para(isi, { jc: 'right', before: 0, after: 0, ...o });
  out.push(kanan(run(m.tempat), { before: 360 }));
  out.push(kanan(run('Pengaju')));
  out.push(kanan(run(''), { after: 900 }));
  out.push(kanan(run(`( ${m.pengaju || '……………………………'} )`)));
  out.push(p0(run('Catatan:', { b: true, sz: 18 }), { before: 360 }));
  for (const c of m.catatan) out.push(p0(run(c, { sz: 18 })));
  return out.join('');
}

/** Word formulir (Blob). */
export const buatFormulir = d => buatDocx(isiFormulir(d));
/** Nama berkas: Formulir_Insentif_<Nama dosen>_<judul singkat>.docx */
export const namaBerkasFormulir = (dosen, judul) => `Formulir_Insentif_${[dosen, String(judul || '').slice(0, 40)].map(x => String(x || '')
  .normalize('NFD').replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '')).filter(Boolean).join('_')}.docx`;
