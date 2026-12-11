// Pesan undangan siap kirim saat menyalin tautan survei (kelola-survei.html, pemilik 2026-12-08).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pesanUndanganSurvei } from '../../site/survei-kepuasan.js';

const S = { kelompok: 'mahasiswa', judul: 'Survei kepuasan mahasiswa 2025/2026', judul_en: 'Student satisfaction survey',
  selesai: '2026-12-31', identitas: 'tidak' };
const U = 'https://contoh.github.io/situs/survei.html?t=abc';

test('pesanUndanganSurvei: WA bold title, link, closing date, anonymity, sender', () => {
  const p = pesanUndanganSurvei(S, U, { wa: true, prodi: 'Program Studi Contoh' });
  assert.match(p.isi, /^Halo rekan-rekan mahasiswa,/);
  assert.match(p.isi, /\*Survei kepuasan mahasiswa 2025\/2026\*/);
  assert.ok(p.isi.includes('\n' + U + '\n'));
  assert.match(p.isi, /31 Desember 2026/);
  assert.match(p.isi, /anonim/);
  assert.ok(p.isi.endsWith('Program Studi Contoh'));
  assert.equal(p.subjek, 'Mohon mengisi Survei kepuasan mahasiswa 2025/2026');
});

test('pesanUndanganSurvei: email has no asterisks; EN uses English title', () => {
  assert.ok(!pesanUndanganSurvei(S, U).isi.includes('*'));
  const en = pesanUndanganSurvei(S, U + '&lang=en', { en: true, wa: true });
  assert.match(en.isi, /^Dear students,/);
  assert.match(en.isi, /\*Student satisfaction survey\*/);
  assert.match(en.isi, /31 December 2026/);
  assert.equal(en.subjek, 'Survey: Student satisfaction survey');
});

test('pesanUndanganSurvei: identity surveys and alumni default are not called anonymous', () => {
  assert.doesNotMatch(pesanUndanganSurvei({ ...S, identitas: 'wajib' }, U).isi, /anonim/);
  const al = pesanUndanganSurvei({ kelompok: 'alumni', judul: 'Tracer', selesai: null }, U).isi;
  assert.doesNotMatch(al, /anonim|dibuka sampai/);
  assert.match(pesanUndanganSurvei({ kelompok: 'mitra', judul: 'X' }, U).isi, /^Yth\. Bapak\/Ibu,/);
});
