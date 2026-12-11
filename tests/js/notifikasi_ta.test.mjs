// Notifikasi tahapan TA dan email koordinasi jadwal (patch 251, pemilik 2026-12-03): site/ta-koordinasi.js dan apps-script/Code.gs
// (mhs_terima, mhs_kabari peristiwa penguji/hasil, ta_koordinasi).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { hariKerjaBerikut, luangDosen, teksKoordinasi } from '../../site/ta-koordinasi.js';

test('7 working days start the day after today and skip weekends (or follow the configured lecture days)', () => {
  assert.deepEqual(hariKerjaBerikut('2026-12-04', 7),   // Jumat
    ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14', '2026-12-15']);
  assert.deepEqual(hariKerjaBerikut('2026-12-04', 3, [1, 3]), ['2026-12-07', '2026-12-09', '2026-12-14']);
});

test('free time per lecturer: empty lecture slots, adjacent slots merged, busy slots of others ignored', () => {
  const slot = [{ id: 1, mulai: '07:30', selesai: '09:00' }, { id: 2, mulai: '09:20', selesai: '10:50' },
    { id: 3, mulai: '11:00', selesai: '12:30' }, { id: 4, mulai: '13:30', selesai: '15:00' }];
  const sibuk = [{ tanggal: '2026-12-07', slot_id: 2, n: 1, dosen: ['a'] }, { tanggal: '2026-12-07', slot_id: 4, n: 1, dosen: ['b'] },
    { tanggal: '2026-12-08', slot_id: 1, n: 1, dosen: ['a'] }, { tanggal: '2026-12-08', slot_id: 2, n: 1, dosen: ['a'] },
    { tanggal: '2026-12-08', slot_id: 3, n: 1, dosen: ['a'] }, { tanggal: '2026-12-08', slot_id: 4, n: 1, dosen: ['a'] }];
  const l = luangDosen({ tanggal: ['2026-12-07', '2026-12-08'], slot, sibuk, dosenId: 'a' });
  assert.deepEqual(l, [{ tanggal: '2026-12-07', rentang: [{ mulai: '07.30', selesai: '09.00' }, { mulai: '11.00', selesai: '12.30' },
    { mulai: '13.30', selesai: '15.00' }] }, { tanggal: '2026-12-08', rentang: [] }]);
  // 09.00 -> 09.20 (20 menit) tidak bersambung; 10.50 -> 11.00 bersambung (celah <= 15 menit)
  assert.deepEqual(luangDosen({ tanggal: ['2026-12-09'], slot, sibuk: [], dosenId: 'a' })[0].rentang,
    [{ mulai: '07.30', selesai: '09.00' }, { mulai: '09.20', selesai: '12.30' }, { mulai: '13.30', selesai: '15.00' }]);
});

test('email text: common slots first, then each lecturer, outside examiner flagged, unfilled schedules named', () => {
  const t = teksKoordinasi({ p: { nama: 'Ani', tahap: 'Sidang akhir', judul: 'Debit banjir' },
    dosen: [{ id: 'a', nama: 'Dr. Adi', peran: 'Pembimbing 1' }, { id: 'c', nama: 'Dr. Cici', peran: 'Penguji 1 (ketua sidang)' }],
    luar: ['Ir. Luar, ITB (Penguji 2)'], tanggal: ['2026-12-07', '2026-12-08'],
    bersama: [{ tanggal: '2026-12-07', mulai: '07:30', selesai: '09:00', n: 0 }],
    luang: new Map([['a', [{ tanggal: '2026-12-07', rentang: [{ mulai: '07.30', selesai: '12.30' }] }, { tanggal: '2026-12-08', rentang: [] }]]]),
    belum: ['Dr. Cici'], catatan: 'Paling lambat Jumat.' });
  assert.match(t, /waktu sidang akhir Anda \("Debit banjir"\)/);
  assert.match(t, /- Penguji 1 \(ketua sidang\): Dr\. Cici/);
  assert.match(t, /Ir\. Luar, ITB \(Penguji 2\) — dari luar prodi/);
  assert.match(t, /untuk 2 hari kerja ke depan \(Senin, 7 Desember 2026 s\.d\. Selasa, 8 Desember 2026\)/);
  assert.match(t, /A\. Waktu ketika semua dosen di atas kosong \(90 menit\):\n- Senin, 7 Desember 2026, 07\.30–09\.00/);
  assert.match(t, /Dr\. Adi \(Pembimbing 1\)\n {2}Senin, 7 Desember 2026: 07\.30–12\.30\n {2}Selasa, 8 Desember 2026: penuh/);
  assert.ok(t.indexOf('A. Waktu') < t.indexOf('B. Waktu'));
  assert.match(t, /Belum mengisi jadwal berhalangan.*Dr\. Cici\./);
  assert.match(t, /Catatan:\nPaling lambat Jumat\.$/);
  assert.match(teksKoordinasi({ p: { nama: 'A', tahap: 'Seminar proposal' }, tanggal: ['2026-12-07'] }), /Tidak ada waktu yang sama-sama kosong/);
});

// ---------- Apps Script ----------
function muat(jawab, { kuota = 100 } = {}){
  const terkirim = [], panggil = [];
  const ctx = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => ({ MHS_KUNCI: 'k'.repeat(40), MHS_DOMAIN: 'student.u.id',
      MHS_SITUS: 'https://contoh.github.io/cv-site/' }[k] ?? null) }) },
    MailApp: { getRemainingDailyQuota: () => kuota, sendEmail: m => terkirim.push(m) },
    Logger: { log: () => {} },
    UrlFetchApp: { fetch: (url, o) => { panggil.push({ url, o });
      const k = Object.keys(jawab).find(x => url.includes(x));
      const isi = k ? (typeof jawab[k] === 'function' ? jawab[k](url, o) : jawab[k]) : '';
      return { getResponseCode: () => (isi && isi.message ? 400 : 200), getContentText: () => JSON.stringify(isi) }; } },
  };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('../../apps-script/Code.gs', import.meta.url), 'utf8'), ctx);
  return { ctx, terkirim, panggil };
}
const cfg = { url: 'https://x.supabase.co', key: 'kunci-publik' };
const polos = x => JSON.parse(JSON.stringify(x));
// 263: kabar status diantre; email dibaca dari panggilan mhs_kabar_simpan.
const antre = a => { const x = a.panggil.find(y => y.url.includes('rpc/mhs_kabar_simpan')); if (!x) return null;
  const q = JSON.parse(x.o.payload); return { to: q.p_ke, replyTo: q.p_balas, subject: q.p_subjek, body: q.p_isi, pengajuan: q.p_pengajuan }; };

test('receipt on sending: once per submission (database decides), same private link, no new token', () => {
  const a = muat({ 'rpc/mhs_tanda_terima': { id: 7, nim: '104122001', nama: 'Ani', email: '104122001@student.u.id', status: 'pembimbing',
    tahap_ta: 'seminar_proposal', judul: 'Debit', pembimbing: 'Dr. Adi' }, 'rpc/mhs_email_alt_tujuan': '' });
  assert.deepEqual(polos(a.ctx.mhsTerima_(cfg, { t: 'TOKEN-MHS' })), { ok: true, terkirim: true });
  assert.equal(a.terkirim[0].subject, 'Tanda terima pengajuan seminar proposal');
  assert.match(a.terkirim[0].body, /sudah kami terima dan diteruskan ke dosen pembimbing \(Dr\. Adi\)/);
  assert.match(a.terkirim[0].body, /pengajuan\.html#t=TOKEN-MHS/);
  assert.ok(!a.panggil.some(x => x.url.includes('mhs_tautan_id')));   // tautan tidak diganti
  const b = muat({ 'rpc/mhs_tanda_terima': null });
  assert.deepEqual(polos(b.ctx.mhsTerima_(cfg, { t: 'x' })), { ok: true, terkirim: false });
  assert.equal(b.terkirim.length, 0);
});

test('examiners set: student told both examiners, examiner 1 chairs the final defence', () => {
  const a = muat({
    'pengajuan_mahasiswa?select=id,jenis': [{ id: 9, jenis: 'ta', nim: '1', nama: 'Ani', email: '1@student.u.id', status: 'admin',
      tahap: 'pengajuan', data: { tahap_ta: 'sidang_akhir' }, pembimbing_id: 'p1' }],
    'pengajuan_mahasiswa?select=id,ta_penguji': [{ id: 9, ta_penguji: ['003'], ta_penguji_luar: 'Ir. Luar, ITB' }],
    'dosen?select=nidn,nama': [{ nidn: '003', nama: 'Dr. Cici' }], 'rpc/mhs_kabar_simpan': 55, 'rpc/mhs_email_alt_tujuan': '' });
  const r = a.ctx.mhsKabari_(cfg, { email: 'kta@u.id', nama: 'Koor' }, { token: 'T', pengajuan_id: 9, peristiwa: 'penguji', catatan: '' });
  assert.deepEqual(polos(r), { ok: true, terkirim: false, antre: true });
  assert.equal(a.terkirim.length, 0);
  const m = antre(a);
  assert.equal(m.subject, 'Penguji sidang akhir Anda sudah ditetapkan');
  assert.match(m.body, /Penguji 1 \(ketua sidang\): Dr\. Cici\nPenguji 2: Ir\. Luar, ITB/);
  assert.match(m.body, /admin prodi menetapkan jadwal dan ruang/);
});

test('result recorded: from the schedule row; schedule without a submission sends nothing', () => {
  const P = [{ id: 9, jenis: 'ta', nim: '1', nama: 'Ani', email: '1@student.u.id', status: 'disetujui', tahap: 'pengajuan',
    data: { tahap_ta: 'seminar_proposal' }, pembimbing_id: 'p1' }];
  const a = muat({ 'jadwal_ta?select=id,pengajuan_id': [{ id: 4, pengajuan_id: 9, tahap: 'seminar_proposal', tanggal: '2026-12-01', status: 'selesai',
    hasil: 'lulus_revisi', nilai_akhir: 78.5, batas_revisi: '2026-12-15', catatan_revisi: 'Perbaiki bab 3' }],
    'pengajuan_mahasiswa?select=id,jenis': P, 'jadwal_ta?select=tanggal,jam': [], 'rpc/mhs_kabar_simpan': 56, 'rpc/mhs_email_alt_tujuan': '' });
  a.ctx.mhsKabari_(cfg, { email: 'kta@u.id', nama: 'Koor' }, { token: 'T', jadwal_id: 4, peristiwa: 'hasil', catatan: '' });
  assert.equal(antre(a).subject, 'Hasil seminar proposal Anda: Lulus dengan revisi');
  assert.match(antre(a).body, /Nilai akhir: 78\.5\nBatas revisi: 2026-12-15\nCatatan revisi:\nPerbaiki bab 3/);
  assert.doesNotMatch(antre(a).body, /Mohon beri nilai layanan/);
  const b = muat({ 'jadwal_ta?select=id,pengajuan_id': [{ id: 5, pengajuan_id: null, status: 'selesai', hasil: 'lulus' }] });
  assert.deepEqual(polos(b.ctx.mhsKabari_(cfg, { email: 'x@u.id' }, { token: 'T', jadwal_id: 5, peristiwa: 'hasil' })), { ok: true, terkirim: false });
  assert.equal(b.terkirim.length, 0);
});

test('coordination email: recipients from the database with the sender token, cc lecturers, reply to sender, logged', () => {
  const a = muat({ 'rpc/ta_koordinasi_siapkan': { id: 9, nim: '1', nama: 'Ani', email: '1@student.u.id', tahap_ta: 'sidang_akhir',
    dosen: [{ nama: 'Dr. Adi', email: 'adi@u.id' }, { nama: 'Dr. Cici', email: 'cici@u.id' }, { nama: 'Tanpa', email: null }] },
    'rpc/ta_koordinasi_catat': null, 'rpc/mhs_email_alt_tujuan': '' });
  const r = a.ctx.taKoordinasi_(cfg, { email: 'admin@u.id', nama: 'Admin' }, { token: 'TOK', pengajuan_id: 9, isi: 'Silakan berkoordinasi ... waktu luang', to: 'luar@x.com' });
  assert.deepEqual(polos(r), { ok: true, terkirim: true, tembusan: 2 });
  const m = a.terkirim[0];
  assert.equal(m.to, '1@student.u.id'); assert.equal(m.cc, 'adi@u.id,cici@u.id'); assert.equal(m.replyTo, 'admin@u.id');
  assert.equal(m.subject, 'Koordinasi jadwal sidang akhir: Ani');
  assert.equal(a.panggil[0].o.headers.Authorization, 'Bearer TOK');
  assert.ok(a.panggil.some(x => x.url.includes('rpc/ta_koordinasi_catat') && JSON.parse(x.o.payload).p_tembusan === 2));
  const b = muat({ 'rpc/ta_koordinasi_siapkan': { message: 'Email koordinasi dikirim Koordinator TA atau admin prodi.' } });
  assert.throws(() => b.ctx.taKoordinasi_(cfg, { email: 'x@u.id' }, { token: 'T', pengajuan_id: 9, isi: 'x'.repeat(30) }), /Koordinator TA atau admin/);
  assert.equal(b.terkirim.length, 0);
});

// ---------- 263 (pemilik 2026-12-04): kabar status mahasiswa antre 4 jam, tanpa tautan baru ----------
const P263 = [{ id: 9, jenis: 'kp', nim: '104122001', nama: 'Ani', email: '104122001@student.u.id', status: 'dikembalikan', tahap: 'pengajuan',
  data: {}, pembimbing_id: 'p1' }];

test('263: status news is queued with no new link; the old link stays valid and a lost link can be requested', () => {
  const a = muat({ 'pengajuan_mahasiswa?select=id,jenis': P263, 'rpc/mhs_kabar_simpan': 70, 'rpc/mhs_email_alt_tujuan': '' });
  const r = a.ctx.mhsKabari_(cfg, { email: 'dosen@u.id', nama: 'Dr. Adi' }, { token: 'T', pengajuan_id: 9, catatan: 'Lengkapi surat.' });
  assert.deepEqual(polos(r), { ok: true, terkirim: false, antre: true });
  assert.equal(a.terkirim.length, 0);
  assert.ok(!a.panggil.some(x => x.url.includes('mhs_tautan_id')));   // tautan lama tidak diganti
  const m = antre(a);
  assert.equal(m.to, '104122001@student.u.id'); assert.equal(m.replyTo, 'dosen@u.id'); assert.equal(m.pengajuan, 9);
  assert.match(m.body, /Catatan dari Dr\. Adi:\nLengkapi surat\./);
  assert.match(m.body, /tautan dari email sebelumnya masih berlaku/);
  assert.match(m.body, /Minta tautan baru .*:\nhttps:\/\/contoh\.github\.io\/cv-site\/pengajuan\.html/);
  assert.doesNotMatch(m.body, /#t=|tidak berlaku lagi/);
});

test('263: without patch 263 the news is sent at once, still without a new link', () => {
  const a = muat({ 'pengajuan_mahasiswa?select=id,jenis': P263, 'rpc/mhs_email_alt_tujuan': '',
    'rpc/mhs_kabar_simpan': { message: 'Could not find the function public.mhs_kabar_simpan in the schema cache' } });
  const r = a.ctx.mhsKabari_(cfg, { email: 'dosen@u.id', nama: 'Dr. Adi' }, { token: 'T', pengajuan_id: 9, catatan: '' });
  assert.deepEqual(polos(r), { ok: true, terkirim: true });
  assert.equal(a.terkirim.length, 1);
  assert.equal(a.terkirim[0].replyTo, 'dosen@u.id');
  assert.ok(!a.panggil.some(x => x.url.includes('mhs_tautan_id')));
});

test('263: hourly queue sends due news, marks opened ones without email, stops when quota is low', () => {
  const xs = [{ id: 1, ke: 'a@student.u.id', balas: 'dosen@u.id', subjek: 'S1', isi: 'I1', lewat: false },
    { id: 2, ke: 'b@student.u.id', balas: null, subjek: 'S2', isi: 'I2', lewat: true }];
  const a = muat({ 'rpc/mhs_kabar_antrean': xs, 'rpc/mhs_kabar_tandai': true });
  a.ctx.kabarMahasiswa_(cfg, a.ctx.mhsConfig_());
  assert.deepEqual(polos(a.terkirim), [{ to: 'a@student.u.id', name: 'Program Studi', subject: 'S1', body: 'I1', replyTo: 'dosen@u.id' }]);
  const tandai = a.panggil.filter(x => x.url.includes('rpc/mhs_kabar_tandai')).map(x => JSON.parse(x.o.payload));
  assert.deepEqual(tandai.map(x => [x.p_id, x.p_lewat]), [[1, false], [2, true]]);
  assert.equal(JSON.parse(a.panggil.find(x => x.url.includes('rpc/mhs_kabar_antrean')).o.payload).p_menit, 240);
  const b = muat({ 'rpc/mhs_kabar_antrean': xs, 'rpc/mhs_kabar_tandai': true }, { kuota: 5 });
  b.ctx.kabarMahasiswa_(cfg, b.ctx.mhsConfig_());
  assert.equal(b.terkirim.length, 0);
  assert.ok(!b.panggil.some(x => x.url.includes('rpc/mhs_kabar_tandai')));   // tetap antre untuk putaran berikutnya
  const c = muat({ 'rpc/mhs_kabar_antrean': { message: 'Could not find the function public.mhs_kabar_antrean in the schema cache' } });
  c.ctx.kabarMahasiswa_(cfg, c.ctx.mhsConfig_());   // patch belum dijalankan: diam
  assert.equal(c.terkirim.length, 0);
});

test('263: reminders and rating invitations (233) no longer replace the link', () => {
  const a = muat({ 'rpc/mhs_ajakan_antrean': [{ id: 3, nim: '104122001', nama: 'Ani', jenis: 'kp', judul: 'KP', status: 'disetujui', ajakan: 'nilai', acuan: 'x' }],
    'rpc/mhs_ajakan_catat': null, 'rpc/mhs_email_alt_tujuan': '' });
  a.ctx.ajakanMahasiswa_(cfg, a.ctx.mhsConfig_());
  assert.equal(a.terkirim.length, 1);
  assert.ok(!a.panggil.some(x => x.url.includes('mhs_tautan_id')));
  assert.match(a.terkirim[0].body, /dari email sebelumnya/);
  assert.match(a.terkirim[0].body, /Minta tautan baru/);
  assert.doesNotMatch(a.terkirim[0].body, /#t=|tidak berlaku lagi/);
});
