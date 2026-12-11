// Dasbor operasional koordinator prodi (pemilik 2026-11-17; site/dasbor.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ringkasDasbor, penanggungJawab, ringkasEnergi, cocokEnergi, tsTanggal } from '../../site/dasbor.js';

const kini = new Date('2026-11-17T05:00:00Z');

test('penanggung jawab: kosong, tanpa SK, segera berakhir', () => {
  assert.deepEqual(penanggungJawab([], 'gkm', kini), { nama: [], peringatan: ['Gugus kendali mutu (GKM) belum ditetapkan'] });
  const k = [{ jabatan: 'koordinator_ta', mulai: '2026-01-01', selesai: '2026-12-01', dosen: { nama: 'Budi' } }];
  const p = penanggungJawab(k, 'koordinator_ta', kini);
  assert.deepEqual(p.nama, ['Budi']);
  assert.deepEqual(p.peringatan, ['SK Budi belum dicatat', 'penugasan Budi berakhir 2026-12-01']);
});

test('antrean dan keterlambatan per bidang', () => {
  const d = {
    koordinator: [{ jabatan: 'koordinator_kp', mulai: '2026-01-01', nomor_sk: 'SK/1', dosen: { nama: 'Adi' } }],
    pengajuan: [{ jenis: 'kp', status: 'admin', diperbarui: '2026-11-01T00:00:00Z' }, { jenis: 'kp', status: 'admin', diperbarui: '2026-11-16T00:00:00Z' },
                { jenis: 'ta', status: 'admin', diperbarui: '2026-11-16T00:00:00Z' }, { jenis: 'surat', status: 'admin', diperbarui: '2026-11-17T00:00:00Z' }],
    jadwal: [{ status: 'terjadwal', tanggal: '2026-11-20' }, { status: 'selesai', hasil: 'lulus_revisi', batas_revisi: '2026-11-10', tanggal: '2026-10-01' }],
    temuan: [{ status: 'terbuka', tenggat: '2026-11-01' }, { status: 'ditutup', tenggat: '2026-01-01' }],
    tindak: [{ status: 'terbuka', tenggat: '2026-12-01' }], karya: [{ status: 'diajukan' }], kabar: [],
  };
  const r = ringkasDasbor(d, kini), cari = (b, l) => r.find(x => x.bidang === b).item.find(i => i.label === l);
  assert.deepEqual(cari('Kerja Praktik/Magang', 'Pengajuan menunggu koordinator').n, 2);
  assert.equal(cari('Kerja Praktik/Magang', 'Pengajuan menunggu koordinator').lewat, 1);          // > 7 hari
  assert.equal(cari('Tugas Akhir', 'Seminar/sidang 14 hari ke depan').n, 1);
  assert.equal(cari('Tugas Akhir', 'Revisi belum selesai').lewat, 1);
  assert.equal(cari('Mutu dan akreditasi', 'Temuan AMI belum selesai').lewat, 1);
  assert.equal(cari('Administrasi prodi', 'Permohonan surat mahasiswa').n, 1);
  assert.deepEqual(r.find(x => x.bidang === 'Kerja Praktik/Magang').pj, { nama: ['Adi'], peringatan: [] });
  assert.deepEqual(r.find(x => x.bidang === 'Mutu dan akreditasi').pj.peringatan, ['Gugus kendali mutu (GKM) belum ditetapkan']);
});

test('O1: evaluasi pembelajaran di bidang Mutu dan akreditasi', () => {
  const r = ringkasDasbor({ perluTL: [{}, {}], tanpaBaris: [{}], tindakEval: [{ status: 'terbuka', tenggat: '2026-11-01' }, { status: 'selesai' }] }, kini);
  const m = r.find(x => x.bidang === 'Mutu dan akreditasi').item, cari = l => m.find(i => i.label.startsWith(l));
  assert.deepEqual([cari('Evaluasi pembelajaran perlu').n, cari('Evaluasi pembelajaran perlu').lewat], [2, 2]);
  assert.equal(cari('MK dengan CPL').n, 1);
  assert.deepEqual([cari('Tindak lanjut evaluasi').n, cari('Tindak lanjut evaluasi').lewat], [1, 1]);
});

test('beban bimbingan (109): TA dibanding dosen se-KK, KP/uji/lomba dibanding semua, tanda kuota', async () => {
  const { ringkasBeban } = await import('../../site/dasbor.js');
  const kk = [{ kode: 'STR', nama: 'Struktur' }, { kode: 'AIR', nama: 'Air' }];
  const r = (nama, kk, o = {}) => ({ dosen_id: nama, nama, kk, kp: 0, kp_selesai: 0, kp_kuota: null, ta: 0, ta_lulus: 0, uji: 0, lomba: 0, ...o });
  const B = ringkasBeban([r('Ani', 'AIR', { ta: 8 }), r('Budi', 'AIR', { ta: 6 }), r('Cici', 'STR', { ta: 1, kp: 9, kp_kuota: 5 }),
    r('Dedi', 'STR', { ta: 1, kp: 5, kp_kuota: 5 }), r('Eko', 'STR', { ta: 6 }), r('Fani', 'XXX', { ta: 0 })], kk);
  assert.deepEqual(B.baris.map(x => [x.nama, x.kk]), [['Cici', 'STR'], ['Dedi', 'STR'], ['Eko', 'STR'], ['Ani', 'AIR'], ['Budi', 'AIR'], ['Fani', '']]);
  const t = Object.fromEntries(B.baris.map(x => [x.nama, x]));
  // TA 8 di AIR (rata 7) tidak tinggi; TA 6 di STR (rata 2,7) tinggi.
  assert.equal(t.Ani.tinggi.ta, false); assert.equal(t.Eko.tinggi.ta, true);
  assert.equal(t.Cici.tinggi.kp, true); assert.equal(t.Cici.kuota, 'lebih'); assert.equal(t.Dedi.kuota, 'penuh'); assert.equal(t.Eko.kuota, '');
  assert.deepEqual(B.kelompok.map(g => [g.kode, g.n, g.rata_ta]), [['STR', 3, 2.7], ['AIR', 2, 7], ['', 1, 3.7]]);
  assert.equal(B.rata.kp, 2.3);
});

test('beban bimbingan: dosen non-DTPS tanpa bimbingan disembunyikan dan tidak ikut rata-rata', async () => {
  const { ringkasBeban } = await import('../../site/dasbor.js');
  const r = (nama, o = {}) => ({ dosen_id: nama, nama, kk: '', kp: 0, kp_selesai: 0, kp_kuota: null, ta: 0, ta_lulus: 0, uji: 0, lomba: 0, ...o });
  const B = ringkasBeban([r('Ani', { ta: 2 }), r('Budi'), r('Luar'), r('LuarUji', { uji: 1 })], [], new Set(['Luar', 'LuarUji']));
  assert.deepEqual(B.baris.map(x => x.nama), ['Ani', 'Budi', 'LuarUji']);   // DTPS 0 tetap; non-DTPS 0 hilang
  assert.equal(B.rata.ta, 0.7);
});

test('kesehatan sistem (125): label, kelas, dan waktu relatif', async () => {
  const { ringkasKesehatan, lalu } = await import('../../site/dasbor.js');
  const kini = new Date('2026-11-23T03:00:00Z');
  assert.equal(lalu('2026-11-23T02:30:00Z', kini), '30 menit lalu');
  assert.equal(lalu('2026-11-22T03:00:00Z', kini), '24 jam lalu');
  assert.equal(lalu('2026-11-19T03:00:00Z', kini), '4 hari lalu');
  assert.equal(lalu(null, kini), '—');
  const k = ringkasKesehatan({ perlu_dicek: 1, basis_data_mb: 12.3, butir: [
    { kunci: 'cadangan', label: 'Cadangan', waktu: '2026-11-23T02:00:00Z', status: 'baik' },
    { kunci: 'hitung_cpl', label: 'Hitung CPL', waktu: null, status: 'belum_ada' },
    { kunci: 'situs_terbit', label: 'Terbit', waktu: null, status: 'info' }] }, kini);
  assert.deepEqual(k.butir.map(b => [b.teks, b.kelas, b.kapan]), [['Baik', 'ok', '1 jam lalu'], ['Belum pernah melapor', 'awas', '—'], ['Info', 'info', '—']]);
  assert.equal(k.perlu, 1); assert.equal(k.mb, 12.3);
  assert.deepEqual(ringkasKesehatan(null).butir, []);
});

test('kesehatan sistem (184): versi Code.gs dibandingkan dengan repo', async () => {
  const { ringkasKesehatan, versiAppsScript } = await import('../../site/dasbor.js');
  const kini = new Date('2026-11-26T03:00:00Z');
  const x = v => ({ perlu_dicek: 0, apps_script_versi: v, butir: [
    { kunci: 'apps_script', label: 'Pemicu Apps Script', waktu: '2026-11-26T02:30:00Z', status: 'baik', rinci: 'sisa kuota email hari ini 90' }] });
  const sama = ringkasKesehatan(x('abc12345'), kini, 'abc12345');
  assert.equal(sama.perlu, 0); assert.equal(sama.butir[0].kelas, 'ok');
  assert.equal(sama.butir[0].rinci, 'sisa kuota email hari ini 90 · Code.gs terbaru (versi abc12345)');
  const beda = ringkasKesehatan(x('lama0000'), kini, 'abc12345');
  assert.equal(beda.perlu, 1); assert.equal(beda.butir[0].teks, 'Perlu dicek');
  assert.match(beda.butir[0].rinci, /versi lama0000, di repo abc12345: tempel ulang/);
  const belum = ringkasKesehatan(x(null), kini, 'abc12345');
  assert.equal(belum.perlu, 1); assert.match(belum.butir[0].rinci, /belum melaporkan versi/);
  assert.equal(ringkasKesehatan(x('lama0000'), kini).perlu, 0);              // tanpa versi repo: tidak dinilai
  assert.equal(versiAppsScript('a', null), null);
});

test('namaPeramban dan ringkasGalat (237)', async () => {
  const { namaPeramban, ringkasGalat } = await import('../../site/dasbor.js');
  assert.equal(namaPeramban('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36'), 'Chrome · Android');
  assert.equal(namaPeramban('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/130 Safari/537.36 Edg/130'), 'Edge · Windows');
  assert.equal(namaPeramban('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit Version/17 Mobile Safari/604.1'), 'Safari · iOS');
  assert.equal(namaPeramban(''), 'tidak dikenal');
  const g = ringkasGalat([{ id: 1, selesai: true, jumlah: 9, terakhir: '2026-12-03' }, { id: 2, selesai: false, jumlah: 2, terakhir: '2026-12-01' },
    { id: 3, selesai: false, jumlah: 1, terakhir: '2026-12-02' }]);
  assert.deepEqual(g.buka.map(r => r.id), [3, 2]);
  assert.equal(g.selesai, 1);
  assert.equal(g.kejadian, 3);
});

// Benang energi (pemilik 2026-12-08): kata kunci config, per KK per TS.
test('benang energi: cocok frasa utuh, per KK, TA per mahasiswa', () => {
  assert.equal(cocokEnergi(['plts', 'panas bumi'], 'Potensi PLTS terapung di waduk'), true);
  assert.equal(cocokEnergi(['plts'], 'Analisis PLTSA'), false);
  assert.equal(cocokEnergi(['panas bumi'], 'Lereng tapak Panas-Bumi'), true);
  assert.equal(tsTanggal('2026-08-31T18:00:00Z'), 2027);   // 1 Sep WIB
  assert.equal(tsTanggal('2026-08-31T10:00:00Z'), 2026);
  const D = {
    situs: { kata_energi: ['energi', 'PLTS', 'kilang'], kelompok_keahlian: [{ kode: 'AIR', nama: 'SDA' }, { kode: 'STR', nama: 'Struktur' }] },
    dosen: [{ slug: 'a', nama: 'Ani', kelompok: 'AIR', topik_keahlian: ['ENR05'] }, { slug: 'b', nama: 'Budi', kelompok: 'STR' }],
    keahlian_baku: { topik: [{ kode: 'ENR05', bidang: 'ENR' }, { kode: 'AIR01', bidang: 'AIR' }] },
    publikasi: [{ judul: 'PLTS terapung', tahun_ts: 2027, penulis: [{ slug: 'a' }, { slug: 'b' }] },
                { judul: 'Banjir kota', tahun_ts: 2027, penulis: [{ slug: 'a' }] },
                { judul: 'Kilang lama', tahun_ts: 2020, penulis: [{ slug: 'b' }] }],
    kegiatan: [{ kategori: 'pkm', judul: 'Hemat energi sekolah', tahun_ts: 2026, penulis: [{ slug: 'b' }] },
               { kategori: 'lain', judul: 'Energi lain', tahun_ts: 2027, penulis: [{ slug: 'b' }] }],
    luaran_dosen: [{ judul: 'Smart Lighting Energi Surya', tahun_ts: 2027, dosen: ['Ani'] }] };
  const ta = [
    { nim: '1', dibuat: '2026-10-01T00:00:00Z', pembimbing_id: 'u2', judul: 'Fondasi tangki kilang', kk_ta: 'AIR' },
    { nim: '1', dibuat: '2026-11-01T00:00:00Z', pembimbing_id: 'u2', judul: 'Fondasi tangki kilang revisi' },
    { nim: '2', dibuat: '2026-10-05T00:00:00Z', pembimbing_id: 'u2', judul: 'Perkerasan jalan' },
    { nim: '3', dibuat: '2026-10-05T00:00:00Z', pembimbing_id: 'u9', judul: 'Energi pasang surut' }];
  const E = ringkasEnergi(D, ta, new Map([['u2', 'STR']]), [2027, 2026, 2025]);
  const air = E.baris.find(r => r.kode === 'AIR'), str = E.baris.find(r => r.kode === 'STR'), tanpa = E.baris.find(r => r.kode === '');
  assert.deepEqual(air.per[2027], { n: 3, jenis: { publikasi: 1, luaran: 1, ta: 1 } });   // TA nim 1 memakai kk_ta, sekali
  assert.deepEqual(str.per[2027], { n: 1, jenis: { publikasi: 1 } });
  assert.deepEqual(str.per[2026], { n: 1, jenis: { pkm: 1 } });
  assert.equal(tanpa.per[2027].n, 1);                    // pembimbing tanpa KK
  assert.deepEqual(air.dosen, ['Ani']); assert.deepEqual(str.dosen, []);
  assert.equal(E.item.length, 5);                        // kilang 2020 di luar TS; kategori lain diabaikan
  assert.equal(E.item.find(i => i.jenis === 'ta' && i.kk[0] === 'AIR').judul, 'Fondasi tangki kilang revisi');
  assert.equal(ringkasEnergi({ situs: {} }, [], new Map(), [2027]), null);
});
