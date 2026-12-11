// Agenda tugas berjadwal di Tugas saya (191, pemilik 2026-11-27): site/tugas-saya.js tugasAgenda.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tugasAgenda, HARI_AGENDA, tugasSaya, tugasSurvei } from '../../site/tugas-saya.js';

const kini = new Date('2026-11-27T03:00:00Z');   // 27 November 2026, pagi WIB

test('tugasAgenda: hanya terbuka yang mulai <= 14 hari lagi; hari = sisa ke tenggat; tautan luar ke Data prodi', () => {
  const xs = tugasAgenda([
    { judul: 'Survei dosen', mulai: '2026-12-01', tenggat: '2026-12-19', tautan: 'kelola-survei.html', status: 'terbuka' },
    { judul: 'CDC', mulai: '2027-01-15', status: 'terbuka' },                        // > 14 hari: belum tampil
    { judul: 'Lewat', mulai: '2026-11-01', status: 'terbuka', tautan: 'https://contoh.id' },
    { judul: 'Selesai', mulai: '2026-11-20', status: 'selesai' }], kini);
  assert.equal(HARI_AGENDA, 14);
  assert.deepEqual(xs.map(x => [x.judul, x.hari, x.href]), [['Survei dosen', 22, 'kelola-survei.html'],
    ['Lewat', -26, 'data-prodi.html?tab=agenda']]);
  assert.equal(xs[0].rinci, '1 Des 2026 – 19 Des 2026');
});

test('tugasSaya: agenda masuk daftar dengan tingkat lewat/dekat', () => {
  const t = tugasSaya({ saya: { id: 'a', peran: 'admin', dtps: false }, agenda: [
    { judul: 'Lewat', mulai: '2026-11-01', status: 'terbuka' },
    { judul: 'Dekat', mulai: '2026-11-28', tenggat: '2026-11-30', status: 'terbuka' }] }, kini).filter(x => x.jenis === 'agenda');
  assert.deepEqual(t.map(x => [x.judul, x.tingkat]), [['Lewat', 'lewat'], ['Dekat', 'dekat']]);
});

test('tugasSurvei: survei berjalan dengan/tanpa target; yang sudah mencapai target tidak diingatkan', () => {
  const xs = tugasSurvei([{ judul: 'Survei dosen', selesai: '2026-12-19', n: 6, target: 17 },
    { judul: 'Survei pengguna', selesai: '2026-11-30', n: 2, target: null },
    { judul: 'Survei tendik', selesai: '2026-12-19', n: 5, target: 5 }], kini);
  assert.deepEqual(xs.map(x => [x.judul, x.hari]), [['Survei berjalan: Survei dosen', 22], ['Survei berjalan: Survei pengguna', 3]]);
  assert.match(xs[0].rinci, /^6 dari 17 responden \(35%\) · ditutup 19 Des 2026/);
  assert.match(xs[1].rinci, /^2 responden · ditutup/);
  const t = tugasSaya({ saya: { id: 'a', peran: 'admin', dtps: false }, surveiBerjalan: [{ judul: 'S', selesai: '2026-11-28', n: 1, target: 9 }] }, kini)
    .filter(x => x.jenis === 'survei');
  assert.deepEqual(t.map(x => [x.href, x.tingkat]), [['kelola-survei.html', 'dekat']]);
});
