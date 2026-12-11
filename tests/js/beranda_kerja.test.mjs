// site/beranda-kerja.js (pemilik 2026-12-02, halaman depan ruang kerja tahap 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { sapaan, ringkasTugas, saringTugas, ikonHalaman, PERSETUJUAN } from '../../site/beranda-kerja.js';

test('sapaan menurut jam WIB', () => {
  assert.equal(sapaan(new Date('2026-12-02T00:30:00Z')), 'Selamat pagi');    // 07.30 WIB
  assert.equal(sapaan(new Date('2026-12-02T05:00:00Z')), 'Selamat siang');   // 12.00
  assert.equal(sapaan(new Date('2026-12-02T09:00:00Z')), 'Selamat sore');    // 16.00
  assert.equal(sapaan(new Date('2026-12-02T13:00:00Z')), 'Selamat malam');   // 20.00
});

const XS = [{ jenis: 'karya', tingkat: 'lewat' }, { jenis: 'pengajuan_mhs', tingkat: 'dekat' }, { jenis: 'bimbingan_ta', tingkat: 'biasa' },
  { jenis: 'ami', tingkat: 'biasa' }, { jenis: 'review', tingkat: 'lewat' }];

test('ringkasTugas: empat angka dan kelompok urgensi', () => {
  const r = ringkasTugas(XS);
  assert.deepEqual([r.lewat, r.dekat, r.setuju, r.semua], [2, 1, 3, 5]);
  assert.deepEqual(Object.values(r.kelompok).map(x => x.length), [2, 1, 2]);
  assert.ok(PERSETUJUAN.has('pengajuan_mhs') && !PERSETUJUAN.has('karya'));
  assert.deepEqual(ringkasTugas([]).semua, 0);
});

test('saringTugas dari angka yang diklik', () => {
  assert.equal(saringTugas(XS, 'lewat').length, 2);
  assert.equal(saringTugas(XS, 'dekat').length, 1);
  assert.deepEqual(saringTugas(XS, 'setuju').map(x => x.jenis), ['pengajuan_mhs', 'bimbingan_ta', 'review']);
  assert.equal(saringTugas(XS, null).length, 5);
});

test('ikonHalaman: SVG dekoratif, kisi untuk halaman tak terdaftar', () => {
  assert.match(ikonHalaman('rps.html?kur=K26'), /^<svg class="ikon"[^>]*aria-hidden="true">/);
  assert.notEqual(ikonHalaman('kalender.html?saya=1'), ikonHalaman('rps.html'));
  assert.equal(ikonHalaman('tidak-ada.html'), ikonHalaman('lain.html'));
});

test('pekanIni: hari ini sampai Minggu, libur jadi tanda hari, urut sepanjang hari lalu jam (tahap 2)', async () => {
  const { pekanIni, catatTerakhir, MAKS_TERAKHIR } = await import('../../site/beranda-kerja.js');
  const kini = new Date('2026-12-03T01:00:00Z');   // Kamis 3 Des 2026, 08.00 WIB
  const A = [{ sumber: 'kuliah', judul: 'Mekanika Tanah A', mulai: '2026-12-03', jamMulai: '13:00' },
    { sumber: 'kegiatan', judul: 'Yudisium', mulai: '2026-12-03' }, { sumber: 'rapat', judul: 'Rapat prodi', mulai: '2026-12-04', jamMulai: '09:00' },
    { sumber: 'libur', judul: 'Cuti bersama', mulai: '2026-12-05', selesai: '2026-12-05' }, { sumber: 'rapat', judul: 'Lalu', mulai: '2026-12-01' },
    { sumber: 'rapat', judul: 'Pekan depan', mulai: '2026-12-07' }];
  const h = pekanIni(A, kini);
  assert.deepEqual(h.map(x => [x.label, x.libur, x.acara.map(a => a.judul)]),
    [['Hari ini', '', ['Yudisium', 'Mekanika Tanah A']], ['Besok', '', ['Rapat prodi']], ['Sab 5/12', 'Cuti bersama', []]]);
  assert.equal(pekanIni(A, new Date('2026-12-06T02:00:00Z')).length, 0);   // Minggu: hanya hari itu
  // catatTerakhir: depan, tanpa ganda, maksimal.
  let xs = [];
  for (let i = 0; i < 8; i++) xs = catatTerakhir(xs, `h${i}.html`, `H${i}`, i);
  assert.equal(xs.length, MAKS_TERAKHIR);
  xs = catatTerakhir(xs, 'h5.html', 'H5', 99);
  assert.deepEqual(xs.slice(0, 3).map(x => x.href), ['h5.html', 'h7.html', 'h6.html']);
  assert.equal(new Set(xs.map(x => x.href)).size, xs.length);
  assert.deepEqual(catatTerakhir(xs, '', 'x'), xs);
});

test('acaraSidangTa: hanya yang mencantumkan NIDN saya, jam dari teks, bukan riwayat/batal', async () => {
  const { acaraSidangTa, kumpulkanAcara } = await import('../../site/kalender.js');
  const rows = [{ id: 1, tahap: 'sidang_akhir', nama_mahasiswa: 'Mhs A', pembimbing: ['111'], penguji: ['222'], tanggal: '2026-12-09', jam: '09.00–10.30', ruang: 'R1', status: 'terjadwal' },
    { id: 2, tahap: 'seminar_proposal', nama_mahasiswa: 'Mhs B', pembimbing: ['333'], penguji: ['111'], tanggal: '2026-12-10', jam: null, status: 'terjadwal' },
    { id: 3, tahap: 'sidang_akhir', nama_mahasiswa: 'Mhs C', pembimbing: ['111'], penguji: [], tanggal: '2026-12-11', status: 'batal' },
    { id: 4, tahap: 'sidang_akhir', nama_mahasiswa: 'Mhs D', pembimbing: ['111'], penguji: [], tanggal: '2025-01-11', status: 'terjadwal', riwayat: true }];
  const a = acaraSidangTa(rows, '111');
  assert.deepEqual(a.map(x => [x.judul, x.jamMulai, x.jamSelesai, x.ket]),
    [['Sidang akhir: Mhs A', '09:00', '10:30', 'Anda pembimbing'], ['Seminar proposal: Mhs B', null, null, 'Anda penguji']]);
  assert.deepEqual(acaraSidangTa(rows, ''), []);
  const k = kumpulkanAcara({ sidangTa: a }, { id: 'x', peran: 'dosen' });
  assert.deepEqual(k.map(x => [x.sumber, x.href]), [['sidang_ta', 'ruang-ta.html'], ['sidang_ta', 'ruang-ta.html']]);
});

test('kalender-saya.js bisa diimpor tanpa peramban', async () => {
  const m = await import('../../site/kalender-saya.js');
  assert.equal(typeof m.muatPekanSaya, 'function');
});

test('Pintasan saya (242, tahap 3): susun, draf awal, geser', async () => {
  const { susunPintasanSaya, drafPintasan, geserPintasan, MAKS_PINTASAN } = await import('../../site/beranda-kerja.js');
  const semua = [{ href: 'rps.html', judul: 'RPS' }, { href: 'kalender.html?saya=1', judul: 'Kalender saya' }, { href: 'profil.html', judul: 'Profil saya' }];
  assert.deepEqual(susunPintasanSaya(['kalender.html?saya=1', 'hilang.html', 'rps.html', 'rps.html'], semua)[0].halaman.map(h => h.href),
    ['kalender.html?saya=1', 'rps.html']);   // halaman yang tidak boleh dan ganda dibuang
  assert.deepEqual(susunPintasanSaya([], semua), []);
  assert.deepEqual(susunPintasanSaya(['hilang.html'], semua), []);
  const bawaan = [{ label: 'Dosen', halaman: [{ href: 'profil.html' }, { href: 'rps.html' }] }, { label: 'Lain', halaman: [{ href: 'rps.html' }] }];
  assert.deepEqual(drafPintasan(null, bawaan, semua), ['profil.html', 'rps.html']);
  assert.deepEqual(drafPintasan(['hilang.html'], bawaan, semua), ['profil.html', 'rps.html']);
  assert.deepEqual(drafPintasan(['rps.html'], bawaan, semua), ['rps.html']);
  assert.deepEqual(geserPintasan(['a', 'b', 'c'], 2, -1), ['a', 'c', 'b']);
  assert.deepEqual(geserPintasan(['a', 'b', 'c'], 0, -1), ['a', 'b', 'c']);
  assert.equal(MAKS_PINTASAN, 24);
});

test('simpanan Tugas saya/Pekan ini: per akun, kedaluwarsa 12 jam, terhapus saat keluar; rentang pekan', async () => {
  const { bacaSimpanan, tulisSimpanan, hapusSimpanan, rentangPekan, AWALAN_SIMPANAN } = await import('../../site/beranda-kerja.js');
  const m = new Map(), st = { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k),
    key: i => [...m.keys()][i] ?? null, get length() { return m.size; } };
  tulisSimpanan(st, 'a', { tugas: [{ judul: 'x' }], pekan: [] }, 1000);
  st.setItem('rk-terakhir', '[]');
  assert.equal(bacaSimpanan(st, 'a', 1000 + 3600e3).tugas[0].judul, 'x');
  assert.equal(bacaSimpanan(st, 'b', 2000), null);                       // akun lain
  assert.equal(bacaSimpanan(st, 'a', 1000 + 13 * 3600e3), null);         // lewat 12 jam
  st.setItem(AWALAN_SIMPANAN + 'c', '{rusak');
  assert.equal(bacaSimpanan(st, 'c'), null);
  hapusSimpanan(st);
  assert.deepEqual([...m.keys()], ['rk-terakhir']);                      // hanya simpanan ruang kerja yang dihapus
  assert.equal(bacaSimpanan({ getItem: () => { throw new Error('diblokir'); } }, 'a'), null);
  assert.deepEqual(rentangPekan(new Date('2026-12-02T13:00:00Z')), { dari: '2026-12-02', sampai: '2026-12-06' });   // Rabu malam WIB
  assert.deepEqual(rentangPekan(new Date('2026-12-06T03:00:00Z')), { dari: '2026-12-06', sampai: '2026-12-06' });   // Minggu
});
