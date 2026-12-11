// Kalender kegiatan prodi (owner 2026-11-12).
import test from 'node:test';
import assert from 'node:assert/strict';
import { kumpulkanAcara, acaraPada, kisiBulan, keIcs } from '../../site/kalender.js';

const DOSEN = { id: 'a', email: 'Ani@x.id', peran: 'dosen' };
const ADMIN = { id: 'z', email: 'adm@x.id', peran: 'admin' };
const DATA = {
  kegiatan: [{ id: 1, judul: 'UAS Ganjil', jenis: 'akademik', mulai: '2026-12-07', selesai: '2026-12-18' },
             { id: 2, judul: 'Kuliah tamu', jenis: 'seminar', mulai: '2026-11-20', jam_mulai: '09:00:00', jam_selesai: '11:30:00', tempat: 'Aula, Gedung A', tautan: 'https://x.id/a' }],
  rapat: [{ id: 7, judul: 'Rapat kurikulum', tanggal: '2026-11-20', mulai: '13:00:00', tempat: 'R. 301' }],
  panggilan: [{ id: 3, judul: 'Hibah BIMA', tenggat: '2026-11-30' }, { id: 4, judul: 'Tanpa tenggat' }],
  hibah: [{ id: 'h1', judul: 'Riset A', status: 'rencana', tenggat_ajuan: '2026-11-25', hibah_tim: [{ dosen_id: 'a' }] },
          { id: 'h2', judul: 'Riset B', status: 'didanai', tenggat_kemajuan: '2026-12-01', kemajuan_selesai: '2026-11-01', tenggat_akhir: '2027-03-01', hibah_tim: [{ dosen_id: 'b' }] }],
  tindak: [{ id: 1, rapat_id: 7, keputusan: 'Revisi RPS', tenggat: '2026-11-28', status: 'terbuka', pj_dosen_id: 'a', rapat: { judul: 'Rapat kurikulum' } },
           { id: 2, rapat_id: 7, keputusan: 'Orang lain', tenggat: '2026-11-28', status: 'proses', pj_dosen_id: 'b' },
           { id: 3, rapat_id: 7, keputusan: 'Selesai', tenggat: '2026-11-28', status: 'selesai', pj_dosen_id: 'a' }],
  temuan: [{ id: 5, kode: 'T1', uraian: 'SOP', tenggat: '2026-12-10', status: 'terbuka', pj_email: 'ani@x.id' },
           { id: 6, kode: 'T2', uraian: 'Lain', tenggat: '2026-12-10', status: 'proses', pj_email: 'budi@x.id' }],
};

test('lecturer sees shared events plus own deadlines only; admin sees every deadline', () => {
  const a = kumpulkanAcara(DATA, DOSEN);
  assert.deepEqual(a.map(x => x.uid), ['kegiatan-2', 'rapat-7', 'hibah-h1-ajuan', 'tindak-1', 'panggilan-3', 'kegiatan-1', 'ami-5']);
  assert.equal(a[0].jamMulai, '09:00');
  assert.equal(a[1].href, 'rapat.html?id=7');
  const b = kumpulkanAcara(DATA, ADMIN).map(x => x.uid);
  assert.ok(b.includes('hibah-h2-akhir') && !b.includes('hibah-h2-kemajuan'));   // progress report already done
  assert.ok(b.includes('tindak-2') && b.includes('ami-6') && !b.includes('tindak-3'));
});

test('multi-day events appear on every day; month grid starts on Monday', () => {
  const a = kumpulkanAcara(DATA, DOSEN);
  assert.deepEqual(acaraPada(a, '2026-12-10').map(x => x.uid), ['kegiatan-1', 'ami-5']);
  const k = kisiBulan(2026, 11);                     // 1 Nov 2026 = Sunday
  assert.equal(k.length, 6);
  assert.deepEqual([k[0][0].iso, k[0][6].iso, k[0][6].bulanIni, k[0][5].bulanIni], ['2026-10-26', '2026-11-01', true, false]);
});

test('ics: all-day end is exclusive, WIB times become UTC, text escaped, long lines folded with CRLF', () => {
  const a = kumpulkanAcara(DATA, DOSEN);
  const ics = keIcs(a, { nama: 'Kegiatan Teknik', domain: 'contoh.id', kini: new Date(Date.UTC(2026, 10, 12, 1, 2, 3)), situs: 'https://s.id/' });
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(ics));                   // every line break is CRLF
  assert.match(ics, /UID:kegiatan-1@contoh\.id\r\nDTSTAMP:20261112T010203Z\r\nDTSTART;VALUE=DATE:20261207\r\nDTEND;VALUE=DATE:20261219/);
  assert.match(ics, /DTSTART:20261120T020000Z\r\nDTEND:20261120T043000Z/);      // 09:00-11:30 WIB
  assert.match(ics, /UID:rapat-7@contoh\.id[\s\S]*?DTSTART:20261120T060000Z\r\nDTEND:20261120T070000Z/);   // no end time = 1 hour
  assert.match(ics, /LOCATION:Aula\\, Gedung A/);
  assert.match(ics, /URL:https:\/\/s\.id\/rapat\.html\?id=7/);
  const panjang = keIcs([{ uid: 'x', sumber: 'kegiatan', judul: 'é'.repeat(80), mulai: '2026-01-01', selesai: '2026-01-01' }]);
  for (const baris of panjang.split('\r\n')) assert.ok(new TextEncoder().encode(baris).length <= 75, baris);
  assert.match(panjang, /\r\n é/);
});

test('162 Kalender saya: rapat yang mencentang saya, kegiatan untuk semua atau yang menugasi saya, berhalangan (pemilik 2026-11-24)', async () => {
  const { saringSaya, acaraBerhalangan, JENIS_KEGIATAN } = await import('../../site/kalender.js');
  const d = {
    rapat: [{ id: 1, judul: 'Rapat A', tanggal: '2026-12-01' }, { id: 2, judul: 'Rapat B', tanggal: '2026-12-02' }],
    kegiatan: [{ id: 10, judul: 'Wisuda', jenis: 'wisuda', mulai: '2026-12-05' }, { id: 11, judul: 'Mengawas UAS', jenis: 'mengawas', mulai: '2026-12-08' },
      { id: 12, judul: 'Sidang', jenis: 'sidang', mulai: '2026-12-09' }],
    pesertaRapat: [{ rapat_id: 2 }],
    kegiatanDosen: [{ kegiatan_id: 11, dosen_id: 'a' }, { kegiatan_id: 12, dosen_id: 'b' }],
  };
  const s = saringSaya(d, DOSEN);
  assert.deepEqual(s.rapat.map(r => r.id), [2]);
  assert.deepEqual(s.kegiatan.map(k => k.id), [10, 11]);
  assert.equal(JENIS_KEGIATAN.mengawas, 'Mengawas ujian');
  // 2026-12-02: blok dipecah per tanggal yang harinya cocok, berjam dari slot; slot bersambung digabung (pemilik: "tolong dirapikan").
  const SLOT = [{ id: 3, urutan: 3, mulai: '09:00:00', selesai: '09:30:00' }, { id: 1, urutan: 1, mulai: '07:00:00', selesai: '07:30:00' },
    { id: 2, urutan: 2, mulai: '07:30:00', selesai: '08:00:00' }, { id: 4, urutan: 4, mulai: '10:00:00', selesai: '10:30:00', aktif: false }];
  assert.deepEqual(acaraBerhalangan([], [{ id: 2, mulai: '2026-12-10', selesai: '2026-12-12', hari: [1], alasan: 'Dinas luar' }], SLOT), []);
  const b = acaraBerhalangan([{ id: 1, tanggal: '2026-12-03', slot_id: null, alasan: 'Rapat fakultas', jenis: 'institusi' }],
    [{ id: 2, mulai: '2026-12-07', selesai: '2026-12-13', hari: [1, 3], slot_ids: [1, 2, 3], alasan: 'Mengajar S2', jenis: 'prodi_lain' }], SLOT);
  assert.deepEqual(b.map(x => [x.mulai, x.jamMulai || '', x.jamSelesai || '', x.judul]), [
    ['2026-12-03', '', '', 'Rapat fakultas'],
    ['2026-12-07', '07:00', '08:00', 'Mengajar S2'], ['2026-12-07', '09:00', '09:30', 'Mengajar S2'],
    ['2026-12-09', '07:00', '08:00', 'Mengajar S2'], ['2026-12-09', '09:00', '09:30', 'Mengajar S2']]);
  assert.equal(b[0].ket, 'Tugas fakultas/universitas');
  // Jeda istirahat <= 15 menit digabung (07:30-09:10 + 09:20-11:00 = 07:30-11:00); jeda lebih panjang tidak.
  const S2 = [{ id: 1, urutan: 1, mulai: '07:30', selesai: '09:10' }, { id: 2, urutan: 2, mulai: '09:20', selesai: '11:00' },
    { id: 3, urutan: 3, mulai: '13:00', selesai: '14:40' }];
  assert.deepEqual(acaraBerhalangan([], [{ id: 5, mulai: '2026-12-02', selesai: '2026-12-02', slot_ids: [1, 2, 3] }], S2)
    .map(x => `${x.jamMulai}-${x.jamSelesai}`), ['07:30-11:00', '13:00-14:40']);
  assert.equal(new Set(b.map(x => x.uid)).size, b.length);
  assert.deepEqual(acaraBerhalangan([{ id: 7, tanggal: '2026-12-03', slot_id: 4 }], [], SLOT), []);   // slot nonaktif
  assert.equal(acaraBerhalangan([{ id: 8, tanggal: '2026-12-03', slot_id: null }], [], SLOT)[0].judul, 'Berhalangan');
  const acara = kumpulkanAcara({ kegiatan: [{ ...d.kegiatan[1], ditugaskan: ['Ani', 'Budi'] }], berhalangan: b }, DOSEN);
  assert.match(acara.find(a => a.sumber === 'kegiatan').ket, /Ditugaskan: Ani, Budi/);
  assert.equal(acara.filter(a => a.sumber === 'berhalangan').length, 5);
});

test('Ujian saya (195): acara bertanggal dan berjam, tautan ke ujian.html, ikut .ics', () => {
  const a = kumpulkanAcara({ ujian: [{ id: 5, tanggal: '2026-12-15', mulai: '08:00', selesai: '10:00', ruang: 'R 2.01',
    judul: 'Mengawas UAS Statika (A)', ket: 'Anda pengawas' }] }, { id: 'd1', peran: 'dosen' });
  assert.deepEqual(a.map(x => [x.uid, x.sumber, x.mulai, x.jamMulai, x.jamSelesai, x.tempat, x.href]),
    [['ujian-5', 'ujian', '2026-12-15', '08:00', '10:00', 'R 2.01', 'ujian.html#saya']]);
  assert.match(keIcs(a, { kini: new Date('2026-12-01T00:00:00Z') }), /SUMMARY:Mengawas UAS Statika \(A\)/);
});

test('252: rapat prodi dari kegiatan tampil sekali (sebagai kegiatan) dan menaut ke draf notulen', () => {
  const d = { kegiatan: [{ id: 1, judul: 'Rapat Rutin Prodi', jenis: 'rapat_prodi', mulai: '2026-12-08', jam_mulai: '11:00:00', jam_selesai: '13:00:00', rapat_id: 50 },
                         { id: 2, judul: 'Yudisium', jenis: 'yudisium', mulai: '2026-12-10' }],
              rapat: [{ id: 50, judul: 'Rapat Rutin Prodi', tanggal: '2026-12-08', mulai: '11:00:00' },
                      { id: 51, judul: 'Rapat kurikulum', tanggal: '2026-12-09' }] };
  const xs = kumpulkanAcara(d, { peran: 'admin', email: 'a@b' });
  assert.deepEqual(xs.map(x => x.uid).sort(), ['kegiatan-1', 'kegiatan-2', 'rapat-51']);
  assert.equal(xs.find(x => x.uid === 'kegiatan-1').href, 'rapat.html?id=50');
  assert.equal(xs.find(x => x.uid === 'kegiatan-2').href, '');
});
