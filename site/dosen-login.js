// Baris dosen untuk sesi login (pemilik 2026-11-13, instal-lengkap.sql):
// dosen boleh masuk dengan email utama atau email alternatif. id_dosen_login()
// memetakan email login ke dosen; sebelum patch 69 dijalankan (rpc galat)
// pencarian kembali ke cara lama, email login = dosen.email.
//
// Percepat (pemilik 2026-12-03, instal-lengkap.sql): saya_masuk() mengembalikan baris dosen dan jabatan koordinator
// dalam satu permintaan, sekali per muat halaman (dipakai bersama menu.js pengguna() dan dosenLogin() halaman).
// Tanpa patch 246 (rpc galat) semua kembali ke cara lama.
const MASUK = new WeakMap();   // klien sb -> { em, p }
export function sayaMasuk(sb, session, segar = false){
  const em = String(session?.user?.email || '').toLowerCase(), x = MASUK.get(sb);
  if (x && !segar && x.em === em) return x.p;
  const p = sb.rpc('saya_masuk').then(r => (r.error || !r.data || typeof r.data !== 'object' ? null : r.data), () => null);
  MASUK.set(sb, { em, p });
  return p;
}

/** Kolom dari baris lengkap; kolom yang tidak ada = galat seperti select biasa (profil.html bergantung padanya). */
export function pilihKolom(baris, kolom){
  if (String(kolom).trim() === '*') return { data: baris, error: null };
  const ks = String(kolom).split(',').map(s => s.trim()).filter(Boolean);
  const kurang = ks.find(k => !(k in baris));
  if (kurang) return { data: null, error: { message: `column dosen.${kurang} does not exist` } };
  return { data: Object.fromEntries(ks.map(k => [k, baris[k]])), error: null };
}

export async function dosenLogin(sb, session, kolom = '*'){
  // Kolom berelasi/beralias tidak bisa diambil dari baris lengkap: pakai cara lama.
  if (!/[():!]/.test(kolom)) {
    const m = await sayaMasuk(sb, session);
    if (m && !m.dosen) return { data: null, error: null };
    // Kolom yang tidak ada di baris lengkap: biar server yang menjawab lewat cara lama (galatnya sama dengan select biasa).
    if (m) { const p = pilihKolom(m.dosen, kolom); if (!p.error) return p; }
  }
  const { data: id, error } = await sb.rpc('id_dosen_login');
  if (error) return sb.from('dosen').select(kolom).ilike('email', session.user.email).maybeSingle();
  if (!id) return { data: null, error: null };
  return sb.from('dosen').select(kolom).eq('id', id).maybeSingle();
}
