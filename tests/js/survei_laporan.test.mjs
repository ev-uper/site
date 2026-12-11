// Laporan analisis survei kepuasan (pemilik 2026-11-29, bukti butir 57).
import test from 'node:test';
import assert from 'node:assert/strict';
import { isiLaporanSurvei, namaBerkasLaporanSurvei } from '../../site/survei-laporan.js';
import { templatSurvei, hitungDariJawaban, rekapSurvei, aspekTindakLanjut, kodeTemuanSurvei, labelKelompok, labelAspek } from '../../site/survei-kepuasan.js';
import { ujiInstrumen } from '../../site/survei-mutu.js';

const P = templatSurvei('mahasiswa');
const skala = P.filter(q => q.jenis === 'skala' && !q.syarat);
// 6 responden: aspek pertama bernilai rendah (2), sisanya 3-4; satu isian teks yang tidak boleh ikut laporan.
const rows = Array.from({ length: 6 }, (_, i) => ({ jawaban: Object.fromEntries([
  ...skala.map((q, j) => [q.id, q.aspek === skala[0].aspek ? 2 : 3 + ((i + j) % 2)]),
  ...P.filter(q => q.jenis === 'teks').map(q => [q.id, 'RAHASIA komentar responden'])]) }));
const s = { id: 7, judul: 'Survei kepuasan mahasiswa 2026/2027', kelompok: 'mahasiswa', tahun_ts: 2027, mulai: '2026-11-01', selesai: '2026-11-30',
  ambang_puas: 75, ambang_rerata: 3, rekap_terbit: true, pertanyaan: P };

function laporan(lain = {}){
  const rk = rekapSurvei(P, hitungDariJawaban(P, rows)), tl = aspekTindakLanjut(rk, s);
  return { rk, tl, x: isiLaporanSurvei({ s, n: rows.length, rk, tl, uji: ujiInstrumen(P, rows, labelAspek), target: { target: 24, aturan: 'mahasiswa aktif × 10%' },
    temuan: { [kodeTemuanSurvei(s, tl[0]?.aspek)]: true }, kodeTemuan: kodeTemuanSurvei, labelKelompok, prodi: 'Teknik Contoh', institusi: 'Universitas Contoh',
    tanggal: '2026-12-01', urlPublik: 'https://x.github.io/cv-site/hasil-survei.html', ...lain }) };
}

test('laporan memuat respons terhadap target, aspek, pertanyaan, mutu instrumen, dan tindak lanjut', () => {
  const { tl, x } = laporan();
  assert.ok(tl.length >= 1, 'aspek bernilai 2 di bawah ambang');
  for (const t of ['LAPORAN ANALISIS SURVEI KEPUASAN', 'Survei kepuasan mahasiswa 2026/2027', '6 dari target 24 (25,00%)', 'mahasiswa aktif × 10%',
    '1. Ringkasan', '2. Hasil per aspek', '3. Hasil per pertanyaan', '4. Mutu instrumen', '5. Tindak lanjut', 'Cronbach',
    'sudah menjadi tindak lanjut (Temuan AMI)', 'https://x.github.io/cv-site/hasil-survei.html', '1 Desember 2026', labelAspek(skala[0].aspek)])
    assert.ok(x.includes(t), t);
  assert.ok(!x.includes('RAHASIA'), 'komentar responden tidak dimuat');
});

test('tanpa responden dan tanpa target: tetap tersusun', () => {
  const x = isiLaporanSurvei({ s: { ...s, rekap_terbit: false }, n: 0, rk: rekapSurvei(P, {}), tl: [], uji: ujiInstrumen(P, [], labelAspek), target: { catatan: 'populasi belum ada' },
    temuan: {}, kodeTemuan: kodeTemuanSurvei, labelKelompok, tanggal: '2026-12-01' });
  assert.ok(x.includes('Belum ada responden') && x.includes('belum diterbitkan') && x.includes('populasi belum ada'));
  assert.equal(namaBerkasLaporanSurvei(s), 'Laporan_Survei_mahasiswa_2027_Survei_kepuasan_mahasiswa_2026_2027.docx');
});

test('cplTanpaEn: CPL tanpa rumusan Inggris terdeteksi (teks EN = teks Indonesia)', async () => {
  const { pertanyaanCPL, cplTanpaEn } = await import('../../site/survei-kepuasan.js');
  const q = pertanyaanCPL([{ kode: 'A', rumusan: 'Mampu bertindak etis.' }, { kode: 'B', rumusan: 'Mampu merancang.', rumusan_en: 'Able to design.' }], 'mahasiswa');
  assert.ok(q.some(x => x.teks_en === 'PLO A: Mampu bertindak etis.'), 'perilaku lama: jatuh ke rumusan Indonesia');
  assert.deepEqual(cplTanpaEn(q), ['A']);
  assert.deepEqual(cplTanpaEn(q.map(x => x.cpl === 'A' ? { ...x, teks_en: 'PLO A: Able to act ethically.' } : x)), [], 'baris EN disunting tangan');
  assert.deepEqual(cplTanpaEn([]), []);
});
