// Acara milik pengguna (Kalender saya) untuk kalender.html?saya=1 dan kotak Pekan ini di ruang-kerja.html
// (pemilik 2026-12-02, halaman depan tahap 2): satu pemuat supaya isi keduanya sama. Tabel yang belum ada = kosong.
import { kumpulkanAcara, saringSaya, acaraBerhalangan, acaraSidangTa } from './kalender.js?v=5c98c61d';
import { ujianSaya } from './ujian.js?v=88f60e83';
import { pertemuanKuliah } from './jadwal-kuliah.js?v=720065d1';

const baca = q => q.then(r => ({ data: r.error ? [] : (r.data || []), error: r.error }), e => ({ data: [], error: e }));

// Jadwal mengajar saya (150/152, pemilik 2026-11-22): kelas yang diajar pada periode yang disahkan Kaprodi, per tanggal.
export async function muatKuliahSaya(sb, saya, libur = [], mkSiap = null){
  const kd = (await baca(sb.from('kelas_dosen').select('kelas_id,dosen_id').eq('dosen_id', saya.id))).data;
  const ids = [...new Set(kd.map(x => x.kelas_id))];
  if (!ids.length) return [];
  const [kl, jd, sah, mk, ka] = await Promise.all([
    baca(sb.from('kelas_kuliah').select('id,tahun_akademik,semester,kurikulum,kode_mk,kelas').in('id', ids)),
    baca(sb.from('jadwal_kuliah').select('kelas_id,hari,mulai,selesai,ruang').in('kelas_id', ids)),
    baca(sb.from('jadwal_kuliah_sah').select('tahun_akademik,semester')),
    mkSiap ? Promise.resolve({ data: mkSiap }) : baca(sb.from('ref_mata_kuliah').select('kurikulum,kode,nama')),
    baca(sb.from('kalender_akademik').select('semester,kategori,mulai,selesai'))]);
  return pertemuanKuliah({ kelas: kl.data, kd, mk: mk.data, jadwal: jd.data, sah: sah.data, kalender: ka.data, libur, dosenId: saya.id });
}

// Ujian saya (195, pemilik 2026-11-27): ujian yang saya awasi dan ujian kelas yang saya ajar.
export async function muatUjianSaya(sb, saya, nama = new Map(), mkSiap = null, rentang = null){
  const q = 'id,jenis,tanggal,mulai,selesai,ruang,kelas_id,kelas_kuliah(kurikulum,kode_mk,kelas),ujian_pengawas(dosen_id)';
  const [aw, kd] = await Promise.all([baca(sb.from('ujian_pengawas').select('ujian_id').eq('dosen_id', saya.id)),
    baca(sb.from('kelas_dosen').select('kelas_id').eq('dosen_id', saya.id))]);
  const idU = aw.data.map(x => x.ujian_id), idK = [...new Set(kd.data.map(x => x.kelas_id))];
  if (!idU.length && !idK.length) return [];
  const batas = x => (rentang ? x.gte('tanggal', rentang.dari).lte('tanggal', rentang.sampai) : x);
  const [a, b, mk] = await Promise.all([idU.length ? baca(batas(sb.from('ujian_jadwal').select(q).in('id', idU))) : { data: [] },
    idK.length ? baca(batas(sb.from('ujian_jadwal').select(q).in('kelas_id', idK))) : { data: [] },
    mkSiap ? Promise.resolve({ data: mkSiap }) : baca(sb.from('ref_mata_kuliah').select('kurikulum,kode,nama'))]);
  return ujianSaya([...a.data, ...b.data], saya.id, idK, mk.data, id => nama.get(id) || '?');
}

// Seminar/sidang TA saya (pemilik 2026-12-02): jadwal_ta yang mencantumkan NIDN saya sebagai pembimbing/penguji.
export async function muatSidangTaSaya(sb, saya, rentang = null){
  if (!saya?.nidn) return [];
  const q = sb.from('jadwal_ta').select('*');
  return acaraSidangTa((await baca(rentang ? q.gte('tanggal', rentang.dari).lte('tanggal', rentang.sampai) : q)).data, saya.nidn);
}

/**
 * Acara saya untuk kotak Pekan ini: jadwal mengajar, rapat yang mengundang saya, kegiatan prodi (untuk semua atau yang
 * menugasi saya), ujian, seminar/sidang TA, berhalangan, dan hari libur. Tenggat (hibah, tindak lanjut, AMI) tidak ikut:
 * sudah ada di Tugas saya. Hasil kumpulkanAcara (urut tanggal lalu jam).
 */
// rentang = { dari, sampai } ('YYYY-MM-DD'; mis. hari ini sampai Minggu): hanya data yang menyentuh rentang itu (lebih cepat).
export async function muatPekanSaya(sb, saya, rentang = null){
  const R = rentang, d0 = R?.dari, d1 = R?.sampai;
  const [kg, rp, lb, kd, ps, bt, br, sl, ds, mk] = await Promise.all([
    baca(R ? sb.from('kegiatan').select('*').lte('mulai', d1).or(`selesai.gte.${d0},and(selesai.is.null,mulai.gte.${d0})`) : sb.from('kegiatan').select('*').order('mulai')),
    baca(R ? sb.from('rapat').select('id,judul,tanggal,mulai,selesai,tempat,agenda').gte('tanggal', d0).lte('tanggal', d1)
      : sb.from('rapat').select('id,judul,tanggal,mulai,selesai,tempat,agenda')),
    baca(R ? sb.from('hari_libur').select('tanggal,nama,jenis').gte('tanggal', d0).lte('tanggal', d1) : sb.from('hari_libur').select('tanggal,nama,jenis').order('tanggal')),
    baca(sb.from('kegiatan_dosen').select('kegiatan_id,dosen_id')),   // semua: kegiatan yang menugasi dosen lain tidak boleh tampil sebagai 'untuk semua'
    baca(sb.from('rapat_peserta').select('rapat_id').eq('dosen_id', saya.id)),
    baca(R ? sb.from('dosen_berhalangan_tgl').select('id,tanggal,slot_id,alasan,jenis').eq('dosen_id', saya.id).gte('tanggal', d0).lte('tanggal', d1)
      : sb.from('dosen_berhalangan_tgl').select('id,tanggal,slot_id,alasan,jenis').eq('dosen_id', saya.id)),
    baca(R ? sb.from('dosen_berhalangan_rentang').select('id,mulai,selesai,hari,slot_ids,alasan,jenis').eq('dosen_id', saya.id).lte('mulai', d1).gte('selesai', d0)
      : sb.from('dosen_berhalangan_rentang').select('id,mulai,selesai,hari,slot_ids,alasan,jenis').eq('dosen_id', saya.id)),
    baca(sb.from('jadwal_slot').select('id,mulai,selesai,urutan,aktif')),
    baca(sb.from('dosen').select('id,nama').eq('aktif', true)),
    baca(sb.from('ref_mata_kuliah').select('kurikulum,kode,nama'))]);
  const nama = new Map(ds.data.map(d => [d.id, d.nama]));
  const [kuliah, ujian, sidangTa] = await Promise.all([muatKuliahSaya(sb, saya, lb.data, mk.data), muatUjianSaya(sb, saya, nama, mk.data, R),
    muatSidangTaSaya(sb, saya, R)]);
  const d = saringSaya({ kegiatan: kg.data, rapat: rp.data, libur: lb.data, pesertaRapat: ps.data, kegiatanDosen: kd.data }, saya);
  return kumpulkanAcara({ ...d, kuliah, ujian, sidangTa, berhalangan: acaraBerhalangan(bt.data, br.data, sl.data) }, { ...saya, peran: 'dosen' });
}
