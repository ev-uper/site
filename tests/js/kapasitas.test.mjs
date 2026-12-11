// Rincian pemakaian Supabase (207, pemilik 2026-11-28).
import test from 'node:test';
import assert from 'node:assert/strict';
import { persenPakai, statusPakai, trenHarian, hariMenuju, ukuran, tautanUsage } from '../../site/kapasitas.js';

test('persen dan status terhadap batas paket (ambang 50%)', () => {
  assert.equal(persenPakai(27.5, 500), 5.5);
  assert.equal(persenPakai(null, 500), null);
  assert.deepEqual([statusPakai(100, 500), statusPakai(250, 500), statusPakai(500, 500), statusPakai(null, 500)], ['baik', 'perlu_dicek', 'penuh', 'tidak_ada']);
});

test('tren butuh rentang 7 hari; perkiraan hari mencapai target', () => {
  assert.deepEqual(trenHarian([{ tanggal: '2026-11-28', db_mb: 27 }]), { cukup: false, hari: 0, mbPerHari: null });
  assert.equal(trenHarian([{ tanggal: '2026-11-25', db_mb: 26 }, { tanggal: '2026-11-28', db_mb: 27 }]).cukup, false);
  const t = trenHarian([{ tanggal: '2026-12-08', db_mb: 30 }, { tanggal: '2026-11-28', db_mb: 25 }, { tanggal: '2026-12-01', db_mb: 26 }]);
  assert.deepEqual(t, { cukup: true, hari: 10, mbPerHari: 0.5 });
  assert.equal(hariMenuju(30, 250, 0.5), 440);
  assert.equal(hariMenuju(300, 250, 0.5), 0);
  assert.equal(hariMenuju(30, 250, 0), null);
  assert.equal(trenHarian([{ tanggal: '2026-11-01', storage_mb: null }, { tanggal: '2026-11-20', storage_mb: null }], 'storage_mb').cukup, false);
});

test('ukuran dan tautan Usage', () => {
  assert.equal(ukuran(27.54), '27,5 MB');
  assert.equal(ukuran(0.5), '512 KB');
  assert.equal(tautanUsage('https://abcdef123.supabase.co'), 'https://supabase.com/dashboard/project/abcdef123/usage');
  assert.equal(tautanUsage('http://localhost:54321'), null);
});
