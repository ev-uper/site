// Laporan analisis survei kepuasan (Word) dari Kelola survei › Hasil (pemilik 2026-11-29, bukti butir 57 unsur 4 dan 6): tingkat
// respons terhadap target, hasil per aspek dan per pertanyaan, mutu instrumen (Cronbach alpha, butir yang perlu ditinjau), dan aspek
// di bawah ambang beserta status tindak lanjutnya. Komentar responden TIDAK dimuat (bisa memuat identitas; hanya untuk admin).
// Angka dari fungsi yang sama dengan layar Hasil: rekapSurvei, ujiInstrumen, aspekTindakLanjut (survei-kepuasan.js, survei-mutu.js).
import { para, run, teks, tabel, buatDocx } from './docx-dasar.js?v=d9254d42';
import { tglPanjang } from './surat.js?v=93f3901e';

const f2 = x => x == null ? '—' : (+x).toFixed(2).replace('.', ',');
const pc = x => x == null ? '—' : `${f2(x)}%`;

/**
 * o = { s: baris survei, n: jumlah responden, rk: rekapSurvei, uji: ujiInstrumen, target: { target, aturan, catatan },
 *   tl: aspekTindakLanjut, temuan: kode temuan -> true bila sudah dijadikan tindak lanjut, kodeTemuan: (s, aspek) -> kode,
 *   labelKelompok, prodi, institusi, tanggal (ISO), urlPublik: alamat Hasil survei publik (bila rekap terbit) }.
 */
export function isiLaporanSurvei(o){
  const { s, n, rk, uji } = o, out = [];
  const kop = [o.institusi, o.prodi].filter(Boolean);
  kop.forEach((x, i) => out.push(para(run(x.toUpperCase(), { b: true, sz: i ? 24 : 22 }), { jc: 'center', before: 0, after: i === kop.length - 1 ? 200 : 0 })));
  out.push(para(run('LAPORAN ANALISIS SURVEI KEPUASAN', { b: true, sz: 26 }), { jc: 'center', after: 0 }));
  out.push(para(run(s.judul || '', { b: true }), { jc: 'center', after: 200 }));
  const t = o.target || {}, persen = t.target ? n / t.target * 100 : null;
  out.push(tabel([['Isian', 'Keterangan'],
    ['Kelompok responden', o.labelKelompok ? o.labelKelompok(s.kelompok) : s.kelompok],
    ['Tahun TS', s.tahun_ts ? `${s.tahun_ts - 1}/${s.tahun_ts}` : '—'],
    ['Periode pengisian', s.mulai && s.selesai ? `${tglPanjang(String(s.mulai).slice(0, 10))} sampai ${tglPanjang(String(s.selesai).slice(0, 10))}` : '—'],
    ['Responden', t.target ? `${n} dari target ${t.target} (${pc(persen)})` : `${n}`],
    ['Dasar target', t.aturan || t.catatan || '—'],
    ['Ambang tindak lanjut', `% puas < ${f2(s.ambang_puas ?? 75)} atau rerata < ${f2(s.ambang_rerata ?? 3)} (skala 1–4)`],
    ['Rekap publik', s.rekap_terbit && o.urlPublik ? o.urlPublik : 'belum diterbitkan']], [30, 70]));

  const h = x => para(run(x, { b: true, sz: 24 }), { jc: 'left', before: 240, after: 100, keep: true });
  out.push(h('1. Ringkasan'));
  const as = (rk.aspek || []).filter(a => a.rerata != null).sort((a, b) => a.rerata - b.rerata);
  out.push(teks(n ? `Rerata keseluruhan ${f2(rk.rerata)} dari 4 dengan ${pc(rk.puas)} responden menyatakan baik atau sangat baik.`
    + (as.length > 1 ? ` Aspek terendah: ${as[0].label} (${f2(as[0].rerata)}); tertinggi: ${as[as.length - 1].label} (${f2(as[as.length - 1].rerata)}).` : '')
    + ` ${o.tl.length ? `${o.tl.length} aspek di bawah ambang tindak lanjut.` : 'Semua aspek di atas ambang tindak lanjut.'}`
    : 'Belum ada responden.'));

  out.push(h('2. Hasil per aspek'));
  out.push(as.length ? tabel([['Aspek', 'Butir LKPS', 'Rerata (1–4)', '% puas'],
    ...(rk.aspek || []).filter(a => a.rerata != null).map(a => [a.label, (a.butir || []).join(', ') || '—', f2(a.rerata), pc(a.puas)])], [40, 20, 20, 20])
    : teks('Belum ada jawaban skala.'));

  out.push(h('3. Hasil per pertanyaan'));
  const per = (rk.per || []).filter(q => q.n);
  out.push(per.length ? tabel([['Pertanyaan', 'n', 'Rerata', '% puas'], ...per.map(q => [q.teks, String(q.n), f2(q.rerata), pc(q.puas)])], [58, 10, 16, 16])
    : teks('Belum ada jawaban skala.'));

  out.push(h('4. Mutu instrumen'));
  const kel = uji?.kelompok || [];
  out.push(kel.length ? tabel([['Kelompok pertanyaan', 'Butir', 'Responden lengkap', 'Cronbach α', 'Kategori'],
    ...kel.flatMap(g => [[g.label, String(g.k), String(g.n), f2(g.alpha), g.kategori || ''],
      ...g.aspek.map(a => [`↳ ${a.label}`, String(a.k), '', f2(a.alpha), a.kategori || ''])])], [36, 10, 16, 14, 24])
    : teks('Tidak ada kelompok pertanyaan dengan dua butir atau lebih untuk diuji.'));
  const lemah = (uji?.butir || []).filter(b => b.status !== 'ok');
  if (uji?.butir?.length) out.push(teks(lemah.length
    ? `Butir yang perlu ditinjau (korelasi butir-total terkoreksi < 0,30 atau jawaban seragam): ${lemah.map(b => b.teks).join('; ')}.`
    : 'Semua butir berkorelasi butir-total terkoreksi ≥ 0,30.'));
  out.push(teks('Acuan: Cronbach α ≥ 0,70 dapat diterima (≥ 0,80 baik). Pertanyaan bersyarat tidak ikut diuji.'));

  out.push(h('5. Tindak lanjut'));
  out.push(o.tl.length ? tabel([['Aspek', 'Alasan', 'Status'], ...o.tl.map(a => [a.label, a.alasan.join('; '),
    o.temuan?.[o.kodeTemuan(s, a.aspek)] ? 'sudah menjadi tindak lanjut (Temuan AMI)' : 'belum ditindaklanjuti'])], [30, 40, 30])
    : teks(n ? 'Tidak ada aspek di bawah ambang.' : 'Belum ada responden.'));

  out.push(para(run(`Disusun dari situs program studi${o.tanggal ? ` pada ${tglPanjang(o.tanggal)}` : ''}. Komentar responden tidak dimuat.`,
    { i: true, sz: 16, warna: '555555' }), { before: 300 }));
  return out.join('');
}
export const buatLaporanSurvei = o => buatDocx(isiLaporanSurvei(o));
export const namaBerkasLaporanSurvei = s => `Laporan_Survei_${String(s.kelompok || '')}_${s.tahun_ts || ''}_${String(s.judul || '')
  .normalize('NFD').replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50)}.docx`;
