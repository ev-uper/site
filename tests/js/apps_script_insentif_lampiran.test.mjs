// apps-script/Code.gs insentifLampiran_ (265, pemilik 2026-12-04): isi berkas bukti untuk zip lampiran memo insentif.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = 'folderProdi0000000000000';
function muat(berkas){
  const folder = (id, induk) => ({ getId: () => id, getName: () => id, getParents: () => iter(induk ? [induk] : []) });
  const iter = xs => { let i = 0; return { hasNext: () => i < xs.length, next: () => xs[i++] }; };
  const prodi = folder(ROOT), karya = folder('karya', prodi), luar = folder('drivePribadi');
  const file = ({ id, di, ukuran }) => ({ getId: () => id, getName: () => id + '.pdf', getSize: () => ukuran,
    getParents: () => iter([di === 'prodi' ? karya : luar]), getBlob: () => ({ getContentType: () => 'application/pdf', getBytes: () => [65] }) });
  const ctx = {
    DriveApp: { getFileById: id => { const b = berkas[id]; if (!b) throw new Error('No item'); return file({ id, ...b }); } },
    Utilities: { base64Encode: b => Buffer.from(b).toString('base64') },
  };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('../../apps-script/Code.gs', import.meta.url), 'utf8'), ctx);
  ctx.nilaiCpl_ = () => false;
  return ctx;
}
const cfg = { folderId: ROOT };
const D = id => `https://drive.google.com/file/d/${id}/view`;

test('only files inside the programme Drive folder are sent; other links come back as links', () => {
  const ctx = muat({ naskahProdi000000000000: { di: 'prodi', ukuran: 10 }, pribadiLuar0000000000000: { di: 'luar', ukuran: 10 } });
  const r = JSON.parse(JSON.stringify(ctx.insentifLampiran_(cfg, [
    { jenis: 'naskah', judul: 'A', url: D('naskahProdi000000000000') },
    { jenis: 'indeksasi', judul: 'B', url: D('pribadiLuar0000000000000') },
    { jenis: 'loa', judul: 'C', url: 'https://jurnal.contoh.id/loa' },
    { jenis: 'pernyataan', judul: 'D', url: D('hilangTidakAda0000000000') }])));
  assert.equal(r.ok, true);
  assert.deepEqual(r.berkas[0], { jenis: 'naskah', judul: 'A', url: D('naskahProdi000000000000'), name: 'naskahProdi000000000000.pdf', mime: 'application/pdf', data: 'QQ==' });
  assert.deepEqual(r.berkas.slice(1).map(b => [b.jenis, b.alasan, 'data' in b]),
    [['indeksasi', 'bukan berkas Drive prodi', false], ['loa', 'bukan berkas Drive prodi', false], ['pernyataan', 'bukan berkas Drive prodi', false]]);
});

test('total size cap: files past 30 MB come back as links', () => {
  const MB = 1024 * 1024;
  const ctx = muat({ besar1000000000000000000: { di: 'prodi', ukuran: 20 * MB }, besar2000000000000000000: { di: 'prodi', ukuran: 20 * MB } });
  const r = ctx.insentifLampiran_(cfg, [{ jenis: 'naskah', url: D('besar1000000000000000000') }, { jenis: 'loa', url: D('besar2000000000000000000') }]);
  assert.equal(r.berkas[0].data, 'QQ==');
  assert.equal(r.berkas[1].alasan, 'melebihi batas ukuran zip');
  assert.equal(r.berkas[1].data, undefined);
});

test('CPL grade files are never sent, even inside the programme folder', () => {
  const ctx = muat({ nilaiCpl000000000000000: { di: 'prodi', ukuran: 1 } });
  ctx.nilaiCpl_ = () => true;
  assert.equal(ctx.insentifLampiran_(cfg, [{ jenis: 'naskah', url: D('nilaiCpl000000000000000') }]).berkas[0].alasan, 'bukan berkas Drive prodi');
});
