// Jurnal perkuliahan (206, pemilik 2026-11-28).
import test from 'node:test';
import assert from 'node:assert/strict';
import { rencanaRps, susunJurnal, sesuaiRps, rekapJurnal, isiBap, namaBerkasBap, rentangSemester, galatTanggalJurnal } from '../../site/jurnal.js';
import { kelengkapan } from '../../site/portofolio.js';

const rps = { pekan: [{ pekan: '1-2', jenis: 'kuliah', materi: 'Statika  dasar' }, { pekan: '3', jenis: 'kuliah', materi: 'Gaya batang' },
  { pekan: '4', jenis: 'uts', materi: '' }, { pekan: 'x', jenis: 'kuliah', materi: 'tidak sah' }, { pekan: '3', jenis: 'kuliah', materi: 'ganda' }] };

test('rencanaRps: label pekan dipecah, UTS berlabel, pekan ganda dan tidak sah diabaikan', () => {
  assert.deepEqual(rencanaRps(rps).map(r => [r.ke, r.materi]),
    [[1, 'Statika dasar'], [2, 'Statika dasar'], [3, 'Gaya batang'], [4, 'Ujian Tengah Semester (UTS)']]);
  assert.deepEqual(rencanaRps(null), []);
});

test('susunJurnal, sesuaiRps, rekapJurnal', () => {
  const R = rencanaRps(rps);
  const isi = [{ pertemuan_ke: 1, materi: 'statika DASAR', materi_rps: 'Statika dasar' }, { pertemuan_ke: 3, materi: 'Rangka batang', materi_rps: 'Gaya batang' },
    { pertemuan_ke: 6, materi: 'Kuliah tamu', materi_rps: null }];
  assert.deepEqual(susunJurnal(R, isi).map(b => [b.ke, !!b.rencana, !!b.isi]), [[1, true, true], [2, true, false], [3, true, true], [4, true, false], [6, false, true]]);
  assert.ok(sesuaiRps(' statika  dasar ', 'Statika dasar') && !sesuaiRps('Rangka', 'Gaya') && sesuaiRps('apa saja', ''));
  assert.deepEqual(rekapJurnal(isi, R), { isi: 3, rencana: 4, beda: 1, lengkap: false });
  assert.equal(rekapJurnal([1, 2, 3, 4].map(k => ({ pertemuan_ke: k, materi: 'x' })), R).lengkap, true);
  assert.equal(rekapJurnal([{ pertemuan_ke: 1, materi: 'x' }], []).lengkap, false);   // tanpa rencana RPS: tidak dianggap lengkap
});

test('BAP Word: identitas, baris tercatat, selisih RPS, pertemuan belum tercatat', () => {
  const R = rencanaRps(rps), isi = [{ pertemuan_ke: 3, tanggal: '2026-09-15', pengajar: 'Ir. Tamu', materi: 'Rangka <batang>', materi_rps: 'Gaya batang' }];
  const x = isiBap({ prodi: 'Program Studi Teknik Contoh', mk: { kode: 'S1', nama: 'Statika', sks: 3 }, kelas: { kelas: 'A', semester: 'Ganjil', tahun_akademik: '2026/2027' },
    pengampu: ['Dr. A'], baris: susunJurnal(R, isi) });
  for (const t of ['JURNAL PERKULIAHAN', 'S1 Statika', 'Ganjil 2026/2027', 'Dr. A', 'Ir. Tamu', 'Rangka &lt;batang&gt;', 'Berbeda; RPS: Gaya batang', 'belum tercatat: 1, 2, 4'])
    assert.ok(x.includes(t), t);
  assert.equal(namaBerkasBap({ kode: 'S1' }, { kelas: 'A', semester: 'Ganjil', tahun_akademik: '2026/2027' }), 'BAP_S1_A_Ganjil_2026-2027.docx');
});

test('kelengkapan: jurnal lengkap memenuhi BAP; tanpa jurnal tetap dari berkas', () => {
  const k = j => kelengkapan({ kelas: [{ kelas: 'A', nilai: true, jurnal: j }], berkas: [] }).kelas[0].item.find(i => i.komponen === 'bap');
  assert.equal(k({ isi: 4, rencana: 4, lengkap: true }).ada, true);
  assert.match(k({ isi: 2, rencana: 4, lengkap: false }).label, /jurnal 2\/4 pertemuan/);
  assert.equal(k({ isi: 2, rencana: 4, lengkap: false }).ada, false);
  assert.equal(k(undefined).ada, false);
});

test('tanggal jurnal (211): belum lewat, di luar semester (Ganjil sampai akhir Februari, kabisat), sah', () => {
  assert.deepEqual(rentangSemester('2026/2027', 'Genap'), ['2027-03-01', '2027-08-31']);
  assert.deepEqual(rentangSemester('2027/2028', 'Ganjil'), ['2027-09-01', '2028-02-29']);
  assert.equal(rentangSemester('2026', 'Ganjil'), null);
  assert.equal(galatTanggalJurnal('', '2026/2027', 'Ganjil', '2026-11-28'), 'Isi tanggal.');
  assert.equal(galatTanggalJurnal('2026-11-29', '2026/2027', 'Ganjil', '2026-11-28'), 'Tanggal belum lewat.');
  assert.equal(galatTanggalJurnal('2026-11-20', '2026/2027', 'Genap', '2026-11-28'),
    'Tanggal di luar semester Genap 2026/2027 (1 Maret 2027 sampai 31 Agustus 2027).');
  assert.equal(galatTanggalJurnal('2026-11-20', '2026/2027', 'Ganjil', '2026-11-28'), '');
});

test('BAP (uji alur semester): RPS tanpa materi pekan itu = "Belum ada di RPS"; tanggal panjang', () => {
  const x = isiBap({ kelas: { kelas: 'A', semester: 'Ganjil', tahun_akademik: '2026/2027' }, tanggal: '2026-11-28',
    baris: susunJurnal([], [{ pertemuan_ke: 1, tanggal: '2026-11-20', pengajar: 'Ir. Tamu', materi: 'Vektor', materi_rps: null }]) });
  assert.ok(x.includes('Belum ada di RPS')); assert.ok(!x.includes('>Sesuai<'));
  assert.ok(x.includes('20 November 2026')); assert.ok(x.includes('pada 28 November 2026'));
});

test('galatBatal (213): tanggal di semester (boleh mendatang), pengganti berbeda dan di semester, alasan wajib', async () => {
  const { galatBatal } = await import('../../site/jurnal.js');
  const ok = { tanggal: '2026-12-07', pengganti: '2026-12-12', alasan: 'Dosen dinas' };
  assert.equal(galatBatal(ok, '2026/2027', 'Ganjil'), '');
  assert.equal(galatBatal({ ...ok, pengganti: '' }, '2026/2027', 'Ganjil'), '');
  assert.match(galatBatal({ ...ok, tanggal: '' }, '2026/2027', 'Ganjil'), /Isi tanggal/);
  assert.match(galatBatal({ ...ok, tanggal: '2027-03-02' }, '2026/2027', 'Ganjil'), /Tanggal batal di luar semester Ganjil 2026\/2027/);
  assert.match(galatBatal({ ...ok, pengganti: '2026-08-31' }, '2026/2027', 'Ganjil'), /pengganti di luar semester/);
  assert.match(galatBatal({ ...ok, pengganti: ok.tanggal }, '2026/2027', 'Ganjil'), /harus berbeda/);
  assert.match(galatBatal({ ...ok, alasan: ' x ' }, '2026/2027', 'Ganjil'), /Tulis alasan/);
  assert.match(galatBatal({ ...ok, alasan: 'a'.repeat(501) }, '2026/2027', 'Ganjil'), /500/);
});

test('isiBap (213): bagian Pertemuan batal hanya bila ada', () => {
  const dasar = { mk: { kode: 'TC1', nama: 'Uji' }, kelas: { kelas: 'CV1', semester: 'Ganjil', tahun_akademik: '2026/2027' }, baris: [] };
  assert.ok(!isiBap(dasar).includes('Pertemuan batal'));
  const x = isiBap({ ...dasar, batal: [{ tanggal: '2026-10-12', alasan: 'Kampus <ditutup>', pengganti: null },
    { tanggal: '2026-09-21', alasan: 'Dosen dinas', pengganti: '2026-09-26' }] });
  assert.ok(x.includes('Pertemuan batal'));
  assert.ok(x.includes('Kampus &lt;ditutup&gt;') && x.includes('tanpa pengganti') && x.includes('26 September 2026'));
  assert.ok(x.indexOf('21 September 2026') < x.indexOf('12 Oktober 2026'), 'urut tanggal');
});
