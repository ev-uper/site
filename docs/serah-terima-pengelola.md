# Serah terima pengelola situs kinerja prodi

Untuk Kaprodi, admin prodi, dan pengelola teknis berikutnya (pemilik 2026-12-01, "panduan kesinambungan").
Tujuannya agar situs tetap berjalan bila pengelolanya berganti. Bukti butir LAM Teknik 4 (SOP utama; aras
kewenangan efektif untuk jangka panjang), 53 (tata cara dokumentasi dalam perangkat SPMI), dan 5
(pengembangan sumber daya).

Dokumen ini merangkai dan menunjuk dokumen lain; rinciannya ada di sana:

| Dokumen | Isi |
|---|---|
| `docs/panduan-pemasangan.md` | memasang dari nol: akun, database, email masuk, Apps Script, GitHub |
| `docs/bangun-otomatis.md` | bangun situs tiap jam, cadangan data, pemulihan |
| `docs/langkah-keamanan-akun.md` | MFA dan pengamanan akun Supabase, GitHub, Google |
| `docs/panduan-prodi-baru.md` | memakai situs ini untuk prodi lain |
| Situs › Panduan (`panduan.html`) | cara memakai tiap halaman; bagian admin 22–29 |

## 1. Akun dan kepemilikan

Situs bergantung pada empat akun. Masing-masing harus punya **paling sedikit dua pemilik/admin** yang
masih aktif di prodi, dengan MFA menyala (`langkah-keamanan-akun.md`).

| Akun | Isinya | Yang diserahkan |
|---|---|---|
| Google (Gmail prodi) | Apps Script (unggah berkas, email, pengingat), folder Drive bukti dan berkas mahasiswa | kata sandi lewat jalur resmi prodi, nomor/aplikasi Verifikasi 2 Langkah |
| GitHub (organisasi prodi) | kode situs (`cv-data`), situs terbit (`cv-site`), GitHub Actions | jadikan pengelola baru *Owner* organisasi, cabut yang lama |
| Supabase | basis data, login dosen | undang pengelola baru sebagai *Owner* proyek, cabut yang lama |
| Komputer prodi | salinan repo, `rahasia.env`, folder cadangan Drive | salin repo dan rahasia lewat media prodi, bukan email/chat |

Rahasia (kunci API, kata sandi, isi `rahasia.env`, Script Properties) **tidak pernah** ditulis di
dokumen, chat, atau repo. Script Properties di Apps Script yang harus ada (nama saja): `SUPABASE_KEY`,
`FOLDER_ID`, `MHS_KUNCI`, `MHS_DOMAIN`, `MHS_SITUS`, `CPL_KUNCI`, `LKD_SANDI`, `CADANGAN_DRIVE_KUNCI`,
`CADANGAN_FOLDER_ID`, `CADANGAN_TOKEN`, `GITHUB_DISPATCH_TOKEN`, `GITHUB_REPO`, `MAX_MB`, `ALLOWED_EXT`.
Isinya dicatat di tempat aman milik prodi.

## 2. Pergantian pejabat (di situs)

1. **Kaprodi baru**: Pengelolaan › Penugasan koordinator. Isi tanggal *selesai* pada Kaprodi lama, tambah
   Kaprodi baru dengan tanggal *mulai*. Wewenang hanya berlaku selama periode penugasan; tanda tangan
   elektronik (RPS, surat, laporan semester, cuti/pengunduran diri) memakai Kaprodi yang menjabat pada
   tanggal itu. Unggah SK ke pustaka dokumen sebagai bukti tata pamong.
2. **Koordinator KP/TA, GKM, kepala lab, pembina kemahasiswaan**: sama, di halaman yang sama.
3. **Admin prodi**: Pengelolaan › Kelola dosen, peran *admin*. Atas nama hanya untuk RPS (aturan pemilik);
   persetujuan lain (dispensasi, cuti, pengunduran diri) oleh pejabat yang menjabat.
4. **Dosen pindah**: Kelola dosen, matikan *Aktif* (jangan dihapus: karya dan riwayatnya tetap terhitung).
5. **Dosen wali**: Perwalian › Data mahasiswa, atur wali per mahasiswa untuk semester berjalan.

## 3. Pekerjaan rutin

### Mingguan
- Senin (hari kerja pertama): email ringkasan **Kesehatan sistem** ke admin. Merah/terlambat? buka
  Ruang kerja › Mutu dan pemantauan › Dasbor operasional.
- Cadangan Drive ke komputer/hard disk prodi: `python run_cadangan_drive.py` (atau tombol Run di VS Code;
  bisa dijadwalkan di Task Scheduler). Hasilnya tampil di panel Kesehatan sistem.
- Cadangan data basis data berjalan sendiri (`pemeliharaan.yml` → `cadangan/*.csv` di repo).

### Awal semester
1. **Kalender kegiatan**: masa kuliah, UTS/UAS, yudisium; **hari libur** tahun berjalan (SKB libur nasional
   dan cuti bersama, libur kampus). Hari libur dipakai hitungan hari kerja (pengingat, waktu layanan).
2. **Penyusunan kelas** → **Jadwal kuliah** (disusun, lalu disahkan Kaprodi).
3. **Perwalian › Data mahasiswa**: impor daftar mahasiswa aktif semester ini dari SIAKAD (IPK, SKS), atur dosen wali.
   Tanpa ini, cuti tidak bisa dikirim mahasiswa dan riwayat akademik kosong.
4. Ingatkan dosen: RPS, jadwal berhalangan (Pengingat › Belum pernah masuk untuk dosen baru).

### Akhir semester
1. **Pantauan semester**: unduh/simpan laporan akhir semester; disahkan Kaprodi (QR).
2. Evaluasi pembelajaran dan nilai CPL (`run_cpl.py` di komputer admin).
3. Kelola layanan mahasiswa: baca nilai dan **waktu layanan**, tindak lanjuti yang melewati target.

### Tahunan
- TS berganti pada bulan September. Isi Data prodi untuk TS baru; unduh LKPS dan draf LED di Skor.
- Laporan tahunan (Skor › Unduh laporan tahunan).
- Survei kepuasan pemangku, AMI, RTM sesuai siklus SPMI (Standar SPMI dan siklus PPEPP).
- Periksa kepemilikan akun (bagian 1) dan MFA.

## 4. Perubahan teknis (pengelola teknis)

1. Patch basis data: `supabase/NNN-patch-*.sql` dijalankan **berurutan** di Supabase › SQL Editor, sebelum
   situs yang memakainya diterbitkan. Patch aman dijalankan ulang.
   - Kebijakan RLS baru memakai `(select public.me())` dan `(select public.is_admin())`, bukan
     `public.me()` langsung (patch 232: tanpa bungkus, kueri berjalan per baris dan lambat).
   - Jangan memanggil `pasang_jaga_hanya_baca()` saat situs ramai (bisa deadlock); pasang trigger
     `jaga_hanya_baca` per tabel.
2. Kode situs: sunting `site/`, uji (`python -m pytest -q`, `node --test tests/js/`), lalu
   `.\sync.ps1 -Commit` dan `.\sync.ps1 -Push`. Bila push tidak terkirim ("ahead 1"), jalankan
   `git -C <folder repo> push`. Cap versi berkas (`stamp_versions.py`) berjalan otomatis saat commit.
3. Apps Script: salin `apps-script/Code.gs` ke editor Apps Script, lalu Deploy › Manage deployments ›
   New version. Dasbor operasional menunjukkan bila versinya belum sama dengan situs.
4. Situs dibangun ulang tiap jam (menit ke-23); terbit segera: `bangun-dan-push.bat`.

## 5. Bila ada masalah

| Gejala | Langkah |
|---|---|
| Halaman kosong / "Halaman gagal dimuat" | Ctrl+Shift+R; bila tetap, cek GitHub Actions dan versi berkas |
| Email (pengingat, tautan) tidak terkirim | Dasbor operasional: laporan Apps Script; kuota email harian; deploy ulang Apps Script |
| Data rusak atau terhapus | Pemulihan dari `cadangan/` (`bangun-otomatis.md`, bagian Pemulihan cadangan); jejak per baris di Pengelolaan › Jejak perubahan |
| Akun pengelola tidak bisa dipakai | pemilik kedua akun (bagian 1) mengambil alih; ganti kata sandi dan rahasia |
| Halaman lambat | ukur di Console peramban; periksa kebijakan RLS baru (bagian 4.1) |

## 6. Saat serah terima

- [ ] Pengelola baru menjadi pemilik kedua di Google, GitHub, Supabase; MFA menyala.
- [ ] Rahasia diserahkan lewat media prodi; pengelola lama dicabut setelah pengelola baru berhasil masuk.
- [ ] Penugasan koordinator diperbarui; SK diunggah.
- [ ] Pengelola baru berhasil: menjalankan satu patch uji kecil (atau verifikasi), deploy Apps Script,
      commit/push satu perubahan kecil, dan menjalankan cadangan Drive.
- [ ] Dokumen ini diperbarui bila ada yang berubah.
