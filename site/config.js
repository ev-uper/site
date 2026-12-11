/* =====================================================================
   KONFIGURASI SITUS — satu-satunya berkas yang perlu Anda sunting
   setelah memperbarui index.html, karya.html, monitoring.html,
   atau dosen.html.

   -------------------------------------------------------------------
   1. KUNCI SUPABASE
   -------------------------------------------------------------------
   Diisi dari: Supabase > Project Settings > API Keys
               tab "Publishable and secret"

   PENTING: gunakan kunci PUBLISHABLE (diawali sb_publishable_).
   JANGAN pernah menaruh kunci SECRET (sb_secret_) di berkas ini —
   berkas ini berada di repositori publik dan terbaca siapa saja.
   Kunci publishable memang dirancang untuk terlihat; keamanannya
   dijaga oleh Row Level Security di database, bukan oleh kerahasiaan
   kunci.
   ===================================================================== */

window.SB_URL = 'https://tapuhnplulahoxunxnjn.supabase.co';
window.SB_KEY = 'sb_publishable_dxZnouBnugQb8CVqJZsZiA_2fWiSrbQ';

/* =====================================================================
   2. ALAMAT PROFIL LUAR
   -------------------------------------------------------------------
   Alamat dasar untuk menyusun tautan profil dosen. ID dosen ditempel
   di belakang nilai-nilai ini.

   Lembaga pengelola kadang mengganti domain — SINTA pernah berpindah
   dari kemdikbud ke kemdiktisaintek, dan Scopus mengubah pola
   alamatnya. Kalau suatu saat tautan tidak berfungsi, buka satu profil
   lewat peramban, salin alamatnya, lalu sesuaikan di sini. Tidak perlu
   menyentuh berkas HTML mana pun.

   Uji cepat: gabungan nilai di bawah + ID dosen harus membuka profil
   yang benar. Contoh: PROFIL_SINTA + '1234567'
   ===================================================================== */

window.PROFIL_SINTA  = 'https://sinta.kemdiktisaintek.go.id/authors/profile/';
window.PROFIL_SCOPUS = 'https://www.scopus.com/pages/authors/';
window.PROFIL_ORCID  = 'https://orcid.org/';

/* ---------------------------------------------------------------------
   UNGGAH BERKAS BUKTI ke Google Drive prodi (apps-script).
   UPLOAD_URL     URL Web App Apps Script, berakhiran /exec.
                  Kosong = tombol unggah disembunyikan; dosen tetap bisa
                  menempel tautan seperti sebelumnya.
                  Deployment aktif sejak 2026-10-14 (yang lama di-archive dan
                  mati). Perbarui kode lewat Manage deployments > pensil >
                  New version supaya URL ini tetap; jangan archive.
   UPLOAD_MAX_MB  batas ukuran satu berkas dalam MB. Samakan dengan MAX_MB
                  di Script Properties (server yang menentukan).
                  20: usulan Claude 2026-10-09, menunggu keputusan pemilik.
   UPLOAD_EXT     ekstensi yang diterima, dipisah koma. Samakan dengan
                  ALLOWED_EXT di Script Properties.
                  Usulan Claude 2026-10-09, menunggu keputusan pemilik.
   --------------------------------------------------------------------- */
window.UPLOAD_URL    = 'https://script.google.com/macros/s/AKfycbzsLVOsk1tmT6-z8m9Fu653GF4OPPc-wvVk_FBSGXVMc9hduinyw9_IKba6KnpbRew/exec';
window.UPLOAD_MAX_MB = 20;
window.UPLOAD_EXT    = 'pdf,jpg,jpeg,png,docx,xlsx';

/* =====================================================================
   4. MODUL YANG DIMATIKAN
   -------------------------------------------------------------------
   Daftar modul opsional yang tidak dipakai situs ini (site/fitur.js).
   Ditulis install.py dari pilihan paket (pemilik 2026-11-12):
     lengkap     []  (semua modul menyala)
     akreditasi  ['rapat', 'hibah', 'kalender', 'pengingat', 'kepakaran', 'sdgs']
   Nilai sah: rapat, hibah, kalender, pengingat, kepakaran, sdgs.
   Modul yang mati hilang dari menu, Monitoring, dan Panduan; datanya
   (bila ada) tidak dihapus dan tampil lagi bila modulnya dinyalakan.
   ===================================================================== */
window.FITUR_MATI = ['rapat', 'hibah', 'kalender', 'pengingat', 'kepakaran', 'sdgs', 'kemahasiswaan', 'jadwal', 'kabar', 'profil_prodi', 'publik', 'operasional'];
/* =====================================================================
   Kode nama kelas (Penyusunan kelas, kelas.js usulNamaKelas)
   -------------------------------------------------------------------
   Nama kelas = <kode><semester MK><huruf bila lebih dari satu kelas>,
   mis. CV1 (satu kelas), CV1A dan CV1B (dua kelas). Nilai sah: huruf/angka
   pendek kode program studi; '' = nama lama A, B, C.
   Asal: pemilik 2026-11-28 ("CV adalah kode sipil, 1 adalah semester, A dan B
   jika lebih dari satu kelas; kalau cuma 1 kelas cukup CV1").
   ===================================================================== */
window.KODE_KELAS = 'CV';
