// Ruang kerja tahap 3 (pemilik 2026-11-20): kelompok menu baru dan pintasan per peran/jabatan (site/menu.js).
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document ??= { querySelector: () => null, querySelectorAll: () => [], title: '' };
const { MODUL, PINTASAN, pintasanUntuk, halamanBoleh, bolehBuka, denganSub } = await import('../../site/menu.js');
const { ikonHalaman, warnaHalaman } = await import('../../site/beranda-kerja.js');

const dosen = { peran: 'dosen', aktif: true, koordinator: [] };
const daftar = s => pintasanUntuk(s).map(g => [g.label, g.halaman.map(h => h.href)]);

// Menu ringkas (pemilik 2026-11-27): 6 kelompok di bilah atas dengan subjudul; sebelumnya alur kerja (2026-11-23).
test('enam kelompok di bilah, halaman di kelompok dan subjudul yang logis', () => {
  assert.deepEqual(MODUL.filter(m => m.atas !== false).map(m => m.judul),
    ['Data saya', 'Pengajaran', 'Mahasiswa', 'Riset dan kegiatan', 'Mutu dan pemantauan', 'Pengelolaan']);
  const di = href => MODUL.flatMap(m => m.halaman.filter(h => h.href === href).map(h => [m.judul, h.sub || '']));
  assert.deepEqual(di('rps.html'), [['Pengajaran', 'Mata kuliah']]);
  assert.deepEqual(di('kelas.html'), [['Pengajaran', 'Penyusunan']]);
  assert.deepEqual(di('rps-kurikulum.html'), [['Pengajaran', 'Kurikulum dan CPL']]);
  assert.deepEqual(di('jadwal-berhalangan.html'), [['Data saya', '']]);
  assert.deepEqual(di('perwalian.html'), [['Mahasiswa', 'Bimbingan']]);
  assert.deepEqual(di('rekap-kp.html'), [['Mahasiswa', 'Koordinasi']]);
  assert.deepEqual(di('rapat.html'), [['Riset dan kegiatan', 'Kegiatan']]);
  assert.deepEqual(di('grafik.html'), [['Mutu dan pemantauan', 'Akreditasi']]);
  assert.deepEqual(di('dasbor.html'), [['Mutu dan pemantauan', 'Pemantauan']]);
  assert.deepEqual(di('pemakaian.html'), [['Pengelolaan', '']]);
  assert.deepEqual(di('panduan.html'), [['Bantuan', '']]);
  assert.deepEqual(MODUL.find(m => m.judul === 'Pengajaran').halaman.map(h => h.href).slice(0, 5),
    ['mk-saya.html', 'cpmk.html', 'rps.html', 'nilai-cpl.html', 'jurnal-kuliah.html']);
  // 2026-12-02 (e): Silabus di Kurikulum dan CPL, sebelum Ekuivalensi.
  assert.deepEqual(di('silabus.html'), [['Pengajaran', 'Kurikulum dan CPL']]);
  // Satu halaman satu kelompok (menu dan pencarian tidak dobel); subjudul satu blok per kelompok.
  const semua = MODUL.flatMap(m => m.halaman.map(h => h.href));
  assert.equal(new Set(semua).size, semua.length);
  for (const m of MODUL) {
    const subs = denganSub(m.halaman).map(([s]) => s).filter(Boolean);
    assert.equal(new Set(subs).size, subs.length, m.judul);
  }
});

test('denganSub: subjudul hanya pada halaman pertama tiap sub sesudah penyaringan', () => {
  const hs = [{ href: 'a', sub: 'X' }, { href: 'b', sub: 'X' }, { href: 'c', sub: 'Y' }, { href: 'd' }];
  assert.deepEqual(denganSub(hs).map(([s]) => s), ['X', '', 'Y', '']);
  assert.deepEqual(denganSub(hs.slice(1)).map(([s]) => s), ['X', 'Y', '']);
});

test('semua pintasan menunjuk halaman di MODUL', () => {
  const ada = new Set(MODUL.flatMap(m => m.halaman.map(h => h.href)));
  for (const p of PINTASAN) for (const h of p.href) assert.ok(ada.has(h), `${p.label}: ${h}`);
});

test('pintasan dosen biasa, koordinator KP, GKM, admin, asesor; tanpa pengulangan', () => {
  // 268 (pemilik 2026-12-05): dosen juga mengajukan dokumen untuk ditandatangani Kaprodi (Data saya, bukan Pengelolaan).
  assert.deepEqual(daftar(dosen), [['Dosen', ['profil.html', 'karya.html', 'mk-saya.html', 'rps.html', 'nilai-cpl.html', 'pengajuan-mahasiswa.html', 'ruang-ta.html', 'kalender.html', 'jadwal-berhalangan.html',
    'tanda-tangan-dokumen.html#menunggu']]]);
  // Dua entri bernama sama (Data saya untuk dosen, Pengelolaan untuk admin/Kaprodi): keduanya tetap boleh membuka halaman.
  for (const s of [dosen, { peran: 'admin', aktif: true, koordinator: [] }, { ...dosen, koordinator: ['kaprodi'] }])
    assert.equal(bolehBuka(s, 'tanda-tangan-dokumen.html#menunggu'), true, JSON.stringify(s));
  assert.equal(bolehBuka({ peran: 'asesor', aktif: true, koordinator: [] }, 'tanda-tangan-dokumen.html'), false);
  const kp = daftar({ ...dosen, koordinator: ['koordinator_kp'] });
  assert.deepEqual(kp[0], ['Koordinator KP/Magang', ['pengajuan-mahasiswa.html', 'bimbingan-saya.html', 'rekap-kp.html', 'jadwal-berhalangan.html',
    'kelola-layanan-mahasiswa.html']]);   // 2026-12-02 (d)
  assert.ok(!kp[1][1].includes('pengajuan-mahasiswa.html'));   // sudah di kelompok jabatan
  const gkm = daftar({ ...dosen, koordinator: ['gkm'] });
  assert.equal(gkm[0][0], 'Gugus kendali mutu (GKM)'); assert.ok(gkm[0][1].includes('mutu-data.html'));
  const adm = daftar({ peran: 'admin', aktif: true, koordinator: [] });
  assert.equal(adm[0][0], 'Admin prodi'); assert.ok(adm[0][1].includes('verifikasi.html'));
  // 2026-12-02 (b): admin bukan dosen tanpa kelompok Dosen dan tanpa halaman pekerjaan dosen di menu; admin dosen tetap.
  assert.deepEqual(adm.map(g => g[0]), ['Admin prodi']);
  assert.ok(adm[0][1].includes('jadwal-berhalangan.html') && adm[0][1].includes('koordinator.html'));
  const menuAdm = halamanBoleh({ peran: 'admin', aktif: true, koordinator: [] }).flatMap(m => m.halaman.map(h => h.href));
  ['mk-saya.html', 'bimbingan-saya.html'].forEach(h => assert.ok(!menuAdm.includes(h), h));
  // 2026-12-16 (pemilik): hak admin bukan dosen sama dengan admin dosen; ia membantu mengisi karya dosen lain.
  ['karya.html', 'tinjauan-rps.html'].forEach(h => assert.ok(menuAdm.includes(h), h));
  assert.ok(adm[0][1].includes('karya.html'));
  const admDosen = daftar({ peran: 'admin', aktif: true, dtps: true, koordinator: [] });
  assert.deepEqual(admDosen.map(g => g[0]), ['Admin prodi', 'Dosen']);
  // (a) Kaprodi: Dasbor, Pengajuan, Pemakaian; (c) Kalab: inventaris dan karier.
  const kap = daftar({ ...dosen, koordinator: ['kaprodi'] });
  ['dasbor.html', 'pengajuan-mahasiswa.html', 'pemakaian.html'].forEach(h => assert.ok(kap[0][1].includes(h), h));
  assert.deepEqual(daftar({ ...dosen, koordinator: ['kepala_lab'] })[0], ['Kepala laboratorium', ['kelola-laboratorium.html', 'kelola-permintaan-uji.html', 'lab-inventaris.html', 'kelola-karier.html']]);
  const as = daftar({ peran: 'asesor', koordinator: [] });
  assert.deepEqual(as.map(g => g[0]), ['Asesor']);
  assert.ok(!as[0][1].includes('pengajuan-mahasiswa.html'));
  for (const s of [dosen, { peran: 'admin', koordinator: ['gkm', 'kaprodi', 'koordinator_kp'] }]) {
    const hs = pintasanUntuk(s).flatMap(g => g.halaman.map(h => h.href));
    assert.equal(new Set(hs).size, hs.length);
    const boleh = new Set(halamanBoleh(s).flatMap(m => m.halaman.map(h => h.href)));
    hs.forEach(h => assert.ok(boleh.has(h), h));
  }
});

// Menu per peran (pemilik 2026-11-26): dosen biasa hanya pekerjaannya; fitur koordinator untuk jabatannya dan admin.
test('menu per peran: dosen biasa tanpa fitur koordinator, halaman tetap bisa dibuka lewat tautan', () => {
  const kel = s => Object.fromEntries(halamanBoleh(s).map(m => [m.judul, m.halaman.map(h => h.href.split(/[?#]/)[0])]));
  // Halaman per subjudul (menu ringkas 2026-11-27): 'Mahasiswa/Koordinasi' dsb.
  const sub = (s, g, x) => halamanBoleh(s).find(m => m.judul === g)?.halaman.filter(h => h.sub === x).map(h => h.href.split(/[?#]/)[0]);
  const d = kel({ ...dosen, dtps: true });
  assert.deepEqual(d['Mahasiswa'], ['bimbingan-saya.html', 'persetujuan-yudisium.html', 'pengajuan-mahasiswa.html', 'ruang-ta.html', 'bimbingan-ta.html', 'penilaian-ta.html', 'perwalian.html',
    'daftar-mahasiswa.html']);
  for (const j of ['Mutu dan pemantauan', 'Pengelolaan']) assert.equal(d[j], undefined, j);
  for (const h of ['koordinator-mk.html', 'kelas.html']) assert.ok(!d['Pengajaran'].includes(h), h);
  assert.equal(bolehBuka({ ...dosen, dtps: true }, 'rekap-ta.html'), true);   // dari Tugas saya / halaman Tugas Akhir
  assert.deepEqual(sub({ ...dosen, dtps: true, koordinator: ['koordinator_ta'] }, 'Mahasiswa', 'Koordinasi'),
    ['mahasiswa-ta.html', 'rekap-ta.html', 'kelola-layanan-mahasiswa.html']);   // 249: Daftar mahasiswa TA
  assert.ok(!(sub({ ...dosen, dtps: true }, 'Mahasiswa', 'Koordinasi') || []).includes('mahasiswa-ta.html'));   // dosen biasa: tidak di menu
  assert.equal(bolehBuka({ ...dosen, dtps: true }, 'mahasiswa-ta.html'), true);   // tetap bisa dibuka (mahasiswa bimbingannya saja)
  const kp = kel({ ...dosen, dtps: true, koordinator: ['kaprodi'] });
  assert.ok(kp['Pengajaran'].includes('koordinator-mk.html') && kp['Mutu dan pemantauan'].includes('skor.html'));
  assert.deepEqual(sub({ peran: 'admin', dtps: true, aktif: true, koordinator: [] }, 'Mahasiswa', 'Koordinasi'),
    ['mahasiswa-ta.html', 'rekap-ta.html', 'rekap-kp.html', 'kelola-layanan-mahasiswa.html', 'kelola-karier.html']);
  // Kelola karier dan asisten (202): pembina kemahasiswaan dan kepala lab, bukan koordinator TA/KP.
  assert.ok(sub({ ...dosen, dtps: true, koordinator: ['pembina_kemahasiswaan'] }, 'Mahasiswa', 'Koordinasi').includes('kelola-karier.html'));
  assert.ok(sub({ ...dosen, dtps: true, koordinator: ['kepala_lab'] }, 'Mahasiswa', 'Koordinasi').includes('kelola-karier.html'));
  const ases = kel({ peran: 'asesor', aktif: true, koordinator: [] });
  assert.ok(ases['Mutu dan pemantauan'].includes('skor.html') && ases['Mahasiswa'].includes('rekap-kp.html'));
});

test('ikon pintasan (2026-12-07): tiap pintasan bawaan punya ikon sendiri (bukan kisi) dan warna yang sah', () => {
  const kisi = ikonHalaman('tidak-ada.html'), WARNA = new Set(['layanan', 'mhs', 'jadwal', 'dosen', 'kurikulum', 'pantau']);
  for (const h of new Set(PINTASAN.flatMap(p => p.href))) {
    assert.notEqual(ikonHalaman(h), kisi, h);
    assert.ok(WARNA.has(warnaHalaman(h)), h);
  }
  // Dulu sama-sama kisi atau jam; sekarang berbeda.
  assert.notEqual(ikonHalaman('tanda-tangan-dokumen.html'), ikonHalaman('yudisium.html'));
  assert.notEqual(ikonHalaman('jadwal-kuliah.html'), ikonHalaman('jadwal-berhalangan.html'));
  assert.equal(warnaHalaman('dasbor.html'), 'pantau');
});
