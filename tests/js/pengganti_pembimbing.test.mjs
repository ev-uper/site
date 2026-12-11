// site/pengganti-pembimbing.js (238, pemilik 2026-12-02).
import test from 'node:test';
import assert from 'node:assert/strict';
import { hakPembimbing, sejakTahapPembimbing, teksHak, HARI_PENGGANTI } from '../../site/pengganti-pembimbing.js';

const KINI = new Date('2026-12-10T10:00:00Z');

test('pembimbing kapan saja; admin bukan koordinator tidak pernah; koordinator setelah 7 hari', () => {
  assert.equal(HARI_PENGGANTI, 7);
  assert.deepEqual(hakPembimbing({ sayaId: 'p', pembimbing: ['p'], sejak: '2026-12-10T09:00:00Z', kini: KINI }),
    { boleh: true, sebagai: 'pembimbing', mulai: null });
  assert.deepEqual(hakPembimbing({ sayaId: 'a', pembimbing: ['p'], koordinator: false, sejak: '2026-01-01T00:00:00Z', kini: KINI }),
    { boleh: false, sebagai: null, mulai: null });
  const baru = hakPembimbing({ sayaId: 'k', pembimbing: ['p'], koordinator: true, sejak: '2026-12-05T00:00:00Z', kini: KINI });
  assert.equal(baru.boleh, false); assert.equal(baru.mulai, '2026-12-12T00:00:00.000Z');
  assert.equal(hakPembimbing({ sayaId: 'k', pembimbing: ['p'], koordinator: true, sejak: '2026-12-03T10:00:00Z', kini: KINI }).boleh, true);
  assert.equal(hakPembimbing({ sayaId: 'k', pembimbing: [null], koordinator: true, sejak: null, kini: KINI }).boleh, false);
});

test('sejakTahapPembimbing: riwayat pembimbing terakhir, atau cadangan', () => {
  assert.equal(sejakTahapPembimbing([{ status: 'pembimbing', waktu: '2026-12-01T01:00:00Z' }, { status: 'dikembalikan', waktu: '2026-12-02T00:00:00Z' },
    { status: 'pembimbing', waktu: '2026-12-04T01:00:00Z' }], 'x'), '2026-12-04T01:00:00Z');
  assert.equal(sejakTahapPembimbing([], '2026-11-30'), '2026-11-30');
});

test('teksHak menyebut tanggal mulai pengganti dan peran admin', () => {
  assert.match(teksHak({ boleh: false, sebagai: 'pengganti', mulai: '2026-12-12T00:00:00Z' }), /mulai 2026-12-12/);
  assert.match(teksHak({ boleh: false, sebagai: null }), /Peran admin tidak menyetujui/);
  assert.match(teksHak({ boleh: true, sebagai: 'pengganti' }, 'Koordinator KP'), /Koordinator KP, pengganti pembimbing/);
  assert.equal(teksHak({ boleh: true, sebagai: 'pembimbing' }), '');
});
