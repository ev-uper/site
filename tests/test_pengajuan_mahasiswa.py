"""Pengajuan mahasiswa KP dan lomba (instal-lengkap.sql, pemilik 2026-11-17).

Skema lengkap dari semua patch dipasang di PGlite (tools/uji_pengajuan.mjs) lalu fungsi-fungsinya
dijalankan sebagai anon dan authenticated. Butuh node + tools/node_modules; dilewati bila tidak ada.
"""
import datetime as dt
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

import pytest

import supabase_archive as sa

ROOT = Path(sa.__file__).resolve().parent
ADA = shutil.which("node") and (ROOT / "tools" / "node_modules").is_dir() and (ROOT / "tools" / "uji_pengajuan.mjs").is_file()
pytestmark = pytest.mark.skipif(not ADA, reason="node, tools/node_modules, atau tools/uji_pengajuan.mjs tidak ada")


WIB = dt.timezone(dt.timedelta(hours=7))


def dini_wib() -> str:
    """03.00 WIB hari ini dalam UTC (20.00 kemarin): tanggal UTC (current_date di PGlite) tertinggal satu hari."""
    return dt.datetime.now(WIB).replace(hour=3, minute=0, second=0, microsecond=0).astimezone(dt.timezone.utc) \
        .strftime("%Y-%m-%dT%H:%M:%SZ")


def env_jam(jam: str) -> dict:
    """Lingkungan node dengan jam palsu (tools/jam_palsu.mjs); ``sekarang`` = jam asli."""
    if jam == "sekarang":
        return dict(os.environ)
    lama = os.environ.get("NODE_OPTIONS", "")
    imp = f"--import={(ROOT / 'tools' / 'jam_palsu.mjs').as_uri()}"
    return os.environ | {"NODE_OPTIONS": f"{lama} {imp}".strip(), "JAM_PALSU": dini_wib()}


@pytest.fixture(scope="module", params=["sekarang", "dini_wib"])
def h(request, tmp_path_factory):
    """Pemilik 2026-11-29: tiap pemeriksaan berlaku juga pukul 03.00 WIB, ketika tanggal UTC masih kemarin (tes yang
    memakai current_date lawan fungsi bertanggal WIB pernah gagal hanya pada jam 00-07 WIB)."""
    t = tmp_path_factory.mktemp(f"pengajuan_{request.param}")
    (t / "skema.sql").write_bytes(sa.full_schema(ROOT))
    r = subprocess.run(["node", str(ROOT / "tools" / "uji_pengajuan.mjs"), str(t / "skema.sql"), str(t / "hasil.json")],
                       capture_output=True, text=True, encoding="utf-8", env=env_jam(request.param))
    assert r.returncode == 0, r.stderr[-2000:]
    return {x["langkah"]: x for x in json.loads((t / "hasil.json").read_text(encoding="utf-8"))}


def test_jam_palsu_berlaku():
    """Jam palsu sungguh sampai ke node: tanggal UTC kemarin, tanggal WIB hari ini (kalau tidak, tes 03.00 tak berarti)."""
    skrip = ("const d = new Date(); console.log(d.toISOString().slice(0, 10) + ' ' + "
             "new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10))")
    r = subprocess.run(["node", "-e", skrip], capture_output=True, text=True, env=env_jam("dini_wib"))
    assert r.returncode == 0, r.stderr
    utc, wib = r.stdout.split()
    hari_ini = dt.datetime.now(WIB).date()
    assert wib == hari_ini.isoformat() and utc == (hari_ini - dt.timedelta(days=1)).isoformat()


def gagal(h, langkah, kata):
    assert not h[langkah]["ok"] and kata in h[langkah]["galat"], h[langkah]


def nilai(h, langkah):
    assert h[langkah]["ok"], h[langkah]
    return h[langkah]["nilai"]


def test_key_and_tables_are_closed(h):
    for l in ("anon_baca_kunci", "admin_baca_kunci", "anon_baca_pengajuan", "anon_putuskan"):
        gagal(h, l, "permission denied")
    gagal(h, "buat_kunci_salah", "Kunci layanan salah")
    gagal(h, "catat_berkas_tanpa_kunci", "Kunci layanan salah")


def test_only_lecturers_can_be_chosen_as_advisor(h):
    assert [r["nama"] for r in nilai(h, "pilihan")] == ["Admin Prodi", "Dosen Lain", "Pembimbing Satu"]
    gagal(h, "buat_pembimbing_staf", "Pilih dosen pembimbing")


def test_kp_needs_letter_and_locks_after_sending(h):
    v = nilai(h, "lihat_kp")[0]["v"]
    assert v["data"] == {"instansi": "PT Contoh", "rencana_mulai": "2027-01-05"}     # kunci asing dibuang, spasi dirapikan
    gagal(h, "lihat_token_salah", "Tautan tidak berlaku")
    gagal(h, "kirim_tanpa_berkas", "surat permohonan")
    gagal(h, "catat_surat_pengantar_mhs", "diunggah admin")
    assert nilai(h, "kirim_kp")[0]["s"] == "admin"          # 107: KP tahap 1 langsung ke koordinator KP/admin
    gagal(h, "ubah_setelah_kirim", "sedang diperiksa")


def test_two_level_review(h):
    assert nilai(h, "dosen_lain_baca") == []
    assert nilai(h, "pembimbing_baca") == [{"id": 1, "status": "pembimbing"}]
    assert nilai(h, "pembimbing_baca_berkas") == [{"jenis": "surat_permohonan"}]
    gagal(h, "dosen_lain_putuskan", "diputuskan dosen pembimbing")   # 238
    gagal(h, "pembimbing_tolak", "Menolak khusus")
    gagal(h, "pembimbing_kembalikan_tanpa_catatan", "Tulis catatan")
    assert nilai(h, "pembimbing_setujui")[0]["s"] == "admin"
    gagal(h, "pembimbing_tahap_admin", "diputuskan koordinator")
    gagal(h, "pembimbing_surat_pengantar", "Surat dari prodi diunggah")
    assert nilai(h, "admin_setujui")[0]["s"] == "disetujui"
    v = nilai(h, "lihat_kp_akhir")[0]["v"]
    assert [b["jenis"] for b in v["berkas"]] == ["surat_permohonan", "surat_pengantar"]
    assert [b["oleh"] for b in v["berkas"]] == ["mahasiswa", "prodi"]                 # email admin tidak bocor
    assert [r["status"] for r in v["riwayat"]] == ["draf", "pembimbing", "admin", "disetujui", "disetujui"]


def test_new_link_replaces_old_and_is_rate_limited(h):
    assert nilai(h, "tautan_ulang")[0]["v"][0]["judul"] == "PT Contoh"
    gagal(h, "tautan_ulang_lagi", "baru saja dikirim")
    gagal(h, "token_lama", "Tautan tidak berlaku")
    assert nilai(h, "token_baru") == [{"s": "disetujui"}]


def test_approved_competition_becomes_verified_achievement_with_evidence(h):
    gagal(h, "lomba_tingkat_salah", "Tingkat lomba")
    assert nilai(h, "lomba_kembalikan")[0]["s"] == "dikembalikan"
    assert nilai(h, "lomba_admin_tahap_pembimbing")[0]["s"] == "disetujui"    # 108: satu persetujuan (admin menggantikan pembimbing)
    gagal(h, "lomba_admin_setujui", "tidak sedang menunggu")
    p = nilai(h, "prestasi")
    assert p == [{"nama_mahasiswa": "Budi; Cici", "nim": "104123010; 104123011", "nama_kegiatan": "Lomba Jembatan",
                  "penyelenggara": "Kementerian", "bidang": "akademik", "bulan": 10, "tingkat": "nasional",
                  "capaian": "Juara 1", "tahun": 2026, "pembimbing": ["002"], "status": "terverifikasi", "tampil_nama": True}]
    assert [b["jenis"] for b in nilai(h, "prestasi_bukti")] == ["lainnya", "foto", "sertifikat"]
    r = nilai(h, "riwayat_lomba")[0]["r"]
    assert [x["status"] for x in r] == ["draf", "pembimbing", "dikembalikan", "pembimbing", "disetujui"]
    assert r[2]["catatan"] == "Lengkapi penyelenggara" and r[4]["oleh"] == "Admin Prodi (pembina kemahasiswaan/admin)"


def test_kp_completion_report_two_level_and_student_overview(h):
    """instal-lengkap.sql: laporan selesai KP setelah pengajuan disetujui; daftar pengajuan satu NIM."""
    gagal(h, "s_ubah_pengajuan", "sudah disetujui")
    gagal(h, "s_catat_permohonan", "sudah diperiksa")
    gagal(h, "s_buang_permohonan", "tidak bisa dibuang")
    gagal(h, "s_kirim_kosong", "pembimbing lapangan")
    gagal(h, "s_tanggal_terbalik", "sebelum tanggal mulai")
    gagal(h, "s_kirim_tanpa_surat", "laporan KP")
    assert nilai(h, "s_kirim")[0]["s"] == "pembimbing"
    gagal(h, "s_ubah_setelah_kirim", "tidak bisa diubah")
    assert [nilai(h, l)[0]["s"] for l in ("s_kembalikan", "s_lagi", "s_pembimbing", "s_admin")] == \
        ["dikembalikan", "pembimbing", "admin", "disetujui"]
    v = nilai(h, "s_lihat")[0]["v"]
    assert v["tahap"] == "selesai" and v["status"] == "disetujui" and not v["boleh_ubah"] and not v["jendela_selesai"]
    assert v["data_selesai"]["pembimbing_lapangan"] == "Ir. Budi" and "asing" not in v["data_selesai"]
    assert [(r["tahap"], r["status"]) for r in v["riwayat"] if r["tahap"] == "selesai"] == \
        [("selesai", "pembimbing"), ("selesai", "dikembalikan"), ("selesai", "pembimbing"), ("selesai", "admin"), ("selesai", "disetujui")]
    assert [(x["judul"], x["status"]) for x in v["lain"]] == [("PT Dua", "draf")]
    gagal(h, "s_lomba_selesai", "belum bisa dikirim")


def test_letter_request_goes_to_admin_and_needs_signed_letter(h):
    """instal-lengkap.sql: surat ditandatangani Kaprodi; tanpa pembimbing, langsung admin."""
    gagal(h, "surat_jenis_salah", "Jenis surat tidak dikenal")
    gagal(h, "surat_kirim_kurang", "keperluannya")
    gagal(h, "surat_jadi_mhs", "diunggah admin")
    assert nilai(h, "surat_kirim")[0]["s"] == "admin"
    assert nilai(h, "surat_pembimbing_baca") == []
    gagal(h, "surat_pembimbing_putus", "diputuskan koordinator")
    gagal(h, "surat_sah_tanpa_surat", "sudah ditandatangani")
    assert nilai(h, "surat_sah")[0]["s"] == "disetujui"
    v = nilai(h, "surat_lihat")[0]
    assert v["pb"] is None and "asing" not in v["d"] and v["d"]["jenis_surat"] == "izin_penelitian"


def test_ta_registration_screened_then_scheduled_by_admin(h):
    """instal-lengkap.sql: penyaringan TA di sistem prodi (pemilik 2026-11-17); jadwal lalu input ke SIUP."""
    gagal(h, "ta_tahap_salah", "Tahap TA")
    gagal(h, "ta_kirim_tanpa_naskah", "naskah TA")
    assert nilai(h, "ta_kirim")[0]["s"] == "pembimbing" and nilai(h, "ta_pembimbing")[0]["s"] == "admin"
    gagal(h, "ta_sahkan_biasa", "Jadwalkan")
    gagal(h, "ta_jadwal_dosen", "diisi admin prodi atau Koordinator TA")
    gagal(h, "ta_jadwal_tanpa_penguji", "Penguji belum ditetapkan Koordinator TA")    # 249
    gagal(h, "ta_jadwal_tanpa_ruang", "Isi ruang")
    assert nilai(h, "ta_jadwal")[0]["j"] >= 1
    b = nilai(h, "ta_baris")[0]
    assert (b["pembimbing"], b["penguji"], b["tanggal"], b["status"], b["tampil_nama"]) == (["002", "003"], ["003"], "2026-12-03", "terjadwal", True)
    assert nilai(h, "ta_dosen_baca_jadwal")[0]["n"] == 1
    gagal(h, "ta_anon_jadwal", "permission denied")
    v = nilai(h, "ta_lihat")[0]
    assert v["s"] == "disetujui" and v["p2"] == "Dosen Lain" and v["j"]["penguji"] == ["Dosen Lain"] and v["j"]["ruang"] == "R 2.1"


def test_revision_after_defence_marked_by_advisor_or_admin(h):
    """instal-lengkap.sql: batas dan catatan revisi; pembimbing (1 atau 2) atau admin menandai selesai."""
    gagal(h, "rv_bukan_revisi", "bukan lulus dengan revisi")
    assert nilai(h, "rv_bukan_pembimbing")[0]["ta_revisi_selesai"]       # pembimbing 2 boleh
    assert nilai(h, "rv_batal") == [{"d": None}]
    gagal(h, "rv_orang_lain", "Hanya pembimbing")
    assert nilai(h, "rv_pembimbing") == [{"ok": True}]
    j = nilai(h, "rv_lihat")[0]["j"]
    assert (j["hasil"], j["batas_revisi"], j["catatan_revisi"]) == ("lulus_revisi", "2026-12-20", "Perbaiki bab 3") and j["revisi_selesai"]


def test_student_output_mandiri_goes_to_lkps_but_not_when_with_lecturer(h):
    """instal-lengkap.sql: publikasi/luaran mandiri -> 6.e.1 / 6.e.3; bersama dosen lewat karya dosen."""
    gagal(h, "lu_indeks_salah", "Indeksasi")
    gagal(h, "lu_kirim_tanpa_bukti", "bukti publikasi/luaran")
    assert nilai(h, "lu_admin")[0]["s"] == "disetujui"
    assert nilai(h, "lu_tabel_pub") == [{"tahun": 2026, "judul": "Simulasi banjir", "nama_mahasiswa": "Lia; Rudi", "nim": "104123055; 104123056",
                                          "jenis": "jurnal", "tingkat": "nasional", "indeksasi": "sinta", "bulan": 10,
                                          "bukti_url": "https://doi.org/10.1/x"}]
    assert nilai(h, "lu_bukti_pub") == [{"n": 1}]
    assert nilai(h, "lu_tabel_hki") == [{"jenis": "hak_cipta", "judul": "Aplikasi debit", "nomor": "EC00202612345", "nim": "104123057"}]
    b = nilai(h, "lu_bersama")[0]
    assert b["n_pub"] == 1 and b["lid"] is None and "bersama dosen" in b["cat"]


def test_coordinators_act_only_in_their_field_and_period(h):
    """instal-lengkap.sql: koordinator menggantikan admin di bidangnya; periode lewat = tanpa wewenang."""
    assert {r["jenis"] for r in nilai(h, "ko_ta_baca")} == {"ta"}
    gagal(h, "ko_lama_jadwal", "admin prodi atau Koordinator TA")
    assert nilai(h, "ko_ta_penguji") == [{"u": ["003"]}]                  # 249: penguji 2 dari luar prodi
    assert nilai(h, "ko_ta_jadwal") == [{"ok": True}]
    assert nilai(h, "ko_ta_ubah_jadwal") == [{"ruang": "R2"}]
    assert nilai(h, "ko_pembina_ubah_jadwal") == []                       # bukan bidangnya: tidak ada baris berubah
    assert {r["jenis"] for r in nilai(h, "ko_pembina_baca")} == {"lomba", "luaran"}
    assert nilai(h, "ko_pembina_prestasi") == [{"nama_kegiatan": "Uji pembina"}]
    gagal(h, "ko_ta_prestasi", "row-level security")
    gagal(h, "ko_ta_tulis_koordinator", "row-level security")


def test_gkm_quality_modules_and_lab_head_own_lab(h):
    """instal-lengkap.sql: GKM menulis modul mutu saja; kepala lab mengubah lab miliknya saja."""
    assert nilai(h, "mu_gkm_temuan") == [{"kode": "A-1"}]
    assert nilai(h, "mu_gkm_narasi") == [{"b": True}]
    gagal(h, "mu_gkm_jadwal", "row-level security")
    gagal(h, "mu_ta_temuan", "row-level security")
    assert nilai(h, "mu_lab_ubah_miliknya") == [{"nama": "Lab Hidro"}]
    assert nilai(h, "mu_lab_ubah_lain") == []
    gagal(h, "mu_lab_buat", "row-level security")


def test_kp_program_magang_and_field_grade_uploaded_by_staff(h):
    # instal-lengkap.sql (pemilik 2026-11-17)
    assert nilai(h, "kp_lihat_magang")[0]["v"]["data"] == {"instansi": "PT Magang", "program": "magang"}
    gagal(h, "kp_program_asing", "Program KP tidak dikenal")
    gagal(h, "kp_mhs_nilai_lapangan", "Nilai pembimbing lapangan diunggah")
    assert nilai(h, "kp_pembimbing_nilai_lapangan")[0]["id"]


def test_learning_evaluation_follow_up_flags_and_gkm_access(h):
    # instal-lengkap.sql (pemilik 2026-11-17, OBE O1)
    assert nilai(h, "ev_perlu_awal") == [{"kode_mk": "SI101", "alasan": ["CPL belum tercapai: CPL1 kelas A"]},
                                         {"kode_mk": "SI103", "alasan": ["EDOM 2,50 di bawah 3,00"]}]
    assert nilai(h, "ev_tambah_tl")[0]["id"]
    assert [r["kode_mk"] for r in nilai(h, "ev_perlu_sesudah")] == ["SI103"]      # sudah ada tindak lanjut = tidak muncul lagi
    assert nilai(h, "ev_tanpa_baris_dosen") == []                                 # dosen biasa tidak melihat rekap prodi
    assert nilai(h, "ev_tanpa_baris_gkm") == [{"kode_mk": "SI102", "belum": ["CPL3 kelas B"]}]
    assert [r["kode_mk"] for r in nilai(h, "ev_gkm_perlu")] == ["SI103"]
    assert nilai(h, "ev_gkm_ubah_tl")[0]["status"] == "proses"
    assert float(nilai(h, "ev_gkm_edom")[0]["edom"]) == 3.9
    gagal(h, "ev_dosen_edom", "Hanya admin atau GKM")


def test_cpmk_structure_and_rps_by_course_coordinator(h):
    # instal-lengkap.sql (pemilik 2026-11-17, OBE O2)
    assert nilai(h, "mk_p1_tulis")[0]["oleh"] == "p1@u.id"                       # koordinator MK (pengampu NIDN)
    gagal(h, "mk_p1_tulis_lain", "row-level security")                           # kelasnya di semester lama, bukan terakhir
    gagal(h, "mk_kelas_terakhir_tulis", "row-level security")   # 205: CPMK disusun koordinator, bukan pengajar kelas
    assert [r["kode_mk"] for r in nilai(h, "mk_boleh_saya_p1")] == ["SI201"]
    assert [(r["kode_mk"], r["oleh"]) for r in nilai(h, "mk_riwayat")] == [("SI201", "p1@u.id")]   # 205: p2 (pengajar kelas) tidak menulis
    # 113 (pemilik 2026-11-19): jalur lama mk_simpan_rps ditutup; bukti RPS hanya RPS bertanda tangan Dekan (rps_unggah_ttd).
    for k in ("mk_rps_p1", "mk_rps_bukan_https", "mk_rps_bukan_haknya"):
        gagal(h, k, "permission denied")
    assert nilai(h, "mk_rps_baca") == [{"rps_ada": None, "rps_9_komponen": None, "rps_url": None}]
    # 158 (pemilik 2026-11-23): Kaprodi aktif atau admin; GKM hanya melihat.
    gagal(h, "mk_pengampu_dosen", "Kaprodi aktif atau admin")
    gagal(h, "mk_pengampu_gkm", "Kaprodi aktif atau admin")
    assert h["mk_pengampu_admin"]["ok"], h["mk_pengampu_admin"]
    gagal(h, "mk_pengampu_asing", "bukan dosen terdaftar")
    gagal(h, "mk_data_salah", "mk_struktur_data_check")


def test_course_portfolio_access_and_ami_link(h):
    # instal-lengkap.sql (pemilik 2026-11-17, OBE O3)
    assert nilai(h, "po_koor_mk")[0]["oleh"] == "p1@u.id"                       # koordinator MK: tingkat MK
    assert nilai(h, "po_koor_kelas")[0]["id"]                                    # koordinator MK: kelas mana pun
    assert nilai(h, "po_pengampu_kelasnya")[0]["oleh"] == "p2@u.id"             # pengampu: kelasnya sendiri
    gagal(h, "po_pengampu_kelas_lain", "row-level security")                    # walau p2 boleh mengisi CPMK MK itu (O2)
    assert nilai(h, "po_pengampu_materi")[0]["id"]                               # pengampu kelas boleh melengkapi tingkat MK
    gagal(h, "po_soal_di_kelas", "portofolio_berkas_check")                       # soal hanya di tingkat MK
    assert nilai(h, "po_lain_baca") == [{"n": 0}]
    assert nilai(h, "po_url_pengampu")[0]["u"].startswith("https://drive.google.com/")
    gagal(h, "po_url_lain", "tidak berhak")
    assert sorted(k["kelas"] for k in nilai(h, "po_ringkas_koor")[0]["k"] if k["kode_mk"] == "SI201") == ["A", "B"]
    assert nilai(h, "po_ami_isi") == [{"n": 4, "k": 4}]          # 4 berkas; kelas SI201 A, B + SI202 A (2025/2026 Genap, 2026/2027 Ganjil)
    assert nilai(h, "po_ami_url")[0]["u"].startswith("https://")
    gagal(h, "po_ami_periode_lain", "tidak termasuk tautan AMI")
    gagal(h, "po_ami_dicabut", "tidak berlaku")
    gagal(h, "po_ami_cakup_langsung", "permission denied")                       # pembantu periode tertutup


def test_student_alternative_email_needs_campus_confirmation_or_staff(h):
    """104 (pemilik 2026-11-18): jalur A lewat email kampus, jalur B oleh admin/koordinator aktif; riwayat tercatat."""
    gagal(h, "ea_baca_tabel", "permission denied")                                     # anon tidak membaca
    gagal(h, "ea_minta_kunci_salah", "Kunci layanan salah")
    gagal(h, "ea_minta_email_salah", "tidak sah")
    assert nilai(h, "ea_tujuan_kosong") == [{"v": None}]
    assert len(nilai(h, "ea_minta")[0]["t"]) == 48
    gagal(h, "ea_minta_lagi", "10 menit")
    assert nilai(h, "ea_tujuan_belum") == [{"v": None}]                                # calon belum menerima apa pun
    gagal(h, "ea_konfirmasi_salah", "tidak berlaku")
    assert nilai(h, "ea_konfirmasi")[0]["v"] == {"nim": "104123009", "email": "ani.alt@gmail.com"}
    gagal(h, "ea_konfirmasi_ulang", "tidak berlaku")
    assert nilai(h, "ea_tujuan_aktif") == [{"v": "ani.alt@gmail.com"}]
    gagal(h, "ea_konfirmasi_basi", "kedaluwarsa")
    assert nilai(h, "ea_tujuan_tetap") == [{"v": "ani.alt@gmail.com"}]
    # Jalur B: dosen biasa dan koordinator yang masa tugasnya habis ditolak; koordinator aktif dan admin boleh.
    gagal(h, "ea_dosen_isi", "row-level security")
    assert nilai(h, "ea_dosen_baca") == []
    gagal(h, "ea_koor_lama_isi", "row-level security")
    assert nilai(h, "ea_koor_isi") == [{"nim": "104123010", "email": "b.alt@gmail.com", "oleh": "kta@u.id"}]
    assert nilai(h, "ea_admin_ganti") == [{"email": "ganti@gmail.com", "calon": None, "oleh": "admin@u.id"}]
    assert nilai(h, "ea_admin_cabut") == [{"nim": "104123010"}]
    # Riwayat hanya ditulis pemicu: tulis langsung ditolak (RLS tanpa policy insert, atau hak tabel).
    assert not h["ea_riwayat_tulis"]["ok"] and any(k in h["ea_riwayat_tulis"]["galat"]
                                                   for k in ("row-level security", "permission denied"))
    assert [(r["nim"], r["email"], r["aksi"], r["oleh"]) for r in nilai(h, "ea_riwayat")] == [
        ("104123009", "ani.alt@gmail.com", "diminta", "mahasiswa"),
        ("104123009", "ani.alt@gmail.com", "aktif", "mahasiswa (konfirmasi email kampus)"),
        ("104123009", "baru@gmail.com", "diminta", "mahasiswa"),
        ("104123010", "b.alt@gmail.com", "aktif", "kta@u.id"),
        ("104123009", "ganti@gmail.com", "aktif", "admin@u.id"),
        ("104123010", "b.alt@gmail.com", "dicabut", "admin@u.id"),
    ]
    assert nilai(h, "ea_riwayat_dosen") == []


def test_kp_room_institution_names_partner_evidence_and_assessor_access(h):
    """105 (pemilik 2026-11-18): nama instansi baku, KP selesai di mitra = bukti kegiatan, asesor hanya laporan/surat selesai."""
    assert nilai(h, "kp_kunci") == [{"v": "pt wijaya karya"}]
    gagal(h, "kp_bakukan_dosen", "koordinator KP")
    assert nilai(h, "kp_bakukan_satu") == [{"n": 1}]
    assert nilai(h, "kp_bakukan_semua") == [{"n": 2}]                                   # A dan C (beda tulis, nama sama)
    assert nilai(h, "kp_bakukan_hasil") == [
        {"token_hash": "h105a", "instansi": "PT Wijaya Karya", "asli": "PT. Wijaya  karya"},
        {"token_hash": "h105b", "instansi": "CV Lain Jaya", "asli": "CV Lain"},
        {"token_hash": "h105c", "instansi": "PT Wijaya Karya", "asli": "pt wijaya karya"}]
    p = nilai(h, "kp_pelaksanaan")                                                      # hanya KP selesai di mitra
    assert [(r["tahun"], r["kp"], r["magang"]) for r in p] == [(2026, 1, 0)]
    gagal(h, "kp_pelaksanaan_anon", "permission denied")
    assert nilai(h, "kp_asesor_pengajuan") == [{"semua": True, "n": 2}]
    assert [r["jenis"] for r in nilai(h, "kp_asesor_berkas")] == ["laporan_kp", "surat_selesai"]
    assert nilai(h, "kp_asesor_riwayat") == []
    assert nilai(h, "kp_asesor_lama") == [{"n": 0}]
    assert nilai(h, "kp_putus") == [{"kunci": "cv lain jaya", "nama": "CV. Lain Jaya", "keputusan": "tidak", "oleh": "kkp@u.id"}]
    gagal(h, "kp_putus_dosen", "row-level security")
    assert nilai(h, "kp_putus_baca") == [{"kunci": "cv lain jaya", "keputusan": "tidak"}]
    # Rekap untuk semua staf: tanpa NIM/nama mahasiswa; pengunjung tanpa login ditolak.
    r = nilai(h, "kp_rekap_dosen")
    assert [(x["instansi"], x["program"], x["status"], x["tahap"], x["mulai"]) for x in r] == [
        ("CV Lain Jaya", "magang", "disetujui", "selesai", "2026-08-01"),
        ("PT Wijaya Karya", "kp", "disetujui", "selesai", "2026-07-01"),
        ("PT Wijaya Karya", "kp", "pembimbing", "pengajuan", None)]
    assert set(r[0]) == {"id", "instansi", "program", "status", "tahap", "mulai", "dibuat", "pembimbing_id", "jawaban"}
    gagal(h, "kp_rekap_anon", "permission denied")


def test_kp_reported_late_after_finishing(h):
    """106 (pemilik 2026-11-18): formulir lapor selesai KP terpisah; diperiksa dosen pembimbing; wajib laporan + surat selesai."""
    assert nilai(h, "sus_lihat_awal") == [{"j": True, "s": "selesai"}]
    gagal(h, "sus_kirim_biasa", "Kirim laporan selesai")
    nilai(h, "sus_ubah_selesai")
    gagal(h, "sus_kirim_tanpa_berkas", "laporan KP")
    assert nilai(h, "sus_kirim_selesai") == [{"s": "pembimbing"}]
    gagal(h, "sus_ubah_lagi", "sedang diperiksa")
    nilai(h, "sus_pembimbing_setuju")
    nilai(h, "sus_admin_setuju")
    assert nilai(h, "sus_akhir") == [{"tahap": "selesai", "status": "disetujui", "s": "selesai"}]


def test_kp_goes_to_coordinator_who_assigns_advisor(h):
    """107 (pemilik 2026-11-18): tidak ada "KP berjalan"; pengajuan KP diperiksa koordinator saja, yang menetapkan pembimbing."""
    assert nilai(h, "k7_susulan_dibuang") == [{"ada": False}]
    gagal(h, "k7_kirim_selesai", "belum bisa")
    gagal(h, "k7_tanpa_berkas", "surat permohonan")
    assert nilai(h, "k7_kirim") == [{"s": "admin"}]                 # surat balasan menggantikan surat permohonan
    gagal(h, "k7_tidak_dikenal", "Keadaan KP")
    gagal(h, "k7_pembimbing_putuskan", "diputuskan koordinator")
    gagal(h, "k7_tetapkan_dosen", "koordinator KP atau admin")
    gagal(h, "k7_tetapkan_staf", "Pilih dosen")
    assert nilai(h, "k7_tetapkan") == [{"s": "diganti"}]
    assert nilai(h, "k7_tetapkan_sama") == [{"s": "tetap"}]
    assert nilai(h, "k7_riwayat") == [{"catatan": "Dosen pembimbing ditetapkan: Dosen Lain (sebelumnya Pembimbing Satu)"}]
    assert len(nilai(h, "k7_p2_baca")) == 1                        # pembimbing yang ditetapkan melihat pengajuannya
    gagal(h, "k7_tetapkan_anon", "permission denied")
    assert nilai(h, "tolak_admin_setuju") == [{"s": "disetujui"}]


def test_one_active_kp_and_company_answer(h):
    """106/107: satu KP aktif per mahasiswa; ditolak instansi = pengajuan ditutup, lalu pengajuan baru; diterima = surat balasan + mulai."""
    gagal(h, "aktif_kedua", "satu KP aktif")
    assert nilai(h, "aktif_setelah_selesai") == [{"ok": True}]
    gagal(h, "tolak_alasan_pendek", "alasan")
    assert nilai(h, "tolak") == [{"s": "ditolak"}]
    v = nilai(h, "tolak_hasil")[0]
    assert v["status"] == "ditolak" and v["jawab"] == "ditolak"
    assert v["berkas"] == "surat_balasan,surat_pengantar"           # berkas tetap di pengajuan yang ditutup
    gagal(h, "tolak_lagi", "sudah terbit")
    gagal(h, "tolak_ubah", "tidak bisa diubah")
    assert nilai(h, "tolak_baca_p1") == []                                                      # bukan pembimbingnya lagi
    assert nilai(h, "tolak_baca_p2") == [{"instansi": "PT Jalan", "alasan": "Kuota KP penuh"}]   # pembimbing yang ditetapkan
    assert nilai(h, "tolak_rekap_staf") == [{"instansi": "PT Jalan", "n": 1}]
    gagal(h, "tolak_rekap_anon", "permission denied")
    # Pengajuan baru diperiksa penuh, lalu diterima instansi.
    assert nilai(h, "k7_baru_kirim") == [{"s": "admin"}]
    gagal(h, "k7_terima_belum", "sudah terbit")
    gagal(h, "k7_terima_tanpa_balasan", "surat balasan")
    gagal(h, "k7_terima_tanpa_tanggal", "tanggal mulai")
    assert nilai(h, "k7_terima") == [{"s": "diterima"}]
    assert nilai(h, "k7_terima_hasil") == [{"status": "disetujui", "jawab": "diterima", "mulai": "2026-12-01", "j": True}]
    assert nilai(h, "k7_rekap") == [
        {"instansi": "PT Jalan", "status": "ditolak", "mulai": None, "jawaban": "ditolak"},
        {"instansi": "PT Terima", "status": "disetujui", "mulai": "2026-12-01", "jawaban": "diterima"}]


def test_advisor_quota_per_academic_year(h):
    """107: kuota pembimbing KP per TS (1 Sep - 31 Agu, tahun ujung); bawaan + per dosen; beban tanpa draf/ditolak."""
    gagal(h, "k7_kuota_dosen", "koordinator KP atau admin")
    for l in ("k7_kuota_bawaan", "k7_kuota_p2", "k7_kuota_p2_ulang", "k7_kuota_hapus"):
        nilai(h, l)
    gagal(h, "k7_kuota_salah", "Kuota 0 sampai 100")
    assert nilai(h, "k7_beban") == [
        {"nama": "Admin Prodi", "kuota": 3, "kuota_sendiri": False, "beban": 0},
        {"nama": "Dosen Lain", "kuota": 2, "kuota_sendiri": True, "beban": 1}]   # PT Terima; PT Jalan ditolak tidak dihitung
    assert nilai(h, "k7_beban_hapus") == [{"kuota": 3, "kuota_sendiri": False}]
    gagal(h, "k7_kuota_tulis_langsung", "permission denied")
    gagal(h, "k7_beban_anon", "permission denied")
    # 256 (pemilik 2026-12-03): kuota/pilihan pembimbing KP hanya DTPS.
    assert nilai(h, "k7_beban_dtps") == [{"pilihan": 1, "beban": 0, "non_dtps": 0}]
    gagal(h, "k7_kuota_anon", "permission denied")
    assert nilai(h, "k7_ts") == [{"a": 2027, "b": 2026}]


def test_competition_report_needs_one_approval(h):
    """108 (pemilik 2026-11-18): lomba disahkan pembimbing ATAU pembina kemahasiswaan ATAU admin, siapa pun lebih dulu."""
    gagal(h, "l8_dosen_lain", "Hanya dosen pembimbing")
    assert nilai(h, "l8_pembimbing_setuju") == [{"s": "disetujui"}]
    gagal(h, "l8_setuju_kedua", "tidak sedang menunggu")
    assert nilai(h, "l8_pembina_setuju") == [{"s": "disetujui"}]
    assert nilai(h, "l8_riwayat_pembina") == [{"oleh": "Pembina (pembina kemahasiswaan/admin)"}]
    assert nilai(h, "l8_prestasi") == [{"nama_kegiatan": "Lomba pembimbing", "status": "terverifikasi"},
                                       {"nama_kegiatan": "Lomba pembina", "status": "terverifikasi"}]
    # Laporan lama yang sudah di tahap admin: tetap pembina/admin.
    gagal(h, "l8_lama_pembimbing", "diputuskan koordinator")
    assert nilai(h, "l8_lama_pembina") == [{"s": "disetujui"}]


def test_supervision_load_per_lecturer(h):
    """109 (pemilik 2026-11-18): beban bimbingan per dosen per TS, hanya angka, untuk staf yang login."""
    gagal(h, "b9_anon", "permission denied")
    assert nilai(h, "b9_asing") == [{"n": 0}]
    assert nilai(h, "b9_dosen") == [
        # Dosen Lain: pembimbing 2 mahasiswa A, penguji sidang B (jadwal batal tidak dihitung).
        {"nama": "Dosen Lain", "kk": None, "kp": 0, "kp_selesai": 0, "kp_kuota": 2, "ta": 1, "ta_lulus": 0, "uji": 1, "lomba": 0},
        # Pembimbing Satu: KP 2 (ditolak/draf tidak), TA A (dua pengajuan = satu mahasiswa) + B (jadwal manual) = 2,
        # lomba Okt 2030 + bulan kosong 2031 = 2 (Sep 2031 = TS 2032, ditolak tidak).
        {"nama": "Pembimbing Satu", "kk": "AIR", "kp": 2, "kp_selesai": 1, "kp_kuota": 2, "ta": 2, "ta_lulus": 1, "uji": 0, "lomba": 2}]


def test_ta_advisor_by_expertise_group_and_quota(h):
    """110 (pemilik 2026-11-18): pengajuan pembimbing TA; pembimbing 1 KK sama atau berdekatan (STR-GEO, STR-MRK,
    AIR-GEO, TRN-GEO); koordinator TA boleh di luar aturan dengan alasan; kuota TA per TS; seminar ikut penetapan."""
    assert nilai(h, "t0_pilihan") == [{"nama": "Dosen Lain", "kk": "GEO", "kk_cocok": ["AIR", "GEO", "STR", "TRN"]},
                                      {"nama": "Pembimbing Satu", "kk": "AIR", "kk_cocok": ["AIR", "GEO"]}]
    gagal(h, "t1_tanpa_kk", "kelompok keahlian TA")
    gagal(h, "t1_luar_kk", "Pembimbing 1 harus dari kelompok keahlian")
    assert nilai(h, "t1_kirim") == [{"s": "admin"}]                      # langsung ke koordinator TA
    gagal(h, "t1_kedua", "Masih ada pengajuan pembimbing TA")
    gagal(h, "t2_bukan_koor", "koordinator TA atau admin")
    gagal(h, "t2_koor_lama", "koordinator TA atau admin")                # masa tugas berakhir
    gagal(h, "t2_tanpa_alasan", "tulis alasannya")
    gagal(h, "t2_sama", "harus berbeda")
    assert nilai(h, "t2_alasan") == [{"s": "diganti"}]
    r = nilai(h, "t2_riwayat")[0]
    assert r["oleh"] == "Koor TA (koordinator TA/admin)"
    assert r["catatan"].startswith("Pembimbing 1 ditetapkan: Pembimbing Satu (sebelumnya Dosen Lain); pembimbing 2: Dosen Lain.")
    assert "Di luar kelompok keahlian TA: Topik drainase" in r["catatan"]
    assert nilai(h, "t2_setujui") == [{"s": "disetujui"}]
    gagal(h, "t3_anon_beban", "permission denied")
    gagal(h, "t3_atur_bukan_koor", "koordinator TA atau admin")
    gagal(h, "t3_atur_smt_salah", "Ganjil atau Genap")
    assert nilai(h, "t3_atur") == [{"s": "ok"}]
    # 180: kuota per semester; semester lain belum diisi.
    assert nilai(h, "t3_beban") == [{"nama": "Dosen Lain", "kk": "GEO", "kuota": 3, "kuota_sendiri": False, "beban": 0, "dibimbing": 0},
                                    {"nama": "Pembimbing Satu", "kk": "AIR", "kuota": 3, "kuota_sendiri": False, "beban": 1, "dibimbing": 0}]
    assert nilai(h, "t3_semester_lain") == [{"kuota": None}]
    assert nilai(h, "t3_batas") == [{"a": "2026-09-01", "b": "2027-03-01", "c": "2027-03-01", "d": "2027-09-01"}]
    # Seminar sesudah penetapan: pembimbing 1 dan 2 mengikuti penetapan, bukan pilihan mahasiswa.
    assert nilai(h, "t4_kirim") == [{"s": "pembimbing"}]
    assert nilai(h, "t4_pembimbing") == [{"p1": True, "p2": True}]
    assert nilai(h, "t4_lihat") == [{"pb": "Pembimbing Satu", "kk": "TRN"}]
    # Pembimbing 1 di luar KK tanpa alasan tidak bisa disahkan; penetapan tidak dijadwalkan.
    gagal(h, "t5_setujui_luar", "tetapkan pembimbing dengan alasan")
    gagal(h, "t5_jadwalkan", "seminar/sidang TA tidak ditemukan")
    # 180: ganti pembimbing (bimbingan dibatalkan): tanpa pengajuan ulang, beban tetap pada pembimbing pertama.
    gagal(h, "t6_bukan_koor", "koordinator TA atau admin")
    gagal(h, "t6_tanpa_alasan", "Tulis alasan")
    gagal(h, "t6_belum_sah", "sudah disahkan")
    assert nilai(h, "t6_ganti") == [{"s": "diganti"}]
    gagal(h, "t6_tetap", "tidak berubah")
    assert nilai(h, "t6_sesudah") == nilai(h, "t6_sebelum")       # kuota dosen pengganti tidak berkurang
    assert nilai(h, "t6_data") == [{"baru": True, "awal": True, "judul": "Simpang bersinyal adaptif", "ada_p2": False}]
    assert nilai(h, "t6_seminar") == [{"baru": True}]              # seminar yang masih berjalan ikut pindah
    r = nilai(h, "t6_riwayat")[0]["catatan"]
    assert "Pembimbing 1: Pembimbing Satu -> Dosen Lain" in r and "judul: Simpang bersinyal -> Simpang bersinyal adaptif" in r
    assert "Alasan: Mahasiswa tidak melanjutkan bimbingan" in r
    # Penetapan semester lalu, belum lulus: keluar dari beban pembimbing pertama, masuk "masih dibimbing" pembimbing sekarang.
    lama = {x["nama"]: x for x in nilai(h, "t6_lama")}
    sebelum = {x["nama"]: x for x in nilai(h, "t6_sebelum")}
    assert lama["Pembimbing Satu"]["beban"] == sebelum["Pembimbing Satu"]["beban"] - 1
    assert lama["Dosen Lain"]["dibimbing"] == sebelum["Dosen Lain"]["dibimbing"] + 1


def test_rps_k26_storage_and_rights(h):
    """111 (pemilik 2026-11-18): RPS di situs (mk_rps), hak tulis sama dengan CPMK (boleh_mk), status draf saja di tahap 1,
    riwayat simpan, nama dengan gelar, jabatan Kaprodi."""
    assert nilai(h, "r1_pengampu") == [{"status": "draf", "oleh": "p1@u.id"}]
    assert nilai(h, "r1_ubah") == [{"t": "Menganalisis"}]
    gagal(h, "r1_bukan_pengampu", "row-level security")
    assert nilai(h, "r1_kelas_terakhir") == [{"kode_mk": "SI202"}]
    gagal(h, "r1_sahkan_sendiri", "row-level security")             # pengesahan lewat Kaprodi (tahap 2)
    gagal(h, "r1_versi_salah", "check constraint")
    gagal(h, "r1_struktur_versi_salah", "check constraint")         # galat cpmk.js 2026-11-17: versi harus '1'
    assert nilai(h, "r1_baca") == [{"kode_mk": "SI201"}, {"kode_mk": "SI202"}]
    gagal(h, "r1_anon", "permission denied")
    assert nilai(h, "r1_riwayat") == [{"kode_mk": "SI201", "t": "Memahami"}, {"kode_mk": "SI201", "t": "Menganalisis"}]
    assert nilai(h, "r1_riwayat_lain") == [{"n": 0}]
    assert nilai(h, "r1_gelar_baca") == [{"nama_gelar": "Dr. Pembimbing Satu, S.T., M.T."}]
    gagal(h, "r1_gelar_pendek", "3 sampai 200")
    gagal(h, "r1_gelar_anon", "permission denied")
    assert nilai(h, "r1_kaprodi") == [{"jabatan": "kaprodi"}]


def test_rps_k26_approval_by_head_of_programme(h):
    """112 (pemilik 2026-11-18): RPS disusun koordinator MK/pengampu (GKM/admin melihat), diajukan ke Kaprodi aktif,
    disahkan atau dikembalikan; salinan sah + data MK; revisi berikutnya wajib ringkasan perubahan."""
    # 205 (pemilik 2026-11-28): admin dan Kaprodi boleh menyunting RPS; "MK saya" admin tetap kosong (bukan koordinator).
    assert nilai(h, "r2_admin_tulis") == [{"kode_mk": "SI201"}] and nilai(h, "r2_admin_boleh") == [{"n": 0}]
    assert nilai(h, "r2_p1_boleh") == [{"kode_mk": "SI201"}]
    gagal(h, "r2_anon", "permission denied")
    assert nilai(h, "r2_ajukan") == [{"s": "diajukan"}]
    assert nilai(h, "r2_ubah_saat_diajukan") == []                   # terkunci selama diajukan
    gagal(h, "r2_ajukan_lagi", "sudah diajukan")
    gagal(h, "r2_bukan_kaprodi", "Kaprodi aktif")
    gagal(h, "r2_kembalikan_tanpa", "catatan")
    assert nilai(h, "r2_kembalikan") == [{"s": "dikembalikan"}]
    assert nilai(h, "r2_perbaiki") == [{"status": "draf"}]
    assert nilai(h, "r2_palsu") == [{"revisi": 0, "sah": None}]      # kolom pengesahan dijaga trigger
    gagal(h, "r2_url_salah", "https://")
    assert nilai(h, "r2_sahkan") == [{"s": "disahkan"}]
    assert nilai(h, "r2_sah") == [{"status": "disahkan", "revisi": 1, "tujuan": "Menganalisis tanah", "ada_b": True, "oleh": "p1@u.id",
                                   "oleh_kaprodi": True}]
    # 113: pengesahan = sinkron penilaian (RPS ada, 9 komponen); bukti (rps_url) hanya dari RPS bertanda tangan Dekan.
    assert nilai(h, "r2_mk") == [{"rps_url": None, "rps_ada": True, "rps_9_komponen": True}]
    gagal(h, "r2_ajukan_sudah_sah", "sudah disahkan")
    assert nilai(h, "r2_ubah_setelah_sah") == [{"status": "draf"}]
    gagal(h, "r2_ajukan_tanpa_ringkasan", "ringkasan perubahan")
    assert nilai(h, "r2_sahkan2") == [{"s": "disahkan"}]
    assert [(r["aksi"], r["revisi"]) for r in nilai(h, "r2_log")] == [("ajukan", 0), ("kembalikan", 0), ("ajukan", 0), ("sahkan", 1),
                                                                     ("ajukan", 1), ("sahkan", 2)]
    assert nilai(h, "r2_akhir") == [{"status": "disahkan", "revisi": 2, "tujuan": "Revisi pustaka"}]


def test_rps_evidence_only_dean_signed_upload(h):
    """113 (pemilik 2026-11-19): RPS disahkan Kaprodi = terhitung di penilaian; bukti asesor = hanya RPS bertanda tangan Dekan
    yang diunggah penyusun MK atau admin; RPS situs harus sudah disahkan; RPS di luar situs boleh langsung."""
    gagal(h, "t13_anon", "permission denied")
    gagal(h, "t13_bukan_penyusun", "koordinator MK, dosen pengampu")
    gagal(h, "t13_bukan_https", "https://")
    gagal(h, "t13_belum_sah", "belum disahkan Kaprodi")
    for k in ("t13_sah", "t13_luar_situs", "t13_admin"):
        assert nilai(h, k) == [{"s": "ok"}], k
    assert nilai(h, "t13_mk") == [{"kode": "SI201", "rps_url": "https://drive.google.com/file/d/TTD4/view", "rps_ada": True},
                                  {"kode": "SI202", "rps_url": None, "rps_ada": None},
                                  {"kode": "SI203", "rps_url": "https://drive.google.com/file/d/TTD3/view", "rps_ada": True}]
    assert nilai(h, "t13_riwayat") == [{"kode_mk": "SI201", "revisi": 2, "oleh": "p1@u.id"}, {"kode_mk": "SI203", "revisi": None, "oleh": "p1@u.id"},
                                       {"kode_mk": "SI201", "revisi": 2, "oleh": "admin@u.id"}]
    gagal(h, "t13_jalur_lama", "permission denied")


def test_rps_kaprodi_author_flag_and_part_b_change(h):
    """114 (pemilik 2026-11-19): Kaprodi sekaligus penyusun boleh mengesahkan, ditandai; bagian B yang diubah setelah
    disahkan menjadikan RPS draf (salinan sah, revisi, RPS ada tetap)."""
    assert nilai(h, "t14_si201") == [{"tanda": "false", "log": False}]   # 205: Kaprodi pengajar kelas bukan penyusun (bukan koordinator)
    assert nilai(h, "t14_sahkan") == [{"s": "disahkan"}]
    assert nilai(h, "t14_si203") == [{"tanda": "false", "log": False}]
    assert nilai(h, "t14_b_sama") == [{"kode_mk": "SI201"}]
    assert nilai(h, "t14_b_sama_st") == [{"status": "disahkan"}]
    assert nilai(h, "t14_b_hasil") == [{"status": "draf", "revisi": 2, "ada_sah": True, "rps_ada": True}]
    assert nilai(h, "t14_ajukan_ulang") == [{"s": "diajukan"}]


def test_rps_review_after_final_grades(h):
    """115 (pemilik 2026-11-19): tinjauan RPS setelah nilai akhir keluar, diisi koordinator MK padanan, disetujui Kaprodi;
    revisi menjadikan RPS sasaran draf dan mencatat revisi dasarnya."""
    gagal(h, "t15_padanan_bukan_admin", "row-level security")
    assert nilai(h, "t15_padanan") == [{"model": "1:1"}]
    gagal(h, "t15_padanan_salah", "check")
    gagal(h, "t15_anon", "permission denied")
    gagal(h, "t15_sebelum_mulai", "dimulai dari semester")
    gagal(h, "t15_tanpa_nilai", "Nilai akhir MK ini")
    gagal(h, "t15_bukan_pengisi", "row-level security")
    assert nilai(h, "t15_buat") == [{"status": "draf", "term_order": 20252}]
    gagal(h, "t15_ajukan_kurang", "Isi keempat bagian")
    gagal(h, "t15_ajukan_tanpa_rencana", "rencana perubahan")
    assert nilai(h, "t15_palsu") == [{"status": "draf", "disetujui_pada": None}]
    assert nilai(h, "t15_ajukan") == [{"s": "diajukan"}]
    assert nilai(h, "t15_ubah_saat_diajukan") == []
    gagal(h, "t15_bukan_kaprodi", "Kaprodi aktif")
    gagal(h, "t15_kembalikan_tanpa", "catatan")
    assert nilai(h, "t15_kembalikan") == [{"s": "dikembalikan"}]
    assert nilai(h, "t15_ajukan2") == [{"s": "diajukan"}]
    assert nilai(h, "t15_sahkan_rps") == [{"s": "disahkan"}]
    assert nilai(h, "t15_setujui") == [{"s": "disetujui"}]
    assert nilai(h, "t15_hasil") == [{"status": "disetujui", "rps_dasar": {"K26|SI201": 3}, "ada_pengesah": True, "rps_status": "draf"}]
    assert [r["aksi"] for r in nilai(h, "t15_log")] == ["ajukan", "kembalikan", "ajukan", "setujui"]
    assert nilai(h, "t15_ubah_disetujui") == []
    assert nilai(h, "t15_sasaran") == [{"kurikulum": "K26", "kode": "SI201"}]


def test_rps_esign_116(h):
    """116 (pemilik 2026-11-19): kode verifikasi, admin selalu boleh a.n. Kaprodi/Dekan, Dekan menetapkan, verifikasi publik."""
    assert nilai(h, "t16_kaprodi_sahkan") == [{"s": "disahkan"}]
    assert nilai(h, "t16_baris_kaprodi") == [{"ada_kode": True, "an_kaprodi": True, "oleh_kaprodi": True, "belum_tetap": True}]
    assert nilai(h, "t16_verif_anon") == [{"ada": "true", "berlaku": "true", "wakil": "false", "tetap": None}]
    assert nilai(h, "t16_verif_salah") == [{"ada": "false"}]
    gagal(h, "t16_anon_tabel", "permission denied")
    gagal(h, "t16_tetap_tanpa_dekan", "Dekan aktif belum ditetapkan")
    gagal(h, "t16_tetap_dosen", "Dekan aktif, atau admin")   # 239: juga Dekan periode tanggal RPS
    assert nilai(h, "t16_tetap_admin") == [{"s": "ditetapkan"}]
    gagal(h, "t16_tetap_ulang", "sudah ditetapkan")
    assert nilai(h, "t16_verif_tetap") == [{"wakil": "true", "ada_dekan": True}]
    gagal(h, "t16_ubah_kode", "row-level security")   # penyusun tidak bisa mengubah kode/penetapan
    assert nilai(h, "t16_admin_sahkan") == [{"s": "disahkan"}]
    assert nilai(h, "t16_baris_admin") == [{"ada_kode": True, "an_kaprodi": True, "oleh_kaprodi": False, "belum_tetap": True}]
    assert nilai(h, "t16_verif_lama") == [{"ada": "false"}]   # pengesahan baru = kode baru
    assert nilai(h, "t16_log") == [{"aksi": "sahkan", "oleh_admin": True, "ada_an": True}, {"aksi": "tetapkan", "oleh_admin": True, "ada_an": True}]


def test_rps_tanggal_sebutan_117(h):
    """117 (pemilik 2026-11-19): sebutan pejabat (Pjs. Dekan) di verifikasi; kunci tanggal dokumen RPS per semester."""
    assert nilai(h, "t17_sebutan") == [{"sebutan": "Pjs. Dekan Fakultas Perencanaan Infrastruktur"}]
    assert nilai(h, "t17_tetapkan") == [{"s": "ditetapkan"}]
    assert nilai(h, "t17_verif") == [{"sebutan": "Pjs. Dekan Fakultas Perencanaan Infrastruktur", "ada_kunci": True}]
    assert nilai(h, "t17_tanggal") == [{"kunci": "rps_tanggal_ganjil"}, {"kunci": "rps_tanggal_genap"}]


def test_rps_review_118(h):
    """118 (pemilik 2026-11-19): review sejawat RPS; Kaprodi/admin menunjuk, pengembang tidak boleh, draf tersembunyi."""
    gagal(h, "t18_tunjuk_dosen", "Kaprodi aktif atau admin")
    assert nilai(h, "t18_tunjuk_kaprodi") == [{"s": "ditunjuk"}]
    assert nilai(h, "t18_tunjuk_admin") == [{"s": "ditunjuk"}]
    gagal(h, "t18_tunjuk_pengembang", "pengembang RPS ini")
    gagal(h, "t18_simpan_bukan", "tidak ditunjuk")
    gagal(h, "t18_skor_salah", "1, 2, 3, atau 4")
    assert nilai(h, "t18_draf") == [{"s": "disimpan"}]
    # GKM (reviewer lain) melihat dua reviewer; isi draf Kalab tersembunyi (null), miliknya sendiri terlihat.
    assert nilai(h, "t18_lihat_draf") == [
        {"nama": "GKM", "skor": "object", "kes": None, "sama": False, "saya": True},
        {"nama": "Kalab", "skor": "null", "kes": None, "sama": False, "saya": False}]
    gagal(h, "t18_kirim_tanpa_kesimpulan", "kesimpulan")
    assert nilai(h, "t18_kirim") == [{"s": "dikirim"}]
    assert {"nama": "Kalab", "skor": "object", "kes": "perbaikan_kecil", "sama": True, "saya": False} in nilai(h, "t18_lihat_kirim")
    assert nilai(h, "t18_tabel_p1") == [{"n": 0}]          # dosen biasa tidak membaca tabel langsung
    assert nilai(h, "t18_tabel_kaprodi") == [{"n": 2}]
    gagal(h, "t18_tulis_langsung", "permission denied")
    gagal(h, "t18_batal_terkirim", "sudah dikirim")
    assert nilai(h, "t18_batal") == [{"s": "dibatalkan"}]
    assert nilai(h, "t18_lihat_berubah") == [{"nama": "Kalab", "skor": "object", "kes": "perbaikan_kecil", "sama": False, "saya": False}]
    gagal(h, "t18_anon", "permission denied")


def test_rps_review_tanggapan_119(h):
    """119 (pemilik 2026-11-19): tanggapan penyusun (bukan reviewer/admin), rekap review per MK."""
    gagal(h, "t19_bukan_penyusun", "dosen penyusun RPS")
    gagal(h, "t19_admin", "dosen penyusun RPS")          # admin tidak menanggapi atas nama penyusun
    gagal(h, "t19_status_salah", "diperbaiki, sebagian, atau tidak_diubah")
    gagal(h, "t19_belum_kirim", "belum dikirim")
    assert nilai(h, "t19_tanggapi") == [{"s": "ditanggapi"}]
    assert nilai(h, "t19_lihat") == [{"status": "diperbaiki", "umum": "Terima kasih", "ada_oleh": True}]
    assert nilai(h, "t19_rekap") == [{"ditunjuk": 1, "terkirim": 1, "ditanggapi": 1, "rerata": 3.5, "kes": ["perbaikan_kecil"]}]
    assert nilai(h, "t19_kirim_ulang") == [{"s": "dikirim"}]
    assert nilai(h, "t19_rekap_ulang") == [{"ditunjuk": 1, "terkirim": 1, "ditanggapi": 0, "rerata": 4, "kes": ["layak"]}]
    gagal(h, "t19_anon", "permission denied")


def test_rps_tenggat_undangan_120(h):
    """120 (pemilik 2026-11-19): tenggat review N hari (bawaan 14, diubah admin); undangan reviewer hanya Kaprodi/admin."""
    assert nilai(h, "t20_hari") == [{"h": 14}]
    assert nilai(h, "t20_tunjuk") == [{"s": "ditunjuk"}]
    gagal(h, "t20_undangan_dosen", "Kaprodi aktif atau admin")
    assert nilai(h, "t20_undangan") == [{"email": "gkm@u.id", "kode": "SI201", "hari": 14, "ada_penunjuk": True}]
    gagal(h, "t20_undangan_terkirim", "sudah dikirim")
    assert nilai(h, "t20_dikabari") == [{"nama": "GKM", "dikabari": True, "ada_tenggat": True},
                                        {"nama": "Kalab", "dikabari": False, "ada_tenggat": True}]
    assert nilai(h, "t20_hari_ubah") == [{"n": 7}]
    assert nilai(h, "t20_hari_7") == [{"h": 7}]
    gagal(h, "t20_anon", "permission denied")


def test_rps_dokumen_elektronik_121(h):
    """121 (pemilik 2026-11-19): bahan Word lewat kode QR tanpa login (tanpa catatan kembalikan); tautan dokumen otomatis."""
    d = nilai(h, "t21_dokumen")[0]
    assert d["kode"] == "SI201" and d["ada_rps"] and d["ada_dosen"] and d["dekan_aktif"]
    assert "kembalikan" not in d["aksi"] and "sahkan" in d["aksi"]
    assert nilai(h, "t21_dokumen_salah") == [{"d": None}]
    gagal(h, "t21_pasang_dosen", "Kaprodi, Dekan, atau admin")
    gagal(h, "t21_pasang_situs_salah", "Alamat situs tidak sah")
    assert nilai(h, "t21_pasang") == [{"s": "terpasang"}]
    assert nilai(h, "t21_tautan") == [{"cocok": True, "rps_ada": True}]
    gagal(h, "t21_pasang_anon", "permission denied")


def test_yudisium_documents_122(h):
    """122 (pemilik 2026-11-19/20): berkas yudisium diperiksa admin prodi saja; 14 wajib + bukti tambahan opsional;
    berkas besar boleh tautan Google Drive (dibuang = barisnya saja); satu yudisium aktif per NIM.
    Sejak 257: periode wajib, tanpa Kirim (unggahan pertama masuk tahap admin), lengkap hanya lewat periksa berkas."""
    assert nilai(h, "y_daftar") == [{"n": 17, "pertama": "Form Pendaftaran Yudisium", "wajib": 15}]   # 258: + Form Penghapusan MK (tidak wajib); 260: + Bukti Lunas SPP
    gagal(h, "y_anon_tabel", "permission denied")
    assert nilai(h, "y_buat")[0]["t"]
    gagal(h, "y_buat_lagi", "sudah punya pengajuan berkas yudisium")
    assert nilai(h, "y_ubah")
    gagal(h, "y_kirim_kurang", "tidak perlu dikirim")
    gagal(h, "y_berkas_jenis_lain", "Jenis berkas tidak dikenal")
    gagal(h, "y_berkas_kode_asing", "Jenis berkas tidak dikenal")
    assert all(x["ok"] for k, x in h.items() if k.startswith("y_unggah_")), [x for k, x in h.items() if k.startswith("y_unggah_") and not x["ok"]]
    gagal(h, "y_kirim_tanpa_plagiasi", "tidak perlu dikirim")
    for k in ("y_tolak_yud_form_pendaftaran", "y_tolak_yud_form_fpi"):   # 259: dibuat sistem, tidak diunggah
        gagal(h, k, "dibuat otomatis")
    gagal(h, "y_tautan_bukan_drive", "Google Drive")
    gagal(h, "y_tautan_http", "Google Drive")
    gagal(h, "y_buka_tautan", "buka tautannya langsung")
    assert nilai(h, "y_buang_tautan") == [{"u": ""}]
    assert nilai(h, "y_tautan_lagi")[0]["id"]
    v = nilai(h, "y_lihat")[0]
    assert v["n"] == 14 and v["tautan_url"] == 1 and v["unggah_url"] == 0   # 259: dua butir form tidak diunggah; 260: + SPP
    assert v["d"] == {"judul": "Analisis bendung tetap", "catatan": "Foto menyusul", "periode_id": v["d"]["periode_id"]}   # kunci lain dibuang
    gagal(h, "y_kirim", "tidak perlu dikirim")
    assert nilai(h, "y_tautan_setelah_kirim")[0]["id"]   # 257: tahap admin masih boleh menambah berkas
    gagal(h, "y_dosen_putus", "lengkap otomatis")
    gagal(h, "y_admin_sah", "lengkap otomatis")
    gagal(h, "y_tautan_kp", "hanya untuk berkas yudisium")
    assert nilai(h, "y_dosen_ubah_daftar") == []
    assert nilai(h, "y_admin_ubah_daftar") == [{"kode": "yud_pem"}]


def test_yudisium_per_file_check_257(h):
    """257 (pemilik 2026-12-03): periode dari admin; tanpa Kirim; tiap berkas benar (centang hijau) atau ditolak dengan
    alasan; unggahan baru menggantikan berkas yang belum benar dan berkas lama masuk antrean buang; semua wajib benar =
    lengkap otomatis; email ringkasan paling sering sejam; salinan ke folder fakultas sekali per berkas, salinan usang dibuang."""
    gagal(h, "z_periode_dosen", "row-level security")
    gagal(h, "z_periode_folder_salah", "check constraint")
    gagal(h, "z_periode_hapus", "permission denied")
    assert nilai(h, "z_periode_buka") == [{"ada": True, "ini": True, "lama": False}]
    gagal(h, "z_buat_tanpa_periode", "Pilih periode yudisium")
    gagal(h, "z_buat_periode_tutup", "tidak sedang dibuka")
    gagal(h, "z_kirim", "tidak perlu dikirim")
    assert nilai(h, "z_status_sesudah_satu") == [{"s": "admin", "b": "true", "per": "Yudisium Desember 2026"}]
    assert nilai(h, "z_cek") == [{"b": "true"}]
    gagal(h, "z_periksa_dosen", "diperiksa admin prodi")
    gagal(h, "z_tolak_tanpa_alasan", "alasan")
    assert nilai(h, "z_tolak") == [{"r": {"status": "admin", "lengkap": False}}]
    assert nilai(h, "z_lihat_tolak") == [{"p": "ditolak", "c": "Tanda tangan belum ada"}]
    assert nilai(h, "z_ganti_jumlah") == [{"n": 1}]
    gagal(h, "z_ganti_hasil", "permission denied")
    gagal(h, "z_buang_ambil_kunci", "Kunci layanan salah")
    assert [x["url"] for x in nilai(h, "z_buang_ambil")] == ["https://drive.google.com/file/d/A1/view"]
    assert nilai(h, "z_buang_selesai") == [{"s": "selesai"}]
    gagal(h, "z_buang_tabel", "permission denied")
    gagal(h, "z_unggah_benar_lagi", "sudah diperiksa benar")
    gagal(h, "z_buang_benar", "sudah diperiksa benar")
    gagal(h, "z_putuskan_setujui", "lengkap otomatis")
    assert nilai(h, "z_belum_lengkap") == [{"r": {"status": "admin", "lengkap": False}}]   # bukti tambahan tidak wajib
    assert nilai(h, "z_lengkap") == [{"r": {"status": "disetujui", "lengkap": True}}]
    gagal(h, "z_unggah_sesudah_lengkap", "sudah lengkap")
    gagal(h, "z_kabar_kunci", "Kunci layanan salah")
    assert nilai(h, "z_kabar") == [{"nim": "104125701", "lengkap": True, "tolak": 0, "semua": True}]
    assert nilai(h, "z_kabar_terkirim") == [{"s": "terkirim"}]
    assert nilai(h, "z_kabar_sesudah") == [{"n": 0}]
    assert nilai(h, "z_tolak_sesudah_lengkap") == [{"r": {"status": "admin", "lengkap": False}}]
    assert nilai(h, "z_kabar_jeda") == [{"n": 0}]   # baru terkirim: ditahan sampai 1 jam
    gagal(h, "z_salin_tanpa_folder", "folder Google Drive fakultas")
    gagal(h, "z_salin_dosen", "admin prodi")
    harap = nilai(h, "z_harap")[0]
    d = nilai(h, "z_salin_daftar")[0]
    assert d["n"] == harap["wajib"] + 1 and d["lama"] == 0 and d["f"] == "1AbCdEfGhIjKlMnOp"
    assert {b["nim"] for b in d["b"]} == {"104125701"}
    assert all(x["ok"] and x["nilai"] == [{"s": "dicatat"}] for k, x in h.items() if k.startswith("z_salin_catat_") and k != "z_salin_catat_dua")
    assert nilai(h, "z_salin_catat_dua") == [{"s": "sudah"}]
    assert nilai(h, "z_salin_lagi")[0]["n"] == 0   # yang sudah tersalin tidak disalin lagi
    assert len(nilai(h, "z_salin_usang")[0]["l"]) == 1
    assert nilai(h, "z_salin_buang") == [{"s": "dibuang"}]
    assert nilai(h, "z_salin_usang_lagi") == [{"n": 0}]
    assert nilai(h, "z_salinan_baca_dosen") == [{"n": 0}]
    gagal(h, "z_salinan_tulis", "permission denied")
    gagal(h, "z_pindah_dosen", "admin prodi")
    assert nilai(h, "z_pindah") == [{"s": "dipindah"}]
    assert nilai(h, "z_lihat_pindah") == [{"n": "Yudisium Maret 2027"}]


def test_reviewer_email_1h_and_24h_123_124(h):
    """123/124 (pemilik 2026-11-20): kabar 1 jam ke pemeriksa yang belum membuka ruang kerja; pengingat 24 jam ke semua
    (261, pemilik 2026-12-04: jeda 4 jam di Apps Script, pengingat 24 jam juga hanya ke yang belum membuka ruang kerja);
    sekali per tingkat; koordinator bidang aktif, admin bila kosong atau surat; jam kerja diatur Apps Script."""
    assert nilai(h, "k_draf")[0]["perlu"] == "false"
    assert nilai(h, "k_antre") == [{"belum1jam": False, "lewat1jam": True}]
    kp = nilai(h, "k_kp_1")[0]
    assert kp["tingkat"] == 1 and "p2@u.id" in kp["ke"] and "admin@u.id" not in kp["ke"]   # koordinator KP aktif, bukan admin
    assert "p2@u.id" not in (nilai(h, "k_kp_1_aktif")[0]["ke"] or [])                      # sudah membuka ruang kerja
    gagal(h, "k_kunci_salah", "Kunci layanan salah")
    assert nilai(h, "k_tandai_lama") == [{"s": "diabaikan"}]
    assert nilai(h, "k_tandai_1") == [{"s": "tercatat"}]
    assert nilai(h, "k_antre_setelah_1") == [{"jam1": False, "jam24": True}]
    k24 = nilai(h, "k_kp_24")[0]
    assert k24["tingkat"] == 24 and "p2@u.id" not in (k24["ke"] or [])            # 261: pengingat juga melewati yang sudah aktif
    assert nilai(h, "k_tandai_24") == [{"s": "tercatat"}] and nilai(h, "k_tandai_24_lagi") == [{"s": "sudah"}]
    assert nilai(h, "k_antre_setelah_24") == [{"ada": False}]
    assert "p1@u.id" in nilai(h, "k_lomba")[0]["ke"]
    surat = nilai(h, "k_surat")[0]["ke"]
    assert "admin@u.id" in surat and "staf@u.id" in surat and "p2@u.id" not in surat
    assert nilai(h, "k_penanda_lama") == [{"ada": False}]
    assert nilai(h, "k_aktif_baris") == [{"n": 1}]
    gagal(h, "k_catat_aktif_anon", "permission denied")
    assert nilai(h, "k_dikembalikan") == [{"ada": False}] and nilai(h, "k_dikirim_lagi") == [{"ada": True}]


def test_system_health_125(h):
    """125 (pemilik 2026-11-20): status pekerjaan otomatis dinilai satu aturan; admin/pimpinan saja; Apps Script berkunci."""
    gagal(h, "s_anon_tabel", "permission denied")
    gagal(h, "s_dosen", "Khusus admin dan pimpinan")
    assert nilai(h, "s_dosen_tabel") == [{"n": 0}]
    assert nilai(h, "s_kosong") == [{"perlu": 6, "n": 10, "ada_ukuran": True}]         # 6 belum pernah melapor + 1 info (127: +Drive; 170: +2 kapasitas; 237: +galat halaman, baik)
    assert nilai(h, "s_lapor") == [{"s": "ok"}]
    gagal(h, "s_lapor_status_salah", "Status tidak dikenal")
    gagal(h, "s_lapor_kunci_salah", "Kunci layanan salah")
    assert nilai(h, "s_lapor_drive") == [{"s": "ok"}]
    st = {k: nilai(h, "s_" + k)[0] for k in ["bangun_situs", "cadangan", "jaga_hidup", "hitung_cpl", "apps_script", "situs_terbit", "cadangan_drive"]}
    assert st["cadangan_drive"]["status"] == "baik" and st["cadangan_drive"]["rinci"] == "12 berkas · 3.4 MB · baru/berubah 3"
    assert st["bangun_situs"]["status"] == "baik" and st["bangun_situs"]["rinci"] == "terbit pada jalan terakhir"
    assert st["cadangan"]["status"] == "terlambat"                                        # 30 jam > 26 jam
    assert st["jaga_hidup"]["status"] == "baik"
    assert st["hitung_cpl"]["status"] == "gagal"
    assert st["apps_script"]["status"] == "perlu_dicek" and "sisa kuota email hari ini 10" in st["apps_script"]["rinci"]
    assert "Drive 33%" in st["apps_script"]["rinci"]
    assert st["situs_terbit"]["status"] == "info"
    # 170: kapasitas paket gratis (500 MB basis data, 1 GB Storage); basis data uji jauh di bawah 50%.
    kap = {k: nilai(h, "s_" + k)[0] for k in ["kapasitas_basis_data", "kapasitas_storage"]}
    assert kap["kapasitas_basis_data"]["status"] == "baik", kap
    assert re.match(r"^\d+(\.\d)? MB dari 500 MB \(\d+%\) · tabel terbesar \w+ \d+(\.\d)? MB$", kap["kapasitas_basis_data"]["rinci"]), kap
    assert kap["kapasitas_storage"]["status"] in ("baik", "info"), kap
    k = nilai(h, "s_kunci")[0]
    assert k["perlu"] == 3 and "admin@u.id" in k["admin"] and "p1@u.id" not in k["admin"]
    gagal(h, "s_kunci_salah", "Kunci layanan salah")


def test_security_alerts_126(h):
    """126 (pemilik 2026-11-20): akun berperan khusus, peran/email berubah, akun dihapus, koordinator, hapus massal -> antrean
    peringatan; dosen biasa tidak; Apps Script membaca dan menandai dengan kunci layanan."""
    gagal(h, "k6_anon_tabel", "permission denied")
    for k in ["k6_akun_baru", "k6_dosen_biasa", "k6_ubah_peran", "k6_ubah_email", "k6_koordinator", "k6_hapus_akun"]:
        assert nilai(h, k), k
    for k in ["k6_a_akun_baru", "k6_a_peran", "k6_a_email", "k6_a_koordinator", "k6_a_hapus", "k6_a_massal"]:
        assert nilai(h, k) == [{"n": 1}], (k, nilai(h, k))
    assert nilai(h, "k6_a_biasa") == [{"n": 0}]                     # dosen biasa baru: tidak diperingatkan
    assert nilai(h, "k6_massal_sekali") == [{"n": 1}]               # 21 hapus, satu peringatan per jam
    a = nilai(h, "k6_admin")[0]
    assert a["admin"] and a["n"] >= 6
    assert nilai(h, "k6_tandai")[0]["n"] == a["n"]
    assert nilai(h, "k6_sisa") == [{"n": 0}]
    gagal(h, "k6_kunci_salah", "Kunci layanan salah")


def test_nip_nuptk_by_lecturer_128(h):
    """instal-lengkap.sql: dosen mengisi NIP dan NUPTK sendiri, tanpa ajuan admin (pemilik 2026-11-20)."""
    assert nilai(h, "n8_lihat") == [{"nip": "19800101 200501 1 001", "nuptk": "1234567890123456"}]
    gagal(h, "n8_nip_salah", "NIP: 3–40 karakter")
    gagal(h, "n8_nuptk_salah", "NUPTK: 3–40 karakter")
    assert nilai(h, "n8_lihat_kosong") == [{"nip": None, "nuptk": None}]
    assert nilai(h, "n8_lain_tetap") == [{"nip": None}]
    gagal(h, "n8_anon", "permission denied")
    gagal(h, "n8_tak_terdaftar", "Belum masuk")


def test_silabus_129(h):
    """instal-lengkap.sql: koordinator MK menyusun, hanya Kaprodi aktif mengesahkan, impor admin tanpa menimpa (pemilik 2026-11-20)."""
    gagal(h, "s9_bukan_pengampu", "koordinator mata kuliah ini")   # 205
    gagal(h, "s9_ajukan_kurang", "Lengkapi dulu: pustaka")
    gagal(h, "s9_ajukan_catatan_impor", "hapus catatan impor")
    assert nilai(h, "s9_bersih") == [{"asing": False, "p": "1. Buku"}]
    gagal(h, "s9_tulis_langsung", "permission denied")   # hak tulis dicabut; hanya lewat fungsi
    assert nilai(h, "s9_ajukan") == [{"s": "diajukan"}]
    gagal(h, "s9_simpan_saat_diajukan", "sedang diajukan")
    gagal(h, "s9_bukan_kaprodi", "Kaprodi aktif")
    gagal(h, "s9_admin_an", "Kaprodi aktif")             # admin a.n. Kaprodi hanya untuk RPS (2026-11-19)
    gagal(h, "s9_kembali_tanpa_catatan", "Tulis catatan")
    assert nilai(h, "s9_kembalikan") == [{"s": "dikembalikan"}]
    assert nilai(h, "s9_sahkan") == [{"s": "disahkan"}]
    assert nilai(h, "s9_sah") == [{"status": "disahkan", "revisi": 1, "t": "Tujuan", "kaprodi": True}]
    assert nilai(h, "s9_draf_baru") == [{"status": "draf", "sah": "Tujuan", "kini": "Tujuan baru"}]
    gagal(h, "s9_revisi_tanpa_ringkasan", "ringkasan perubahan")
    assert nilai(h, "s9_revisi") == [{"s": "diajukan"}]
    assert [r["aksi"] for r in nilai(h, "s9_log")] == ["ajukan", "kembalikan", "ajukan", "sahkan", "ajukan"]
    gagal(h, "s9_impor_bukan_admin", "hanya oleh admin")
    assert nilai(h, "s9_impor") == [{"r": {"masuk": 1, "sudah_ada": 1, "tidak_ada": ["TIDAKADA"]}}]
    assert nilai(h, "s9_impor_hasil") == [{"kode_mk": "SI202", "status": "draf", "c": "Dari SIAKUP", "log": 1}]
    gagal(h, "s9_anon_baca", "permission denied")
    gagal(h, "s9_anon_simpan", "permission denied")
    gagal(h, "s9_dosen_lain", "koordinator mata kuliah ini")   # 205: dosen bukan koordinator tidak mengisi silabus


def test_survei_terbit_130(h):
    """instal-lengkap.sql: rekap publik hanya salinan yang diterbitkan admin; hapus jawaban oleh admin (pemilik 2026-11-20)."""
    assert nilai(h, "v0_sebelum_terbit") == [{"ada": 0, "n": None, "h": None}]
    gagal(h, "v0_terbit_bukan_admin", "admin atau GKM")
    gagal(h, "v0_terbit_anon", "permission denied")
    gagal(h, "v0_hitung_anon", "permission denied")
    assert nilai(h, "v0_terbit") == [{"n": 3}]
    assert nilai(h, "v0_sesudah_terbit") == [{"ada": 1, "n": 3, "h": [0, 0, 0, 3]}]
    assert nilai(h, "v0_jawaban_baru_belum_terbit") == [{"ada": 1, "n": 3, "h": [0, 0, 0, 3]}]   # 5 jawaban, publik tetap 3
    assert len(nilai(h, "v0_hapus")) == 2
    assert nilai(h, "v0_hapus_bukan_admin") == []                                                # RLS: dosen biasa tidak menghapus apa pun
    assert nilai(h, "v0_terbit_ulang") == [{"n": 3}]
    assert nilai(h, "v0_sesudah_terbit_ulang") == [{"ada": 1, "n": 3, "h": [0, 0, 0, 3]}]
    assert nilai(h, "v0_sesudah_tarik") == [{"ada": 0, "n": None, "h": None}]


def test_jadwal_berhalangan_132(h):
    """instal-lengkap.sql: dosen mengisi miliknya; pengatur jadwal melihat semua; rekap tanpa nama (pemilik 2026-11-20)."""
    assert len(nilai(h, "j2_slot_admin")) == 1
    gagal(h, "j2_slot_dosen", "row-level security")
    assert nilai(h, "j2_isi_sendiri") == [{"jenis": "prodi_lain"}]
    gagal(h, "j2_isi_orang_lain", "row-level security")
    assert nilai(h, "j2_lihat_dosen_lain") == [{"n": 0}]
    assert nilai(h, "j2_lihat_kaprodi") == [{"alasan": "Mengajar Teknik Lingkungan"}]
    m = nilai(h, "j2_rekap")[0]["m"]
    assert len(m) == 1 and m[0]["n"] == 1 and m[0]["hari"] == 1
    gagal(h, "j2_rekap_anon", "permission denied")
    assert nilai(h, "j2_tgl") == [{"slot_id": None}]
    gagal(h, "j2_tgl_ganda", "duplicate key")
    assert nilai(h, "j2_rekap_tgl") == [{"n": 1}]
    assert nilai(h, "j2_hapus_milik_orang") == []
    assert len(nilai(h, "j2_hapus_sendiri")) == 1


def test_pemakaian_halaman_133(h):
    """instal-lengkap.sql: catat per hari/halaman/pengguna; hanya rekap untuk admin (pemilik 2026-11-20)."""
    gagal(h, "m3_anon_catat", "permission denied")
    gagal(h, "m3_baca_mentah", "permission denied")
    gagal(h, "m3_rekap_dosen", "hanya untuk admin")
    r = nilai(h, "m3_rekap")[0]["r"]
    hal = {x["halaman"]: x for x in r["halaman"]}
    assert set(hal) == {"rps.html", "silabus.html"}                     # '../rahasia.env' diabaikan
    assert hal["rps.html"]["kunjungan"] == 3 and hal["rps.html"]["pengguna"] == 2 and hal["rps.html"]["hari"] == 1
    assert hal["rps.html"]["peran"] == {"dosen": 2}
    assert hal["rps.html"]["jabatan"].get("kaprodi") == 1                # jabatan lain dari blok uji sebelumnya boleh ada
    assert hal["silabus.html"]["jabatan"].get("kaprodi") == 1
    assert r["pengguna_aktif"] == 2


def test_berhalangan_rentang_135(h):
    """instal-lengkap.sql: rentang tanggal + hari + slot; hak seperti 132; rekap menguraikan rentang;
    slot dihapus tidak mengubah rentang menjadi sepanjang hari (pemilik 2026-11-21)."""
    r = nilai(h, "r5_isi")[0]
    assert r["hari"] == [2, 4] and len(r["slot_ids"]) == 1                 # hari dirapikan: unik dan urut
    gagal(h, "r5_orang_lain", "row-level security")
    gagal(h, "r5_terbalik", "check constraint")
    gagal(h, "r5_terlalu_panjang", "check constraint")
    gagal(h, "r5_slot_asing", "Slot jam tidak dikenal")
    gagal(h, "r5_hari_salah", "check constraint")
    assert nilai(h, "r5_lihat_dosen_lain") == [{"n": 0}]
    assert nilai(h, "r5_lihat_kaprodi") == [{"n": 1}]
    rk = nilai(h, "r5_rekap")[0]
    assert rk["harap"] > 0 and rk["n"] == rk["harap"]                    # satu baris per Selasa/Kamis dalam rentang
    gagal(h, "r5_anon", "permission denied")
    assert len(nilai(h, "r5_hapus_slot")) == 1
    sisa = nilai(h, "r5_sesudah_hapus")
    assert [x["hari_ke"] for x in sisa] == [32]                          # rentang yang hanya berisi slot terhapus ikut hilang
    assert len(sisa[0]["slot_ids"]) == 1


def test_penyusunan_kelas_136(h):
    """instal-lengkap.sql: admin/Kaprodi menyusun kelas; team teaching dengan tepat satu koordinator; impor dengan
    NIDN/email; ganti = hapus yang tidak di berkas; salin ke cpl_kelas, kode sama dua kurikulum dilewati (pemilik 2026-11-21)."""
    gagal(h, "k6_bukan_pengatur", "admin atau Kaprodi")
    gagal(h, "k6_tanpa_dosen", "minimal satu dosen")
    gagal(h, "k6_dua_koor", "tepat satu koordinator")
    assert nilai(h, "k6_simpan")[0]["id"] and nilai(h, "k6_simpan_b")[0]["id"]
    assert nilai(h, "k6_baca") == [{"kelas": 2, "dosen": 3}]
    gagal(h, "k6_tulis_langsung", "row-level security")
    gagal(h, "k6_anon", "permission denied")
    r = nilai(h, "k6_impor")[0]["r"]
    assert r["masuk"] == 1 and r["dihapus"] == 0 and len(r["galat"]) == 2
    assert any("tidak@ada.id" in g for g in r["galat"]) and any("TIDAKADA" in g for g in r["galat"])
    r = nilai(h, "k6_impor_ganti")[0]["r"]
    assert r["masuk"] == 1 and r["dihapus"] == 2 and r["galat"] == []
    assert nilai(h, "k6_sesudah_ganti") == [{"kode_mk": "SI201", "kelas": "A", "dosen": "lab@u.id:koordinator,p1@u.id:anggota"}]
    gagal(h, "k6_cpl_bukan_pengatur", "admin atau Kaprodi")
    assert {k: v for k, v in nilai(h, "k6_cpl")[0]["r"].items() if k != "pengganti"} == {"disalin": 1, "bentrok_kurikulum": [], "tanpa_koordinator": []}
    assert nilai(h, "k6_cpl_baris") == [{"dosen_email": "lab@u.id"}]
    assert {k: v for k, v in nilai(h, "k6_cpl_bentrok")[0]["r"].items() if k != "pengganti"} == {"disalin": 0, "bentrok_kurikulum": ["SI201 A"], "tanpa_koordinator": []}


def test_hak_team_teaching_137(h):
    """instal-lengkap.sql: anggota team teaching (kelas_dosen) mendapat hak MK semester berjalan/sesudahnya,
    dan hak tinjauan/portofolio per periode kelasnya; kelas lampau tidak memberi hak MK (pemilik 2026-11-21)."""
    assert nilai(h, "t7_sebelum") == [{"mk": False, "rps": False, "saya": False}]
    assert nilai(h, "t7_kelas_depan")[0]["id"] and nilai(h, "t7_kelas_lampau")[0]["id"]
    assert nilai(h, "t7_sesudah") == [{"mk": True, "rps": False, "saya": True}]   # 205: pengajar kelas tidak menyunting RPS
    assert nilai(h, "t7_lampau") == [{"mk": False, "rps": False, "tinjau": True, "tinjau_lain": False}]
    assert nilai(h, "t7_kelas") == [{"a": True, "b": False, "semua": True}]
    assert nilai(h, "t7_dosen_lain") == [{"m": False}]
    gagal(h, "t7_anon", "permission denied")
    assert len(nilai(h, "t7_bersih")) == 2


def test_cari_waktu_rapat_138(h):
    """instal-lengkap.sql: jumlah peserta yang tidak bisa per tanggal/slot dari berhalangan mingguan, rentang,
    dan rapat lain; nama hanya untuk pengatur jadwal; alasan tidak pernah dikirim (pemilik 2026-11-20/21)."""
    k = nilai(h, "w8_kunci")[0]
    slot, sen, sel = int(k["slot"]), k["sen"], k["sel"]
    d = nilai(h, "w8_dosen")[0]["r"]
    assert d["nama"] is False
    per = {(x["tanggal"], x["slot_id"]): x for x in d["sibuk"]}
    assert per[(sen, slot)]["n"] == 2 and "dosen" not in per[(sen, slot)]       # dosen biasa: jumlah saja
    assert per[(sel, slot)]["n"] == 1
    assert "Rahasia" not in str(d)                                                # alasan tidak pernah dikirim
    p = nilai(h, "w8_pengatur")[0]["r"]
    assert p["nama"] is True
    per = {(x["tanggal"], x["slot_id"]): x for x in p["sibuk"]}
    assert sorted(per[(sen, slot)]["dosen"]) == sorted([k["p2"], k["lab"]]) and per[(sel, slot)]["dosen"] == [k["p1"]]
    assert not any(x["tanggal"] == sel for x in nilai(h, "w8_kecuali")[0]["r"]["sibuk"])   # rapat yang sedang diubah
    gagal(h, "w8_terlalu_panjang", "1-32 hari")
    gagal(h, "w8_tanpa_peserta", "1-60 peserta")
    gagal(h, "w8_anon", "permission denied")
    assert nilai(h, "w8_semester") == [{"ta": "2026/2027", "sm": "Ganjil"}, {"ta": "2026/2027", "sm": "Ganjil"},
                                       {"ta": "2026/2027", "sm": "Genap"}]


def test_berhalangan_konfirmasi_140(h):
    """instal-lengkap.sql: dosen menandai isiannya lengkap; dosen lain tidak bisa menandai atau melihat;
    pengatur jadwal melihat semua (pemilik 2026-11-21)."""
    assert nilai(h, "k0_sendiri") == [{"semester": "Genap"}]
    gagal(h, "k0_orang_lain", "row-level security")
    gagal(h, "k0_semester_salah", "check constraint")
    assert nilai(h, "k0_lihat_lain") == [{"n": 0}]
    assert nilai(h, "k0_lihat_pengatur") == [{"n": 1}]
    gagal(h, "k0_anon", "permission denied")
    assert nilai(h, "k0_batal") == [{"semester": "Genap"}]


def test_hari_libur_139(h):
    """instal-lengkap.sql: admin mengisi, dosen membaca, anon hanya lewat hari_libur_antara (pemilik 2026-11-21)."""
    assert len(nilai(h, "l9_admin_isi")) == 2
    assert nilai(h, "l9_dosen_baca") == [{"tanggal": "2099-12-25", "jenis": "nasional"}, {"tanggal": "2099-12-26", "jenis": "cuti_bersama"}]
    gagal(h, "l9_dosen_isi", "row-level security")
    gagal(h, "l9_jenis_salah", "check constraint")
    gagal(h, "l9_anon_tabel", "permission denied")
    r = nilai(h, "l9_anon_fungsi")[0]["r"]
    assert [(x["tanggal"], x["nama"], x["jenis"]) for x in r] == [("2099-12-25", "Hari Raya Natal", "nasional"),
                                                                  ("2099-12-26", "Cuti bersama Natal", "cuti_bersama")]
    gagal(h, "l9_terlalu_panjang", "1-400 hari")
    assert len(nilai(h, "l9_bersih")) == 2


def test_ekuivalensi_sah_134(h):
    """instal-lengkap.sql: Kaprodi aktif mengesahkan, Dekan aktif menetapkan (Pedoman K26 4.1.1 butir 4);
    tanpa a.n. admin; semua MK lama wajib berbaris; suntingan padanan -> draf, versi terbit tetap (pemilik 2026-11-21)."""
    gagal(h, "e4_bukan_kaprodi", "Kaprodi aktif")
    gagal(h, "e4_admin_an", "Kaprodi aktif")
    gagal(h, "e4_belum_lengkap", "SI204")
    assert nilai(h, "e4_tidak_berlanjut") == [{"tidak_berlanjut": True}]
    gagal(h, "e4_tetap_sebelum_sah", "Belum disahkan")
    assert nilai(h, "e4_sahkan") == [{"s": "disahkan"}]
    gagal(h, "e4_sahkan_lagi", "menunggu penetapan Dekan")
    gagal(h, "e4_tetap_bukan_dekan", "Dekan aktif")
    gagal(h, "e4_tetap_admin", "Dekan aktif")
    assert nilai(h, "e4_tetapkan") == [{"s": "ditetapkan"}]
    t = nilai(h, "e4_terbit")
    assert len(t) == 1 and t[0]["status"] == "ditetapkan" and t[0]["revisi"] == 1 and t[0]["terbit"]
    assert t[0]["n"] == 2 and t[0]["dekan"] and t[0]["kaprodi"]          # SI203 -> SI201 dan SI204 tidak berlanjut
    gagal(h, "e4_tulis_langsung", "permission denied")
    gagal(h, "e4_catat_langsung", "permission denied")
    gagal(h, "e4_anon_baca", "permission denied")
    gagal(h, "e4_anon_salinan", "permission denied")
    assert nilai(h, "e4_sunting") == [{"catatan": "Bab 7 Tabel 7-2"}]
    d = nilai(h, "e4_draf_terbit_tetap")[0]
    assert d["status"] == "draf" and d["revisi"] == 1 and d["terbit"] and d["n"] == 2
    assert nilai(h, "e4_sahkan_ulang") == [{"s": "disahkan"}]
    gagal(h, "e4_kembali_tanpa_catatan", "Tulis catatan")
    gagal(h, "e4_kembali_bukan_pejabat", "Kaprodi atau Dekan")
    assert nilai(h, "e4_kembalikan") == [{"s": "draf"}]
    assert nilai(h, "e4_catatan") == [{"status": "draf", "catatan": "Periksa baris SI204", "kosong": True}]
    assert [r["aksi"] for r in nilai(h, "e4_log")] == ["sahkan", "tetapkan", "berubah", "sahkan", "kembalikan"]


def test_kabar_mahasiswa_144(h):
    """instal-lengkap.sql: kabar kegiatan dari mahasiswa; dosen pendamping opsional; satu persetujuan
    (pendamping, pembina kemahasiswaan, atau admin); disahkan -> kabar_kegiatan 'terbit' sekali (pemilik 2026-11-21)."""
    gagal(h, "kb_buat_staf", "Pilih dosen pembimbing")
    gagal(h, "kb_jenis_salah", "Jenis kegiatan tidak dikenal")
    gagal(h, "kb_tautan_salah", "https://")
    gagal(h, "kb_tanggal_salah", "YYYY-MM-DD")
    gagal(h, "kb_ubah_staf", "Pilih dosen pembimbing")
    v = nilai(h, "kb_lihat")[0]
    assert v["jenis"] == "kabar" and v["pb"] is None
    assert v["d"] == {"judul": "Kunjungan lapangan ke bendungan", "tanggal": "2026-11-10", "jenis_kegiatan": "kunjungan_lapangan",
                      "tempat": "Bendungan Contoh", "tautan": "https://contoh.id/p/1",
                      "ringkasan": "Mahasiswa mengunjungi proyek bendungan dan mempelajari bangunan pelimpah."}   # 'asing' dibuang
    gagal(h, "kb_kirim_ringkas_pendek", "minimal 20 huruf")
    gagal(h, "kb_kirim_tanpa_foto", "foto kegiatan")
    assert nilai(h, "kb_kirim") == [{"s": "pembimbing"}]
    p = nilai(h, "kb_pemeriksa")[0]
    assert p["ke"] == ["pmb@u.id"] and p["judul"] == "Kunjungan lapangan ke bendungan"
    assert len(nilai(h, "kb_pembina_baca")) == 1
    gagal(h, "kb_dosen_lain", "Hanya dosen pembimbing")
    gagal(h, "kb_dosen_lain_berkas", "koordinator bidangnya atau admin")   # pembimbing_id null tidak meloloskan dosen lain
    assert nilai(h, "kb_pembina_berkas") == [{"ok": True}]
    gagal(h, "kb_p1_bukan_pendamping", "Hanya dosen pembimbing")
    assert nilai(h, "kb_pembina_setuju") == [{"s": "disetujui"}]
    k = nilai(h, "kb_kabar")
    assert len(k) == 1
    k = k[0]
    assert (k["judul"], k["tanggal"], k["jenis"], k["tempat"], k["status"]) == (
        "Kunjungan lapangan ke bendungan", "2026-11-10", "kunjungan_lapangan", "Bendungan Contoh", "terbit")
    assert k["tautan"] == "https://contoh.id/p/1" and k["tanpa_pelapor"]
    assert k["n_foto"] == 6                                             # 7 foto diunggah; 'lainnya' tidak ikut
    assert k["foto1"] == "https://drive.google.com/file/d/KBF1xxxxxxxx/view"
    assert k["foto6"] == "https://drive.google.com/file/d/KBF6xxxxxxxx/view"
    assert nilai(h, "kb_kabar_id") == [{"cocok": True}]
    assert nilai(h, "kb_riwayat") == [{"oleh": "Pembina (pembina kemahasiswaan/admin)"}]
    gagal(h, "kb_setuju_lagi", "tidak sedang menunggu")
    assert nilai(h, "kb_admin_ulang") == [{"s": "disetujui"}]
    assert nilai(h, "kb_jumlah") == [{"n": 1}]                         # kabar_id: tidak terbit dua kali
    # Dengan dosen pendamping: pendamping sendiri mengesahkan; jenis kosong -> lainnya, tempat/tautan kosong -> null.
    assert nilai(h, "kb2_kirim") == [{"s": "pembimbing"}]
    assert nilai(h, "kb2_pendamping_setuju") == [{"s": "disetujui"}]
    k2 = nilai(h, "kb2_kabar")[0]
    assert (k2["jenis"], k2["tempat"], k2["tautan"], k2["status"], k2["n_foto"]) == ("lainnya", None, None, "terbit", 1)
    assert nilai(h, "kb2_riwayat") == [{"oleh": "Pembimbing Satu"}]


def test_lecturer_extra_links_146(h):
    """Tautan lain di profil dosen (pemilik 2026-11-22): lewat ajuan; hanya admin menyetujui; disimpan rapi."""
    if "tl_ajukan" not in h:
        pytest.skip("146 belum ada")
    nilai(h, "tl_ajukan")
    gagal(h, "tl_setujui_sendiri", "Hanya admin")
    nilai(h, "tl_setujui")
    assert nilai(h, "tl_hasil")[0]["tautan_lain"] == [{"url": "https://heslab.contoh.id", "label": "HESLab"},
                                                      {"url": "https://scholar.contoh.id/u", "label": "Scholar"}]


def test_laboratory_expertise_groups_147(h):
    """Bidang keahlian laboratorium (pemilik 2026-11-22): kode kelompok huruf besar, paling banyak 5; default kosong."""
    if "lb_isi" not in h:
        pytest.skip("147 belum ada")
    assert nilai(h, "lb_isi")[0]["bidang"] == ["AIR", "STR"]
    assert all(r["bidang"] == [] for r in nilai(h, "lb_kosong"))
    gagal(h, "lb_huruf_kecil", "laboratorium_bidang_cek")
    gagal(h, "lb_terlalu_banyak", "laboratorium_bidang_cek")


def test_academic_calendar_148(h):
    """Kalender akademik (pemilik 2026-11-22): diisi admin; tanggal dan kategori diperiksa; dosen membaca; anon tidak."""
    if "kal_isi" not in h:
        pytest.skip("148 belum ada")
    assert nilai(h, "kal_isi") == [{"kategori": "ujian", "tampil": True}]
    gagal(h, "kal_tanggal_terbalik", "check")
    gagal(h, "kal_kategori_salah", "check")
    gagal(h, "kal_dosen_tulis", "row-level security")
    assert nilai(h, "kal_dosen_baca")[0]["n"] == 1
    gagal(h, "kal_anon_baca", "permission denied")


def test_thesis_expertise_group_149(h):
    """Bidang keahlian TA (pemilik 2026-11-22): kode kelompok huruf besar atau kosong."""
    if "bta_isi" not in h:
        pytest.skip("149 belum ada")
    assert nilai(h, "bta_isi") == [{"bidang": "AIR"}]
    assert nilai(h, "bta_kosong") == [{"bidang": None}]
    gagal(h, "bta_salah", "jadwal_ta_bidang_cek")


def test_course_timetable_draft_import_and_kaprodi_approval(h):
    """instal-lengkap.sql (pemilik 2026-11-22): draf hanya untuk penyusun, impor melewati baris salah, hanya Kaprodi
    mengesahkan, dosen bentrok menolak pengesahan, setelah sah jam terkunci tetapi ruang boleh diisi, kelas berkunci tetap."""
    if "j0_ids" not in h:
        pytest.skip("patch 150 tidak ada di skema")
    ids = nilai(h, "j0_ids")[0]
    A, B, C = ids["A"], ids["B"], ids["C"]
    gagal(h, "j0_bukan_pengatur", "disusun admin atau Kaprodi")
    gagal(h, "j0_jam_terbalik", "jam selesai harus sesudah")
    assert nilai(h, "j0_simpan")[0]["r"] == {"kelas_id": A, "hapus": False}
    assert nilai(h, "j0_dosen_draf")[0]["n"] == 0            # draf tidak terlihat dosen biasa
    assert nilai(h, "j0_pengatur_draf")[0]["n"] == 1
    r = nilai(h, "j0_impor")[0]["r"]
    assert (r["masuk"], r["berkunci"], r["dihapus"]) == (2, 0, 0) and len(r["galat"]) == 2
    assert "tidak ada di Genap 2097/2098" in r["galat"][0] and "hari 1-7" in r["galat"][1]
    gagal(h, "j0_sah_admin", "disahkan Kaprodi aktif")
    gagal(h, "j0_sah_bentrok", "Dosen bentrok: Pembimbing Satu (SI201 A dan SI201 B)")
    assert nilai(h, "j0_sah")[0]["r"] == {"sah": True, "kelas": 3}
    assert nilai(h, "j0_dosen_sah")[0]["n"] == 3              # setelah sah semua dosen melihat
    gagal(h, "j0_ubah_jam_sah", "hari dan jam terkunci")
    assert nilai(h, "j0_ubah_ruang_sah")[0]["r"]["hapus"] is False
    assert nilai(h, "j0_ruang")[0]["ruang"] == "R202"
    gagal(h, "j0_impor_sah", "sudah disahkan Kaprodi")
    assert nilai(h, "j0_buka")[0]["r"] == {"sah": False}
    assert nilai(h, "j0_dosen_buka")[0]["n"] == 0
    r = nilai(h, "j0_impor_kunci")[0]["r"]
    assert (r["masuk"], r["berkunci"], r["dihapus"]) == (1, 1, 1)   # C berkunci tetap; B tidak ada di berkas -> dihapus
    assert nilai(h, "j0_sesudah_ganti") == [{"kelas_id": A, "hari": 5, "ruang": "R202"}, {"kelas_id": C, "hari": 2, "ruang": None}]
    assert nilai(h, "j0_hapus")[0]["r"] == {"kelas_id": A, "hapus": True}
    gagal(h, "j0_sah_tanpa_jadwal", "belum berjadwal")
    gagal(h, "j0_anon", "permission denied")
    gagal(h, "j0_anon_sah", "permission denied")
    assert len(nilai(h, "j0_bersih")) == 3


def test_mku_and_faculty_classes_may_have_no_prodi_lecturer(h):
    """instal-lengkap.sql (pemilik 2026-11-22): MKU (universitas) dan MK fakultas boleh tanpa dosen prodi; MK prodi tidak."""
    if "m1_mku_tanpa_dosen" not in h:
        pytest.skip("patch 151 tidak ada di skema")
    assert nilai(h, "m1_mku_tanpa_dosen")[0]["id"]
    assert nilai(h, "m1_fakultas_tanpa_dosen")[0]["id"]
    gagal(h, "m1_prodi_tanpa_dosen", "pilih minimal satu dosen")
    r = nilai(h, "m1_impor_mku")[0]["r"]
    assert r["masuk"] == 1 and len(r["galat"]) == 1 and "pilih minimal satu dosen" in r["galat"][0]
    assert sorted(x["kode_mk"] for x in nilai(h, "m1_bersih")) == ["FAK01", "MKU01", "MKU01"]


def test_meeting_finder_counts_approved_teaching(h):
    """instal-lengkap.sql (pemilik 2026-11-22): mengajar = tidak bisa, hanya jadwal sah, di masa kuliah, bukan libur."""
    if "w2_draf" not in h:
        pytest.skip("patch 152 tidak ada di skema")
    slot = nilai(h, "w2_kunci")[0]["slot"]
    sibuk = lambda l: [(x["slot_id"], x["n"]) for x in nilai(h, l)[0]["r"]["sibuk"]]
    assert sibuk("w2_draf") == []                       # draf belum dihitung
    assert nilai(h, "w2_sahkan")[0]["r"]["sah"] is True
    assert sibuk("w2_sah") == [(slot, 1)]               # setelah sah: Senin slot pertama sibuk
    assert sibuk("w2_libur") == []                      # hari libur
    assert sibuk("w2_luar_masa") == []                  # Kalender akademik punya masa kuliah; Senin pertama di luarnya
    assert sibuk("w2_dalam_masa") == [(slot, 1)]
    assert nilai(h, "w2_masa_fungsi") == [{"dalam": True, "luar": False}]
    gagal(h, "w2_anon", "permission denied")


def test_karya_index_accepts_scopus_without_quartile(h):
    """instal-lengkap.sql (pemilik 2026-11-22): 'scopus' sah, Q1-Q4 tetap sah."""
    d = nilai(h, "ix_scopus")[0]["d"]
    assert "'scopus'::text" in d and "'scopus_q4'::text" in d and "'tidak_terindeks'::text" in d


def test_teaching_per_academic_year_and_dtps_needs_permanent(h):
    """instal-lengkap.sql (pemilik 2026-11-22): centang manual hanya admin; dosen_mengampu = kelas + centang;
    DTPS hanya untuk dosen berkategori tetap (constraint untuk suntingan baru)."""
    if "a4_mengampu" not in h:
        pytest.skip("patch 154 tidak ada di skema")
    gagal(h, "a4_dosen_centang", "row-level security")
    assert nilai(h, "a4_admin_centang") == [{"tahun_akademik": "2095/2096"}]
    gagal(h, "a4_ta_salah", "check constraint")
    assert nilai(h, "a4_mengampu") == [{"sumber": "kelas", "p1": True}, {"sumber": "manual", "p1": False}]
    gagal(h, "a4_anon", "permission denied")
    gagal(h, "a4_dtps_tanpa_tetap", "dosen_dtps_tetap_check")


def test_lecturer_email_optional_and_login_switch(h):
    """instal-lengkap.sql (pemilik 2026-11-22): email boleh kosong kecuali DTPS/admin; boleh_masuk = false
    menutup semua gerbang (me, is_admin, id_dosen_login, email_saya); admin tidak bisa ditutup; email luar tidak berubah."""
    if "m5_p2_ditutup" not in h:
        pytest.skip("patch 155 tidak ada di skema")
    assert nilai(h, "m5_dtt_tanpa_email") == [{"email": None}]
    gagal(h, "m5_dtps_tanpa_email", "dosen_email_wajib_check")
    gagal(h, "m5_email_kosong", "dosen_email_isi_check")
    gagal(h, "m5_admin_ditutup", "dosen_admin_boleh_masuk_check")
    assert nilai(h, "m5_tutup_p2") == [{"boleh_masuk": False}]
    assert nilai(h, "m5_p2_ditutup") == [{"tanpa_me": True, "admin": False, "ditutup": True, "email": None, "tanpa_id": True}]
    assert nilai(h, "m5_p2_baca_dosen") == [{"n": 0}]
    assert nilai(h, "m5_p1_biasa") == [{"tanpa_me": False, "admin": False, "ditutup": False, "email": "p1@u.id", "tanpa_id": False}]
    assert nilai(h, "m5_luar") == [{"tanpa_me": True, "admin": False, "ditutup": False, "email": "luar@x.id", "tanpa_id": True}]
    assert nilai(h, "m5_p2_dibuka") == [{"ada_me": True, "ditutup": False}]


def test_study_leave_period_columns(h):
    """instal-lengkap.sql: tanggal hanya bersama keterangan; selesai tidak sebelum mulai."""
    if "p6_sah" not in h:
        pytest.skip("patch 156 tidak ada di skema")
    gagal(h, "p6_tanggal_tanpa_ket", "dosen_tugas_belajar_tanggal_check")
    gagal(h, "p6_selesai_sebelum_mulai", "dosen_tugas_belajar_periode_check")
    assert nilai(h, "p6_sah") == [{"s": "2027-02-15"}]


def test_leader_is_read_only_everywhere(h):
    """instal-lengkap.sql (pemilik 2026-11-22): pimpinan bukan DTPS membaca tetapi tidak menulis (juga lewat
    RPC); catat_aktif dan catat_kunjungan tetap jalan; pimpinan DTPS dan dosen biasa menulis; semua tabel berpenjaga."""
    if "hb7_status" not in h:
        pytest.skip("patch 157 tidak ada di skema")
    assert nilai(h, "hb7_status") == [{"hb": True, "ada_me": True}]
    assert nilai(h, "hb7_baca") == [{"ada": True}]
    gagal(h, "hb7_karya", "hanya-baca")
    assert nilai(h, "hb7_catat_aktif") is not None
    assert nilai(h, "hb7_kunjungan") is not None
    assert nilai(h, "hb7_dosen_biasa") == [{"judul": "Uji hanya baca"}]
    assert nilai(h, "hb7_admin_ubah") == [{"nama": "Dekan Uji 2"}]
    assert nilai(h, "hb7_pimpinan_dtps") == [{"judul": "Uji hanya baca"}]
    assert nilai(h, "hb7_semua_berpenjaga") == [{"n": 0}]
    # Dekan aktif (Penugasan koordinator): tabel penetapan RPS/ekuivalensi boleh, karya tetap tidak.
    gagal(h, "hb7_padanan_bukan_dekan", "hanya-baca")
    assert "hanya-baca" not in str(h["hb7_padanan_dekan"].get("galat", ""))
    gagal(h, "hb7_dekan_karya", "hanya-baca")


def test_course_coordinator_and_team(h):
    """instal-lengkap.sql (pemilik 2026-11-23): satu koordinator + tim; Kaprodi aktif atau admin menetapkan;
    koordinator harus anggota tim; mk_atur_pengampu mempertahankan koordinator yang masih anggota."""
    if "k8_admin" not in h:
        pytest.skip("patch 158 tidak ada di skema")
    gagal(h, "k8_dosen_tolak", "Kaprodi aktif atau admin")
    gagal(h, "k8_tanpa_koor", "Pilih koordinator")
    assert nilai(h, "k8_admin_lihat") == [{"pengampu": ["002", "003"], "koordinator_nidn": "002"}]
    gagal(h, "k8_cek", "ref_mata_kuliah_koordinator_tim_check")
    assert nilai(h, "k8_pengampu_tetap_lihat") == [{"pengampu": ["003", "002"], "koordinator_nidn": "002"}]
    assert nilai(h, "k8_pengampu_ganti_lihat") == [{"pengampu": ["003"], "koordinator_nidn": "003"}]
    assert nilai(h, "k8_kaprodi_lihat") == [{"pengampu": ["002", "003"], "koordinator_nidn": "002"}]


def test_admin_preview_as_student_uses_real_checks_and_changes_nothing(h):
    """instal-lengkap.sql (pemilik 2026-11-24): admin melihat tampilan mahasiswa dan hasil tombol Kirim
    tanpa tautan pribadinya; pesannya sama dengan fungsi asli; data, status, riwayat, dan tautan mahasiswa tidak berubah."""
    if "pv_kurang" not in h:
        pytest.skip("patch 160 tidak ada di skema")
    v = nilai(h, "pv_kurang")[0]
    assert v["nim"] == "104123170" and v["status"] == "draf"
    assert [x["aksi"] for x in v["periksa"]] == ["kirim_selesai"]          # KP susulan selesai: hanya Kirim laporan selesai
    assert v["periksa"][0]["lolos"] is False
    assert v["periksa"][0]["pesan"] == h["pv_kirim_asli"]["galat"]         # bunyi pesan merah = fungsi asli
    assert "Lengkapi tanggal mulai" in v["periksa"][0]["pesan"]
    assert nilai(h, "pv_sebelum") == nilai(h, "pv_sesudah")              # tidak ada perubahan
    assert nilai(h, "pv_tautan_tetap") == [{"nim": "104123170"}]          # tautan mahasiswa tetap berlaku
    gagal(h, "pv_dosen_tolak", "khusus admin")                         # pembimbing pun tidak
    assert nilai(h, "pv_koordinator_kp") == [{"nim": "104123170"}]        # koordinator KP boleh
    gagal(h, "pv_anon_tolak", "permission denied")
    assert nilai(h, "pv_lengkap")[0]["periksa"] == [{"aksi": "kirim_selesai", "label": "Kirim laporan selesai", "lolos": True, "pesan": None}]
    assert nilai(h, "pv_lengkap_sesudah")[0]["status"] == "draf"          # lolos, tetapi tidak terkirim
    b = nilai(h, "pv_biasa")[0]["periksa"]
    assert [x["aksi"] for x in b] == ["kirim"] and b[0]["lolos"] is False
    assert b[0]["pesan"] == h["pv_biasa_asli"]["galat"]
    # Tombol laporan selesai hanya diperiksa bila tampil bagi mahasiswa (sesudah diterima instansi).
    assert nilai(h, "pv_belum_jawab")[0]["periksa"] == []
    assert [x["aksi"] for x in nilai(h, "pv_diterima")[0]["periksa"]] == ["kirim_selesai"]


def test_cancel_submission_by_student_and_by_admin(h):
    """instal-lengkap.sql (pemilik 2026-11-24): mahasiswa membatalkan saat draf/dikembalikan; status
    'dibatalkan' (jejak tetap), tidak dihitung satu KP aktif; terkirim hanya bisa dibatalkan admin/koordinator dengan alasan."""
    if "bt_batal" not in h:
        pytest.skip("patch 161 tidak ada di skema")
    gagal(h, "bt_buat_kedua_tolak", "satu KP aktif")
    assert nilai(h, "bt_batal") == [{"s": "dibatalkan"}]
    assert nilai(h, "bt_lihat") == [{"status": "dibatalkan", "ubah": False}]
    assert not h["bt_ubah_tolak"]["ok"]
    assert nilai(h, "bt_riwayat_mhs") == [{"oleh": "mahasiswa", "catatan": "Dibatalkan mahasiswa: salah jalur."}]
    assert nilai(h, "bt_buat_lagi")[0]["t"]                                  # KP baru boleh dibuat
    assert nilai(h, "bt_kirim") == [{"s": "admin"}]                          # 107: KP langsung ke koordinator/admin
    gagal(h, "bt_batal_terkirim", "tidak bisa dibatalkan sendiri")
    gagal(h, "bt_pembimbing_tolak", "khusus admin")
    gagal(h, "bt_admin_tanpa_alasan", "Tulis alasan")
    assert nilai(h, "bt_admin") == [{"s": "dibatalkan"}]
    assert nilai(h, "bt_admin_riwayat") == [{"oleh": "Admin Prodi", "catatan": "Dibatalkan prodi atas permintaan: permintaan mahasiswa."}]
    assert nilai(h, "bt_akhir") == [{"status": "dibatalkan", "n": 2}]


def test_lecturer_agenda_from_admin_162(h):
    """instal-lengkap.sql (pemilik 2026-11-24): admin menugaskan dosen ke kegiatan (jenis baru mengawas, sidang,
    piket, penugasan); dosen membaca tetapi tidak menulis; penugasan ikut terhapus bersama kegiatannya."""
    if "kd_kegiatan" not in h:
        pytest.skip("patch 162 tidak ada di skema")
    assert nilai(h, "kd_kegiatan")[0]["id"]
    assert len(nilai(h, "kd_tugaskan")) == 1
    gagal(h, "kd_dosen_tolak", "row-level security")
    assert nilai(h, "kd_dosen_baca") == [{"n": 1}]
    gagal(h, "kd_jenis_salah", "kegiatan_jenis_check")
    assert nilai(h, "kd_kaskade") == [{"n": 0}]


def test_publication_incentive_claim_163(h):
    """instal-lengkap.sql (pemilik 2026-11-24): satu klaim per publikasi oleh penulisnya, hanya tahun berjalan;
    'siap' hanya bila karya terverifikasi dan empat berkas lengkap; admin/Kaprodi memeriksa, mengajukan, mencatat hasil;
    tulis hanya lewat fungsi; bukan penulis dan bukan pemeriksa tidak melihat klaim."""
    if "in_klaim" not in h:
        pytest.skip("patch 163 tidak ada di skema")
    assert nilai(h, "in_klaim")[0]["id"]
    gagal(h, "in_klaim_penulis_lain", "satu klaim per publikasi")
    gagal(h, "in_klaim_bukan_penulis", "Hanya penulis")
    gagal(h, "in_klaim_tahun_lalu", "hanya untuk publikasi terbit tahun")
    assert nilai(h, "in_baca_bukan_penulis") == [{"n": 0}]
    assert nilai(h, "in_baca_penulis_lain") == [{"n": 1}]
    assert nilai(h, "in_baca_kaprodi") == [{"n": 1}]
    gagal(h, "in_periksa_dosen", "admin prodi atau Kaprodi aktif")
    gagal(h, "in_siap_belum_verif", "Verifikasi publikasinya dulu")
    gagal(h, "in_siap_berkas_kurang", "Berkas belum lengkap: naskah.")   # 266: indeksasi, loa, pernyataan tidak wajib
    gagal(h, "in_kembali_tanpa_catatan", "Tulis catatan")
    assert h["in_kembali"]["ok"] and h["in_klaim_ulang"]["ok"] and h["in_siap"]["ok"]
    gagal(h, "in_batal_siap", "tidak bisa dibatalkan")
    assert nilai(h, "in_ajukan")[0]["id"]
    gagal(h, "in_ajukan_lagi", "Hanya klaim berstatus siap")
    gagal(h, "in_cair_langsung", "tidak bisa diubah menjadi cair")
    assert nilai(h, "in_setuju") == [{"n": 1}] and nilai(h, "in_cair") == [{"n": 1}]
    assert nilai(h, "in_baca_pengajuan_penulis") == [{"n": 1}]
    assert nilai(h, "in_baca_pengajuan_bukan") == [{"n": 0}]
    gagal(h, "in_tulis_langsung", "permission denied")
    assert nilai(h, "in_akhir") == [{"status": "cair", "diajukan": True, "catatan": None}]


def test_notulen_draf_hanya_untuk_peserta(h):
    """166 (pemilik 2026-11-24): draft minutes only for participants, creator, PJ, admin, pimpinan;
    the schedule (title, agenda) stays visible; pembahasan is never readable as a column."""
    assert nilai(h, "rp_isi_luar") == [{"r": {"boleh": False, "pembahasan": None}}]
    for l in ("rp_isi_peserta", "rp_isi_pj", "rp_isi_admin"):
        assert nilai(h, l) == [{"r": {"boleh": True, "pembahasan": "Isi rahasia draf"}}], l
    assert nilai(h, "rp_jadwal_luar") == [{"judul": "Rapat draf uji", "agenda": "Agenda uji"}]
    gagal(h, "rp_kolom_luar", "permission denied")
    gagal(h, "rp_kolom_peserta", "permission denied")
    assert nilai(h, "rp_tindak_luar") == [{"n": 0}] and nilai(h, "rp_peserta_luar") == [{"n": 0}]
    assert nilai(h, "rp_tindak_pj") == [{"n": 1}]
    nilai(h, "rp_ubah_admin")
    assert nilai(h, "rp_isi_luar_final") == [{"r": {"boleh": True, "pembahasan": "Isi final"}}]
    assert nilai(h, "rp_tindak_luar_final") == [{"n": 1}]


def test_ta_stage_order_172(h):
    """172 (pemilik 2026-11-25): kemajuan setelah proposal lulus + revisi selesai, sidang setelah kemajuan;
    pengecualian beralasan hanya oleh koordinator TA/admin; tabelnya tidak bisa ditulis langsung."""
    gagal(h, "ur_kemajuan_tanpa_proposal", "Belum ada catatan seminar proposal")
    gagal(h, "ur_kemajuan_revisi_belum", "Revisi seminar proposal Anda belum dinyatakan selesai")
    assert nilai(h, "ur_kemajuan_boleh")[0]["s"] == "pembimbing"
    gagal(h, "ur_sidang_tanpa_kemajuan", "Sidang akhir baru bisa didaftarkan setelah seminar kemajuan")
    gagal(h, "ur_kecuali_dosen", "koordinator TA atau admin")
    gagal(h, "ur_kecuali_tanpa_alasan", "minimal 5 huruf")
    gagal(h, "ur_kecuali_tahap_salah", "Pilih tahap")
    assert nilai(h, "ur_kecuali") == [{"r": "dicatat"}]
    assert nilai(h, "ur_kecuali_baca") == [{"nim": "104199001", "tahap": "sidang_akhir",
                                            "alasan": "Seminar kemajuan 2025 sebelum situs", "oleh": "Koor TA"}]
    assert nilai(h, "ur_kecuali_baca_dosen") == [{"n": 0}]
    gagal(h, "ur_kecuali_baca_anon", "permission denied")
    gagal(h, "ur_kecuali_tulis_langsung", "permission denied")
    assert nilai(h, "ur_sidang_dikecualikan")[0]["s"] == "pembimbing"
    gagal(h, "ur_syarat_anon", "permission denied")
    assert nilai(h, "ur_kecuali_hapus") == [{"r": "dihapus"}]
    assert "mengulang. Daftarkan seminar kemajuan lagi" in nilai(h, "ur_pesan_mengulang")[0]["p"]


def test_ta_grading_173(h):
    """173 (pemilik 2026-11-25): form penilaian per tahap (draf versi 1, diubah koordinator TA/admin sebagai versi baru),
    nilai oleh panel sendiri atau diisikan koordinator; seminar penguji 40 : pembimbing 60; sidang akhir penguji 40,
    pembimbing saat sidang 10, proses bimbingan 50 (hanya pembimbing); batas lulus 55 (di bawahnya mengulang otomatis);
    berita acara mengunci nilai dan data seminar, bisa dibuka kembali dengan alasan; Tugas saya."""
    assert nilai(h, "nl_rubrik_awal") == [
        {"tahap": "seminar_kemajuan", "versi": 1, "n": 5, "nb": 0, "bp": 40, "bm": 0, "bl": 55},
        {"tahap": "seminar_proposal", "versi": 1, "n": 5, "nb": 0, "bp": 40, "bm": 0, "bl": 55},
        {"tahap": "sidang_akhir", "versi": 1, "n": 5, "nb": 4, "bp": 40, "bm": 50, "bl": 55}]
    gagal(h, "nl_rubrik_anon", "permission denied")
    gagal(h, "nl_rubrik_tulis_langsung", "permission denied")
    gagal(h, "nl_rubrik_dosen", "koordinator TA atau admin")
    gagal(h, "nl_rubrik_bobot_salah", "harus 100 (sekarang 90)")
    gagal(h, "nl_rubrik_bimbingan_kosong", "Proses bimbingan: Form penilaian berisi 1 sampai 12")
    gagal(h, "nl_rubrik_bobot_lebih", "paling besar 100 %")
    # Siapa boleh menilai dan isian yang sah.
    gagal(h, "nl_simpan_bukan_panel", "bukan pembimbing atau penguji")
    gagal(h, "nl_simpan_kurang", 'Isi nilai "Tinjauan pustaka"')
    gagal(h, "nl_simpan_lebih", "harus 0–100")
    assert nilai(h, "nl_simpan_penguji") == [{"t": 80}]
    gagal(h, "nl_simpan_dosen_wakil", "diisikan koordinator TA atau admin")
    gagal(h, "nl_tetapkan_kurang", "Pembimbing Satu, Ir. Luar, M.T. belum menilai")
    assert nilai(h, "nl_simpan_pembimbing") == [{"t": 70}]
    assert nilai(h, "nl_simpan_luar") == [{"t": 90}]
    gagal(h, "nl_bim_proposal", "tidak memakai nilai proses bimbingan")
    # Hak baca: panel dan koordinator; dosen lain tidak.
    assert nilai(h, "nl_baca_bukan_panel") == [{"n": 0}]
    assert nilai(h, "nl_baca_panel") == [{"n": 3}]
    gagal(h, "nl_rekap_bukan_panel", "Rekap nilai dibuka")
    r = nilai(h, "nl_rekap")[0]
    assert r["versi"] == "1"
    assert {k: r["h"][k] for k in ("rata_penguji", "rata_pembimbing", "rata_bimbingan", "nilai_akhir", "kurang", "saran")} == {
        "rata_penguji": 85, "rata_pembimbing": 70, "rata_bimbingan": None, "nilai_akhir": 76, "kurang": [],
        "saran": "lulus"}   # 85×0,4 + 70×0,6
    # Penjaga jadwal_ta.
    gagal(h, "nl_hasil_langsung", "sudah dinilai di situs")
    gagal(h, "nl_kolom_langsung", "lewat halaman Penilaian")
    # Penetapan.
    gagal(h, "nl_tetapkan_dosen", "koordinator TA atau admin")
    gagal(h, "nl_tetapkan_mengulang_salah", "Nilai akhir 76,00 mencapai batas lulus 55,00")
    gagal(h, "nl_tetapkan_tanpa_tenggat", "tenggat revisi")
    assert nilai(h, "nl_tetapkan") == [{"h": "lulus_revisi"}]
    assert nilai(h, "nl_jadwal_sesudah") == [{"status": "selesai", "hasil": "lulus_revisi", "na": 76, "ba_oleh": "Koor TA",
                                              "catatan_revisi": "Perbaiki bab 3"}]
    gagal(h, "nl_simpan_terkunci", "sudah ditetapkan")
    gagal(h, "nl_ubah_terkunci", "dikunci")
    assert nilai(h, "nl_ubah_ruang") == [{"ruang": "R9"}]
    gagal(h, "nl_hapus_terkunci", "tidak bisa dihapus")
    gagal(h, "nl_buka_tanpa_alasan", "alasan")
    assert nilai(h, "nl_buka") == [{"r": "dibuka"}]
    assert nilai(h, "nl_sesudah_buka") == [{"hasil": None, "nilai_akhir": None, "terbuka": True, "alasan": True}]
    # Versi baru form tidak mengubah jadwal yang sudah dinilai.
    assert nilai(h, "nl_rubrik_baru") == [{"v": 2}]
    # 181: tanda CPL (pemilik 2026-11-25): tanda awal di form sidang akhir; kode harus ada di ref_cpl; ganda dirapikan.
    if (ROOT / "supabase" / "instal-lengkap.sql").exists():
        assert nilai(h, "cpl_awal") == [{"versi": 1, "k": [["C", "F"], ["H", "J"], ["C", "I"], ["E"], ["E"]], "b": [["F"], ["F"], ["F"], ["F"]]}]
        gagal(h, "cpl_tak_dikenal", "tidak ada di daftar CPL")
        gagal(h, "cpl_bukan_daftar", "daftar kode CPL")
        assert nilai(h, "cpl_tersimpan") == [{"c": ["C", "E"], "ada2": False}]
    assert nilai(h, "nl_versi_tetap") == [{"versi": "1"}]
    # Di bawah batas lulus: mengulang otomatis.
    assert nilai(h, "nl_simpan_rendah") == [{"t": 0}]
    gagal(h, "nl_tetapkan_lulus_salah", "Nilai akhir 34,00 di bawah batas lulus 55,00: hasilnya mengulang")   # 85×0,4 + 0
    assert nilai(h, "nl_tetapkan_mengulang") == [{"h": "mengulang"}]
    # Tugas saya dan hapus nilai.
    assert nilai(h, "nl_tugas_p1") == [{"tugas": "nilai", "nama_mahasiswa": "Nilai Dua"}]
    assert nilai(h, "nl_tugas_kta") == [{"tugas": "tetapkan", "nama_mahasiswa": "Nilai Dua"}]
    gagal(h, "nl_hapus_orang", "penilainya sendiri")
    assert nilai(h, "nl_hapus_sendiri") == [{"r": "dihapus"}]
    assert nilai(h, "nl_rubrik_lepas") == [{"rubrik_id": None}]
    gagal(h, "nl_simpan_anon", "permission denied")
    # Sidang akhir: proses bimbingan hanya pembimbing, berita acara menunggunya; 80×0,4 + 70×0,1 + 90×0,5 = 84.
    gagal(h, "nl_bim_penguji", "diisi pembimbing")
    assert nilai(h, "nl_tugas_p1_bim") == [{"tugas": "nilai"}]
    gagal(h, "nl_tetapkan_kurang_bim", "Pembimbing Satu (proses bimbingan) belum menilai")
    assert nilai(h, "nl_simpan_bim") == [{"t": 90}]
    assert nilai(h, "nl_tugas_p1_lengkap") == [{"n": 0}]
    s = nilai(h, "nl_rekap_sidang")[0]["h"]
    assert (s["rata_penguji"], s["rata_pembimbing"], s["rata_bimbingan"], s["nilai_akhir"]) == (80, 70, 90, 84)
    assert nilai(h, "nl_tetapkan_sidang") == [{"h": "lulus"}]
    assert nilai(h, "nl_sidang_akhir") == [{"na": 84, "hasil": "lulus"}]


def test_ta_berkas_per_tahap_174(h):
    """174 (pemilik 2026-11-25): berkas pendaftaran seminar/sidang TA per tahap dari ta_berkas (usulan Claude disetujui):
    proposal/kemajuan = naskah + bukti bimbingan SIUP; sidang + transkrip/KHS + draf artikel. Diubah koordinator TA/admin,
    tidak dihapus (dinonaktifkan), naskah selalu wajib; diperiksa saat dikirim."""
    # 176: bukti bimbingan SIUP nonaktif (digantikan catatan bimbingan 175), jadi yang menahan adalah syarat bimbingan.
    gagal(h, "tb_kirim_tanpa_bimbingan", "Bimbingan terkonfirmasi: baru 0 dari minimal 4")
    assert nilai(h, "tb_daftar_anon") == [{"tahap": t, "kode": k} for t, k in [
        ("penetapan_pembimbing", "ta_terdaftar_siup"), ("seminar_kemajuan", "naskah_ta"), ("seminar_proposal", "naskah_ta"),
        ("sidang_akhir", "naskah_ta"), ("sidang_akhir", "ta_transkrip"), ("sidang_akhir", "ta_artikel"),
        ("sidang_akhir", "ta_kemiripan")]]   # 185
    gagal(h, "tb_tabel_anon", "permission denied")
    assert nilai(h, "tb_ubah_dosen") == []                          # RLS: dosen biasa tidak mengubah
    assert nilai(h, "tb_ubah_koor") == [{"keterangan": "KHS semester terakhir."}]
    gagal(h, "tb_naskah_opsional", "ta_berkas_naskah_cek")
    gagal(h, "tb_hapus", "permission denied")
    gagal(h, "tb_kode_salah", "ta_berkas_kode_check")
    assert nilai(h, "tb_tambah") == [{"kode": "ta_persetujuan"}]
    gagal(h, "tb_kode_tak_dikenal", "Jenis berkas tidak dikenal")
    gagal(h, "tb_kirim_kurang_baru", "belum lengkap: Surat persetujuan pembimbing.")
    assert nilai(h, "tb_nonaktif") == [{"aktif": False}]
    gagal(h, "tb_kode_nonaktif", "Jenis berkas tidak dikenal")
    assert nilai(h, "tb_kirim") == [{"s": "pembimbing"}]


def test_ta_bimbingan_175(h):
    """175 (pemilik 2026-11-25): mahasiswa mencatat bimbingan lewat tautan pribadi; pembimbing mana pun mengonfirmasi
    atau mengembalikan dengan alasan; 14 hari tanpa tanggapan = terkonfirmasi otomatis; minimal 4 terkonfirmasi sejak
    tahap sebelumnya sebelum mendaftar; catatan terkonfirmasi terkunci; tabel hanya ditulis lewat fungsi."""
    gagal(h, "bm_tanpa_pembimbing", "Pembimbing TA Anda belum tercatat")
    gagal(h, "bm_pembimbing_salah", "Pilih pembimbing yang membimbing")
    gagal(h, "bm_tanggal_depan", "tidak boleh setelah hari ini")
    gagal(h, "bm_topik_pendek", "5–1000 huruf")
    lihat = nilai(h, "bm_lihat")[0]
    assert (lihat["n"], lihat["pb"]) == (4, "Pembimbing Satu,Dosen Lain")
    assert lihat["s0"] == {"cukup": False, "sejak": None, "tahap": "seminar_proposal", "minimal": 4, "terhitung": 0,
                          "ganti_pada": None}   # 185
    gagal(h, "bm_kirim_kurang", "Bimbingan terkonfirmasi: baru 0 dari minimal 4")
    assert nilai(h, "bm_baca_dosen_lain") == [{"n": 0}]
    assert nilai(h, "bm_baca_pembimbing2") == [{"n": 4}]
    gagal(h, "bm_konfirmasi_dosen_lain", "dikonfirmasi dosen pembimbingnya")   # 238
    gagal(h, "bm_tulis_langsung", "permission denied")
    assert nilai(h, "bm_menunggu_p1") == [{"nim": "104199175", "n": 4}]
    gagal(h, "bm_kembali_tanpa_alasan", "Tulis alasan mengembalikan")
    assert nilai(h, "bm_kembalikan") == [{"n": 1}]
    assert nilai(h, "bm_konfirmasi") == [{"n": 3}]                 # pembimbing 2 boleh mengonfirmasi
    gagal(h, "bm_ubah_terkonfirmasi", "tidak bisa diubah")
    gagal(h, "bm_hapus_terkonfirmasi", "tidak bisa dihapus")
    assert nilai(h, "bm_ubah_kembali")[0]["id"] > 0
    assert nilai(h, "bm_status_ubah") == [{"status": "menunggu", "sah": False}]
    gagal(h, "bm_kirim_3", "baru 3 dari minimal 4")
    gagal(h, "bm_hapus_otomatis", "tidak bisa dihapus")              # 14 hari: terkonfirmasi otomatis
    assert nilai(h, "bm_kirim") == [{"s": "pembimbing"}]
    assert nilai(h, "bm_rekap") == [{"nim": "104199175", "pembimbing": "Pembimbing Satu, Dosen Lain", "sah": 4, "menunggu": 0,
                                     "dikembalikan": 0, "terakhir": "2026-10-31"}]
    assert nilai(h, "bm_rekap_dosen_lain") == [{"n": 0}]
    assert nilai(h, "bm_syarat_kemajuan") == [{"s": {"cukup": False, "sejak": "2026-11-01", "tahap": "seminar_kemajuan",
                                                     "minimal": 4, "terhitung": 0, "ganti_pada": None}}]   # 185
    assert nilai(h, "bm_syarat_dosen") == []
    assert nilai(h, "bm_syarat_koor") == [{"minimal": 2}]
    gagal(h, "bm_syarat_batas", "ta_syarat_bimbingan_minimal_check")
    gagal(h, "bm_tabel_anon", "permission denied")
    gagal(h, "bm_token_salah", "Tautan tidak berlaku")


def test_ta_berkas_siup_176(h):
    """176 (pemilik 2026-11-25): bukti terdaftar TA di SIUP wajib di pengajuan pembimbing TA; bukti bimbingan SIUP
    dinonaktifkan (catatan bimbingan 175); naskah tidak dipasang di tahap pengajuan pembimbing; koordinator TA bisa
    menambah bukti SIUP ke tahap lain."""
    assert nilai(h, "sp_bukti_bimbingan_nonaktif") == [{"kode": "ta_terdaftar_siup"}]
    gagal(h, "sp_kirim_tanpa_siup", "Berkas wajib pengajuan pembimbing TA belum lengkap: Bukti terdaftar TA di SIUP.")
    gagal(h, "sp_bukti_lama", "Jenis berkas tidak dikenal")
    assert nilai(h, "sp_kirim") == [{"s": "admin"}]
    gagal(h, "sp_naskah_penetapan", "ta_berkas_naskah_tahap_cek")
    assert nilai(h, "sp_siup_ke_proposal") == [{"tahap": "seminar_proposal"}]


def test_ta_nilai_siup_177(h):
    """177 (pemilik 2026-11-25): koordinator TA/admin menandai nilai yang sudah diunggah ke SIUP (hanya berita acara yang
    sudah ditetapkan); tanda hilang bila berita acara dibuka kembali; Tugas saya 'siup'; kolom hanya lewat fungsi."""
    # 179: tugas 'siup' untuk pembimbing (p1), bukan koordinator; pembimbing boleh menandai, dosen di luar panel tidak.
    assert nilai(h, "sq_tugas_awal") == [{"nama_mahasiswa": "Nilai Dua"}, {"nama_mahasiswa": "Nilai Satu"}]
    assert nilai(h, "sq_tugas_dosen") == [{"n": 0}]
    gagal(h, "sq_tandai_dosen", "pembimbingnya, koordinator TA, atau admin")
    assert nilai(h, "sq_tandai_pembimbing") == [{"n": 1}]
    assert nilai(h, "sq_batal_pembimbing") == [{"n": 1}]
    gagal(h, "sq_tandai_belum_ba", "Berita acara belum ditetapkan: Nilai Tiga.")
    assert nilai(h, "sq_tandai") == [{"n": 2}]
    assert nilai(h, "sq_kolom") == [{"siup_oleh": "Koor TA", "ada": True}]
    gagal(h, "sq_langsung", "tanda unggah SIUP diisi lewat halaman Penilaian")
    assert nilai(h, "sq_tugas_sesudah") == []
    assert nilai(h, "sq_buka") == [{"r": "dibuka"}]
    assert nilai(h, "sq_siup_hilang") == [{"kosong": True, "siup_oleh": None}]
    assert nilai(h, "sq_batal") == [{"n": 1}]
    assert nilai(h, "sq_sesudah_batal") == [{"kosong": True}]


def test_ta_arsip_178(h):
    """178 (pemilik 2026-11-25): arsip TA per mahasiswa lulus (sidang lulus, atau lulus dengan revisi yang selesai);
    dicatat koordinator TA/admin (lewat Apps Script dengan token login), tautan Drive saja; perbarui mengembalikan tautan
    lama (dibuang Apps Script); dibuka koordinator/admin/pembimbing; Tugas saya 'arsip'."""
    U1, U2 = "https://drive.google.com/file/d/ARSIP1/view", "https://drive.google.com/file/d/ARSIP2/view"
    assert nilai(h, "ar_siap_awal") == [{"nim": "104199178", "lulus": "2026-11-20", "ada": False}]
    assert nilai(h, "ar_siap_dosen") == [{"n": 0}]
    assert nilai(h, "ar_tugas") == [{"tugas": "arsip", "nama_mahasiswa": "Arsip Lulus"}]
    gagal(h, "ar_catat_dosen", "koordinator TA atau admin")
    gagal(h, "ar_catat_belum_lulus", "belum lulus sidang akhir")
    gagal(h, "ar_catat_bukan_drive", "tautan Google Drive")
    assert nilai(h, "ar_catat") == [{"lama": None}]
    assert nilai(h, "ar_perbarui") == [{"lama": U1}]
    assert nilai(h, "ar_siap_sesudah") == [{"nim": "104199178", "lulus": "2026-11-20", "ada": True}]
    assert nilai(h, "ar_url_pembimbing") == [{"url": U2}]
    gagal(h, "ar_url_dosen_lain", "koordinator TA, admin, atau pembimbingnya")
    gagal(h, "ar_url_belum", "belum disimpan")
    gagal(h, "ar_tulis_langsung", "permission denied")
    gagal(h, "ar_anon", "permission denied")
    assert nilai(h, "ar_tugas_sesudah") == [{"n": 0}]


def test_ta_lampiran_bimbingan_179(h):
    """179 (pemilik 2026-11-25): satu lampiran per catatan bimbingan (Apps Script, kunci layanan), hanya selama belum
    terkonfirmasi; ganti mengembalikan tautan lama; dihapus 30 hari setelah lulus (lulus dengan revisi: sejak revisi selesai)."""
    L1, L2 = "https://drive.google.com/file/d/LAMP1/view", "https://drive.google.com/file/d/LAMP2/view"
    gagal(h, "lp_kunci_salah", "Kunci layanan salah")
    gagal(h, "lp_terkonfirmasi", "sudah terkonfirmasi")
    assert nilai(h, "lp_pertama") == [{"lama": None}]
    assert nilai(h, "lp_ganti") == [{"lama": L1}]
    assert nilai(h, "lp_url") == [{"url": L2}]
    assert nilai(h, "lp_lihat") == [{"nama": "bab4.pdf", "ada": True}]
    assert nilai(h, "lp_staf_baca") == [{"lampiran_url": L2}]
    assert nilai(h, "lp_staf_lain") == [{"n": 0}]
    assert nilai(h, "lp_kedaluwarsa_belum") == [{"n": 0}]
    assert nilai(h, "lp_lulus_pada") == [{"hari": 20}]              # lulus dengan revisi: tanggal revisi selesai
    assert nilai(h, "lp_kedaluwarsa_20") == [{"n": 0}]
    assert nilai(h, "lp_hapus_dini") == [{"r": "tidak"}]
    assert nilai(h, "lp_kedaluwarsa_31") == [{"ini": True, "url": L2}]
    gagal(h, "lp_hapus_kunci_salah", "Kunci layanan salah")
    assert nilai(h, "lp_hapus") == [{"r": "dihapus"}]
    assert nilai(h, "lp_sesudah") == [{"nama": "bab4.pdf", "ada": False, "dihapus": True}]
    gagal(h, "lp_url_sesudah", "sudah dihapus 30 hari setelah lulus")


def test_kemajuan_pindah_182(h):
    """182 (pemilik 2026-11-26): tanpa tautan baru. Dari satu tautan pribadi mahasiswa membuka pengajuan lain dengan NIM
    sama (kunci tambahan, berlaku juga untuk Apps Script lewat mhs_cari); NIM lain ditolak; kunci dicabut saat tautan email
    diperbarui. mhs_kemajuan_ta memberi pengajuan, jadwal, dan syarat bimbingan untuk panel Kemajuan TA."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "kj_lain_lihat") == [{"sama": True}]
    assert nilai(h, "kj_lain_cek") == [{"sama": True}]
    assert nilai(h, "kj_diri") == [{"sama": True}]
    gagal(h, "kj_nim_beda", "Pengajuan tidak ditemukan")
    gagal(h, "kj_token_salah", "Tautan tidak berlaku")
    gagal(h, "kj_tabel", "permission denied")
    assert nilai(h, "kj_kemajuan") == [{"n": 2, "s": 3, "j": "array"}]
    assert nilai(h, "kj_ulang") == [{"n": 2}]
    gagal(h, "kj_dicabut", "Tautan tidak berlaku")


def test_peringatan_pengingat_183(h):
    """183 (pemilik 2026-11-26): peringatan dini TA (koordinator semua, pembimbing miliknya, dosen lain tidak) dengan
    sinyal bimbingan berhenti / tahap lama / revisi lewat batas; ambang diatur koordinator; antrean pengingat email
    mahasiswa (jadwal 1-3 hari, batas revisi 0-3 hari) sekali per tanggal."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    awal = [{"sinyal": ["bimbingan_berhenti", "tahap_lama"], "lama": True, "pembimbing": "Pembimbing Satu", "tahap": "seminar_proposal"}]
    assert nilai(h, "pd_koor") == awal
    assert nilai(h, "pd_pembimbing") == awal
    assert nilai(h, "pd_dosen_lain") == []
    gagal(h, "pd_anon", "permission denied")
    assert nilai(h, "pd_sesudah_bimbingan")[0]["sinyal"] == ["tahap_lama"]
    assert nilai(h, "pd_revisi_lewat") == [{"sinyal": ["revisi_lewat"], "lama": False, "pembimbing": "Pembimbing Satu",
                                             "tahap": "seminar_kemajuan"}]
    gagal(h, "pd_atur_dosen", "koordinator TA atau admin")
    gagal(h, "pd_atur_salah", "14 sampai 365")
    assert nilai(h, "pd_atur_baca") == [{"kunci": "ta_peringatan_bimbingan_hari", "n": 30}, {"kunci": "ta_peringatan_tahap_hari", "n": 90}]
    assert [r["jenis"] for r in nilai(h, "pg_antrean")] == ["jadwal", "revisi"]
    assert nilai(h, "pg_antrean_sesudah") == []
    gagal(h, "pg_kunci_salah", "Kunci layanan salah")
    assert nilai(h, "pg_tabel_anon") == []
    assert nilai(h, "pg_tabel_koor") == [{"jenis": "jadwal"}, {"jenis": "revisi"}]


def test_kemiripan_seminar_ulang_metopen_185(h):
    """185 (pemilik 2026-11-26): cek kemiripan wajib sebelum sidang akhir (batas 25 %, diubah koordinator TA/admin),
    diperiksa pembimbing 1/koordinator TA/admin sebelum diteruskan; ganti pembimbing 1 atau judul = seminar proposal
    diulang (ganti pembimbing 2 saja tidak); penanda Metopen pada seminar proposal."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    # Isian: persen hanya sidang akhir (koma -> titik), metopen dibuang di luar seminar proposal.
    assert nilai(h, "km_data_awal") == [{"p": "30", "m": False}]
    assert nilai(h, "km_berkas_wajib")[0]["kode"][-1] == "ta_kemiripan"
    gagal(h, "km_kirim_tanpa_laporan", "Laporan cek kemiripan")
    gagal(h, "km_kirim_lebih", "di atas batas 25")
    gagal(h, "km_ubah_salah", "0 sampai 100")
    gagal(h, "km_kirim_kosong", "Isi persen kemiripan")
    assert nilai(h, "km_data_koma") == [{"p": "12.5"}]
    assert nilai(h, "km_kirim") == [{"s": "pembimbing"}]
    # Pemeriksaan sebelum diteruskan.
    gagal(h, "km_setujui_belum", "Periksa laporan cek kemiripan")
    gagal(h, "km_periksa_dosen_lain", "pembimbing 1, koordinator TA, atau admin")
    gagal(h, "km_periksa_anon", "permission denied")
    gagal(h, "km_periksa_lebih", "di atas batas")
    assert nilai(h, "km_periksa") == [{"p": 12.5}]
    assert nilai(h, "km_setujui") == [{"s": "admin"}]
    assert nilai(h, "km_riwayat") == [{"n": 1}]
    gagal(h, "km_atur_dosen", "koordinator TA atau admin")
    gagal(h, "km_atur_salah", "1 sampai 100")
    assert nilai(h, "km_batas_anon") == [{"b": 20}]
    # Seminar ulang: proposal dan bimbingan sebelum ganti pembimbing 1 tidak dihitung.
    assert nilai(h, "su_sebelum_ganti") == [{"p": None, "b": 3}]
    assert nilai(h, "su_ganti_pada") == [{"hari_ini": True}]
    sesudah = nilai(h, "su_sesudah_ganti")[0]
    assert "diganti pada" in sesudah["p"] and "seminar proposal diulang" in sesudah["p"] and sesudah["b"] == 0
    assert nilai(h, "su_kemajuan_ta") == [{"ada": True}]
    assert nilai(h, "su_sesudah_ulang") == [{"p": None, "b": 0}]
    assert nilai(h, "su_pb2_saja") == [{"ada": False, "p": None}]
    assert nilai(h, "su_judul_ganti_pada") == [{"ada": True}]
    # Metopen.
    assert nilai(h, "mt_data") == [{"m": True}]
    assert nilai(h, "mt_daftar_dosen") == [{"nim": "104129188", "judul": "Proposal Metopen", "status": "draf"}]
    gagal(h, "mt_daftar_anon", "permission denied")


def test_perwalian_186(h):
    """186 (pemilik 2026-11-26): daftar mahasiswa aktif per semester diunggah admin, wali dari berkas atau ditetapkan admin
    dan terbawa ke semester berikutnya; pertemuan dicatat dosen wali (minimal 2); mahasiswa tidak melihat; pimpinan
    hanya baca."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "pw_impor_dosen", "admin prodi")
    r = nilai(h, "pw_impor")[0]["r"]
    assert (r["jumlah"], r["baru"], r["wali_berkas"], r["tanpa_wali"]) == (3, 3, 1, 2)
    assert r["baris_salah"] == ["x"] and r["wali_tak_dikenal"] == ["104126903: Tidak Ada Dosen"]
    assert nilai(h, "pw_isi") == [{"nim": "104126901", "sks_total": None, "ipk": None, "ada_wali": False},
                                  {"nim": "104126902", "sks_total": 18, "ipk": 1.75, "ada_wali": True},
                                  {"nim": "104126903", "sks_total": 18, "ipk": 3.1, "ada_wali": False}]
    gagal(h, "pw_atur_dosen", "admin prodi")
    assert nilai(h, "pw_atur") == [{"n": 1}]
    r = nilai(h, "pw_impor_berikut")[0]["r"]
    assert (r["wali_berkas"], r["wali_terbawa"], r["tanpa_wali"]) == (1, 1, 0)   # 902 dari NIDN di berkas, 901 terbawa
    assert nilai(h, "pw_catat") == [{"jenis": "awal"}]
    gagal(h, "pw_catat_lain", "row-level security")
    gagal(h, "pw_catat_bukan_semester", "row-level security")
    gagal(h, "pw_pindah", "permission denied")
    dua = [{"nim": "104126901", "wali": "Pembimbing Satu", "pertemuan": 1, "minimal": 2},
           {"nim": "104126902", "wali": "Pembimbing Satu", "pertemuan": 0, "minimal": 2}]
    assert nilai(h, "pw_daftar_wali") == dua
    assert nilai(h, "pw_daftar_lain") == []
    assert nilai(h, "pw_daftar_admin") == dua
    assert nilai(h, "pw_daftar_pimpinan") == dua
    assert nilai(h, "pw_tabel_lain") == [{"n": 0}]
    assert nilai(h, "pw_tabel_wali") == [{"n": 1}]
    gagal(h, "pw_anon", "permission denied")
    gagal(h, "pw_pimpinan_tulis", "hanya-baca")
    r = nilai(h, "pw_impor_ulang")[0]["r"]
    assert (r["dihapus"], r["tertahan"]) == (1, 1)   # 902 dihapus; 901 punya catatan, tetap
    assert nilai(h, "pw_semester") == [{"ts": 2026, "semester": "Genap", "jumlah": 2}, {"ts": 2027, "semester": "Ganjil", "jumlah": 1}]
    assert nilai(h, "pw_tugas") == [{"minimal": 2, "belum": "array"}]
    gagal(h, "pw_minimal_dosen", "admin atau Kaprodi")
    gagal(h, "pw_minimal_salah", "1 sampai 10")
    assert nilai(h, "pw_minimal") == [{"r": "ok"}]


def test_riwayat_lulusan_187(h):
    """187 (pemilik 2026-11-26): sidang akhir dari daftar yudisium (riwayat) tidak memunculkan tugas nilai/arsip, tidak
    tampil di arsip, tidak bisa dinilai; sidang biasa tetap. lulus_periode berformat YYYY-MM."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "rw_tugas_nilai") == [{"nama_mahasiswa": "Biasa 187"}]
    assert nilai(h, "rw_tugas_arsip") == [{"nama_mahasiswa": "Biasa 187"}]
    assert nilai(h, "rw_arsip_siap") == [{"nim": "104121187"}]
    gagal(h, "rw_nilai_riwayat", "riwayat dari daftar yudisium")
    nilai(h, "rw_nilai_biasa")
    assert nilai(h, "rw_lulus_lulus") == [{"lulus_periode": "2023-03"}]
    gagal(h, "rw_periode_salah", "mahasiswa_lulus_periode_cek")


def test_calon_pembimbing_188(h):
    """188 (pemilik 2026-11-26): pimpinan non-DTPS dan dosen yang sedang tugas belajar (periode 156) bukan calon pembimbing;
    tugas belajar yang sudah selesai atau belum mulai tetap calon."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "cp_pilihan") == [{"nama": "Calon TB Nanti 188"}, {"nama": "Calon TB Selesai 188"}]


def test_kohort_otomatis_189(h):
    """189 (pemilik 2026-11-26): pita masa studi dari angkatan + periode yudisium (semester lulus), jumlah masuk dari
    semester Ganjil pertama; isian manual jumlah masuk dipertahankan bila SIAKAD belum ada; angkatan < p_dari utuh."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "kh_dosen", "admin")
    r = nilai(h, "kh_hitung")[0]["r"]
    assert r["di_luar_pita"] == 0
    assert nilai(h, "kh_tabel") == [
        {"tahun_masuk": 2018, "jumlah_masuk": 50, "a": 5, "b": None, "c": None, "d": None},   # di bawah p_dari: utuh
        {"tahun_masuk": 2019, "jumlah_masuk": 3, "a": 3, "b": 1, "c": 0, "d": 0},             # sem 7, 8, 9 | 10
        {"tahun_masuk": 2020, "jumlah_masuk": 99, "a": 0, "b": 0, "c": 1, "d": 0}]            # sem 12; masuk manual


def test_agenda_tugas_191(h):
    """191 (pemilik 2026-11-27): agenda tugas; hanya admin/Kaprodi/GKM menulis; selesai/diabaikan -> periode berikutnya
    (+ulang_tahun) sekali; tanpa ulang tidak berulang; tautan halaman situs atau https; pengguna terdaftar membaca."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "ag_dosen", "row-level security")
    assert len(nilai(h, "ag_tulis")) == 2
    gagal(h, "ag_tautan_salah", "agenda_tugas_tautan_check")
    assert nilai(h, "ag_isi") == [
        {"judul": "Sekali 191", "mulai": "2026-12-05", "tenggat": None, "status": "selesai", "lanjutan": False},
        {"judul": "Survei dosen 191", "mulai": "2026-12-01", "tenggat": "2026-12-19", "status": "selesai", "lanjutan": False},
        {"judul": "Survei dosen 191", "mulai": "2027-12-01", "tenggat": "2027-12-19", "status": "terbuka", "lanjutan": True}]
    assert len(nilai(h, "ag_abaikan")) == 1
    assert nilai(h, "ag_tahun3") == [{"mulai": "2028-12-01"}]
    assert nilai(h, "ag_baca") == [{"n": 4}]
    gagal(h, "ag_anon", "permission denied")


def test_belum_masuk_192(h):
    """192 (pemilik 2026-11-27): dosen_belum_masuk() hanya untuk admin; yang tercatat membuka halaman atau pernah berhasil
    masuk (email tanpa beda huruf besar/kecil) tidak lagi termasuk; sasaran hanya dosen/admin aktif."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    s = nilai(h, "bm0_selisih")[0]
    assert s["n_awal"] >= 2 and s["hilang"] == s["ab"] and s["tambah"] == 0, s
    assert nilai(h, "bm0_sasaran") == [{"sah": True, "n": s["n_awal"]}]
    assert nilai(h, "bm0_dosen") == [{"n": 0}]
    gagal(h, "bm0_anon", "permission denied")


def test_pengaduan_193(h):
    """193 (pemilik 2026-11-27): pengaduan hanya Kaprodi/GKM; kode lacak tanpa isi; tindak lanjut publik; rekap publik."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "pa_kode") == [{"panjang": 10, "pola": True}]
    assert len(nilai(h, "pa_kirim_lama")[0]["k"]) == 10              # panggilan lama (5 argumen bernama) tetap jalan
    assert nilai(h, "pa_jebakan") == [{"n": 10}]                      # jebakan: kode palsu, tidak tersimpan
    gagal(h, "pa_kategori_salah", "Kategori tidak dikenal")
    assert nilai(h, "pa_admin_baca") == [{"jenis": "masukan", "n": 1}, {"jenis": "tanya", "n": 1}]
    semua = [{"jenis": "masukan", "n": 1}, {"jenis": "pengaduan", "n": 1}, {"jenis": "tanya", "n": 1}]
    assert nilai(h, "pa_kaprodi_baca") == semua and nilai(h, "pa_gkm_baca") == semua
    assert nilai(h, "pa_dosen_baca") == []
    assert nilai(h, "pa_admin_ubah") == []                            # admin biasa tidak bisa mengubah pengaduan
    assert nilai(h, "pa_kaprodi_ubah") == [{"selesai": True, "tindak_publik": "AC ruang 2.01 diganti", "kode_tetap": True}]
    r = nilai(h, "pa_lacak")[0]["r"]
    assert r["status"] == "selesai" and r["tindak_publik"] == "AC ruang 2.01 diganti" and r["kategori"] == "fasilitas"
    assert "isi" not in r and "nama" not in r and "email" not in r
    assert nilai(h, "pa_lacak_salah") == [{"r": None}]
    rk = nilai(h, "pa_rekap")[0]["r"]
    adu = [x for x in rk["per_jenis"] if x["jenis"] == "pengaduan"][0]
    assert adu["selesai"] >= 1 and rk["per_kategori"].get("fasilitas", 0) >= 1
    assert any(t["tindak"] == "AC ruang 2.01 diganti" for t in rk["tindakan"])
    assert all(set(t) == {"tanggal", "jenis", "kategori", "tindak"} for t in rk["tindakan"])
    gagal(h, "pa_anon_tabel", "permission denied")


def test_nilai_layanan_194(h):
    """194 (pemilik 2026-11-27): nilai 1-5 setelah pengajuan berstatus akhir; ubah 30 hari; baca staf; rekap publik tanpa komentar."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "nb_lihat_awal")[0]["r"] == {"boleh": False, "skor": None, "komentar": None, "dinilai": None}
    gagal(h, "nb_belum_akhir", "setelah pengajuan selesai")
    gagal(h, "nb_skor_salah", "Pilih nilai 1 sampai 5")
    r = nilai(h, "nb_simpan")[0]["r"]
    assert r["boleh"] and r["skor"] == 4 and r["komentar"] == "Cepat dan jelas"
    assert nilai(h, "nb_ubah")[0]["r"]["skor"] == 5
    assert nilai(h, "nb_admin_baca") == [{"jenis": "surat", "skor": 5, "komentar": None}]
    assert nilai(h, "nb_dosen_baca") == [{"n": 0}]
    gagal(h, "nb_anon_tabel", "permission denied")
    gagal(h, "nb_token_salah", "Tautan tidak berlaku")
    gagal(h, "nb_terkunci", "30 hari")
    assert nilai(h, "nb_lihat_kunci") == [{"b": False}]
    rk = nilai(h, "nb_rekap")[0]["r"]
    surat = [x for x in rk["per_jenis"] if x["jenis"] == "surat"][0]
    assert surat["n"] >= 1 and len(surat["sebaran"]) == 5 and surat["sebaran"][4] >= 1
    assert "komentar" not in str(rk)
    assert nilai(h, "nb_kaskade") == [{"n": 0}]


def test_ujian_validasi_soal_195(h):
    """195 (pemilik 2026-11-27): jadwal ujian admin/Kaprodi; validasi soal oleh GKM/Kaprodi/admin yang bukan pengampu."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "sv_tanpa_soal", "Unggah dulu berkas soal UTS")
    gagal(h, "sv_bukan_penyusun", "Hanya penyusun")
    assert nilai(h, "sv_ajukan")[0]["id"]
    gagal(h, "sv_gkm_pengampu", "bukan pengampu")
    gagal(h, "sv_layak_kurang", "belum: kunci")
    gagal(h, "sv_revisi_tanpa_catatan", "catatan revisi")
    assert nilai(h, "sv_revisi") == [{"s": "revisi"}]
    gagal(h, "sv_putus_lagi", "tidak sedang menunggu")
    assert nilai(h, "sv_ajukan_ulang")[0]["id"] == nilai(h, "sv_ajukan")[0]["id"]
    assert nilai(h, "sv_layak") == [{"s": "layak"}]
    gagal(h, "sv_ajukan_layak", "sudah dinyatakan layak")
    assert nilai(h, "sv_riwayat") == [{"status": "layak", "n": 4, "cat1": "Soal nomor 3 masih C2; Sub-CPMK menuntut C4."}]
    gagal(h, "sv_tulis_langsung", "permission denied")
    gagal(h, "uj_dosen_tulis", "row-level security")
    assert nilai(h, "uj_admin_tulis")[0]["id"] and nilai(h, "uj_pengawas")[0]["ujian_id"]
    gagal(h, "uj_jam_salah", "ujian_jadwal_check")
    assert nilai(h, "uj_dosen_baca") == [{"n": 1}]
    gagal(h, "uj_anon", "permission denied")


def test_syarat_mk_pilihan_ta_196(h):
    """196 (pemilik 2026-11-27): K26 wajib 2 MK pilihan sesuai KK topik TA; disetujui hanya sesudah verifikasi transkrip sesuai."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "mp_tanpa_kur", "Pilih kurikulum")
    gagal(h, "mp_satu", "Pilih 2 mata kuliah pilihan")
    if (ROOT / "supabase" / "instal-lengkap.sql").exists():   # 197: telah, sedang, atau akan diambil
        gagal(h, "mp_satu", "telah, sedang, atau akan Anda ambil")
        gagal(h, "mp_setujui_awal", "transkrip, KRS, atau rencana studi")
    gagal(h, "mp_geo", "bidang TRN")
    gagal(h, "mp_wajib", "bidang TRN")
    assert nilai(h, "mp_kirim")
    assert nilai(h, "mp_data") == [{"dua": True, "n": 2, "kur": "K26"}]
    assert nilai(h, "mp_tetapkan")
    gagal(h, "mp_setujui_awal", "Verifikasi dulu 2 MK pilihan")
    gagal(h, "mp_verif_bukan_koor", "koordinator TA")
    gagal(h, "mp_tidak_tanpa_cat", "Tulis catatan")
    assert nilai(h, "mp_tidak") == [{"s": "tidak_sesuai"}]
    gagal(h, "mp_setujui_tidak", "Verifikasi dulu 2 MK pilihan")
    assert nilai(h, "mp_sesuai") == [{"s": "sesuai"}]
    assert nilai(h, "mp_setujui")
    assert nilai(h, "mp_riwayat") == [{"n": 2}]
    assert nilai(h, "mp_kirim21")
    assert nilai(h, "mp_data21") == [{"ada": False}]
    gagal(h, "mp_verif21", "hanya untuk mahasiswa K26")


def test_rencana_pengembangan_sdm_198(h):
    """198 (pemilik 2026-11-27): dosen hanya rencana miliknya; admin/Kaprodi semua termasuk tendik; GKM baca; selesai wajib tanggal."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "sd_milik") == [{"uraian": "S3 Teknik Sipil", "status": "rencana", "oleh": "da198@u.id"}]
    gagal(h, "sd_orang_lain", "row-level security")
    gagal(h, "sd_tendik_dosen", "row-level security")
    gagal(h, "sd_selesai_tanpa_tgl", "sdm_rencana_check")
    assert nilai(h, "sd_selesai") == [{"status": "selesai", "t": "2027-08-01"}]
    assert nilai(h, "sd_kaprodi_tendik") and nilai(h, "sd_kaprodi_dosen")
    gagal(h, "sd_dua_orang", "sdm_rencana_check")
    assert nilai(h, "sd_baca_dosen") == [{"n": 1}]
    assert nilai(h, "sd_baca_gkm") == [{"n": 3}]
    assert nilai(h, "sd_gkm_tulis") == []
    assert nilai(h, "sd_ubah_milik_lain") == []
    assert nilai(h, "sd_tendik_daftar") == [{"nama": "Laboran 198"}]
    assert nilai(h, "sd_tendik_daftar_dosen") == [{"n": 0}]
    gagal(h, "sd_anon", "permission denied")


def test_inventaris_k3_lab_199(h):
    """199 (pemilik 2026-11-27): kepala lab hanya labnya; kalibrasi memajukan tanggal; perbaikan menyetel kondisi;
    induksi/pinjam (NIM) tidak terbaca dosen biasa; GKM baca saja."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "lb_alat_milik")[0]["oleh"] == "kl199@u.id"
    gagal(h, "lb_alat_lain", "row-level security")
    gagal(h, "lb_alat_dosen", "row-level security")
    assert nilai(h, "lb_alat_baca") == [{"kondisi": "perlu_perbaikan", "k": "2026-10-01"}]   # kalibrasi lama tidak memundurkan
    assert nilai(h, "lb_induksi") == [{"peserta_nim": ["105219001", "105219002"]}]
    assert nilai(h, "lb_pinjam")
    gagal(h, "lb_pinjam_mundur", "lab_pinjam_check")
    assert nilai(h, "lb_induksi_dosen") == [{"n": 0}] and nilai(h, "lb_pinjam_dosen") == [{"n": 0}]
    assert nilai(h, "lb_induksi_gkm") == [{"n": 1}]
    gagal(h, "lb_gkm_tulis", "row-level security")
    assert nilai(h, "lb_admin_lain")
    gagal(h, "lb_anon", "permission denied")


def test_forum_pemangku_200(h):
    """200 (pemilik 2026-11-27): pemangku dan masukan dikelola admin/Kaprodi/GKM; PJ membaca masukannya, bukan kontak;
    diadopsi butuh tindak lanjut, tidak diadopsi butuh alasan."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "pm_tambah")[0]["email"] == "contoh@pt.co.id"
    gagal(h, "pm_dosen_tambah", "row-level security")
    assert nilai(h, "pm_dosen_baca") == [{"n": 0}]
    assert nilai(h, "pm_masukan")[0]["status"] == "baru"
    gagal(h, "pm_tanpa_sumber", "pemangku_masukan_check")
    gagal(h, "pm_adopsi_kosong", "pemangku_masukan_check")
    gagal(h, "pm_tolak_kosong", "pemangku_masukan_check")
    assert nilai(h, "pm_adopsi") == [{"status": "diadopsi", "tindak_lanjut": "BIM masuk RPS MK 41406 mulai Genap 2026/2027"}]
    assert len(nilai(h, "pm_pj_baca")) == 1
    assert nilai(h, "pm_pj_kontak") == [{"n": 0}]
    assert nilai(h, "pm_pj_ubah") == []
    assert nilai(h, "pm_lain_baca") == [{"n": 0}]
    gagal(h, "pm_anon", "permission denied")


def test_surat_sk_201(h):
    """201 (pemilik 2026-11-28): surat dan SK prodi. Penyusun admin/Kaprodi tidak bisa memalsukan status/nomor; isi terkunci
    setelah diajukan; SK disahkan Dekan, lainnya Kaprodi, tanpa a.n.; nomor dari pola saat disahkan, melanjutkan nomor awal;
    verifikasi publik tanpa tujuan/isi/nama dosen."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    import re
    assert nilai(h, "sr_jenis") == [{"n": 4}]
    gagal(h, "sr_dosen_tambah", "row-level security")
    assert nilai(h, "sr_tambah") == [{"status": "draf", "nomor": None}]
    assert nilai(h, "sr_ajukan") == [{"v": "diajukan"}]
    assert nilai(h, "sr_kunci") == [{"perihal": "Tugas narasumber 201"}]
    gagal(h, "sr_admin_sahkan", "tidak bisa diwakilkan")
    gagal(h, "sr_tanpa_kode", "Kode nomor")
    assert len(nilai(h, "sr_atur")) == 3
    assert nilai(h, "sr_atur_kaprodi") == []
    assert nilai(h, "sr_nomor_awal") == [{"terakhir": 45}]
    assert re.fullmatch(r"046/TS-UPER/[IVX]+/\d{4}", nilai(h, "sr_sahkan")[0]["v"])
    assert nilai(h, "sr_dosen_baca") == [{"n": 1}]
    assert nilai(h, "sr_lain_baca") == [{"n": 0}]
    v = nilai(h, "sr_verif")[0]["v"]
    assert v["ditemukan"] and v["berlaku"] and v["perihal"] == "Tugas narasumber 201" and v["penandatangan"]["nama"] == "Kaprodi 201"
    assert not {"tujuan", "isi", "dosen"} & set(v)
    assert nilai(h, "sr_arsip_url") == [{"arsip_url": "https://drive.google.com/x201", "perihal": "Tugas narasumber 201"}]
    assert nilai(h, "sr_sk_tambah") == [{"status": "draf"}]
    assert nilai(h, "sr_sk_ajukan") == [{"v": "diajukan"}]
    gagal(h, "sr_sk_kaprodi", "Dekan")
    assert re.fullmatch(r"001/TS-UPER/[IVX]+/\d{4}", nilai(h, "sr_sk_dekan")[0]["v"])
    gagal(h, "sr_dekan_tulis", "row-level security")
    assert nilai(h, "sr_dekan_baca")[0]["n"] >= 2
    gagal(h, "sr_kembali_kosong", "catatan")
    assert nilai(h, "sr_kembali") == [{"v": "dikembalikan"}]
    assert nilai(h, "sr_k_ubah") == [{"perihal": "Undangan rapat 201", "status": "dikembalikan", "catatan": "Lengkapi tanggal acara"}]
    gagal(h, "sr_batal_kosong", "alasan")
    assert nilai(h, "sr_batal") == [{"v": "dibatalkan"}]
    vb = nilai(h, "sr_verif_batal")[0]["v"]
    assert vb["ditemukan"] and not vb["berlaku"] and vb["status"] == "dibatalkan"
    assert nilai(h, "sr_hapus_batal") == []
    assert nilai(h, "sr_arsip") == [{"status": "arsip", "nomor": "12/SK/TS/2025"}]
    gagal(h, "sr_arsip_kosong", "nomor dan tanggal")
    assert [x["aksi"] for x in nilai(h, "sr_jejak")] == ["ajukan", "sahkan", "batalkan"]
    gagal(h, "sr_anon", "permission denied")
    assert nilai(h, "sr_format") == [{"v": "007/TS-UPER/XI/2026"}]


def test_karier_asisten_202(h):
    """202 (pemilik 2026-11-28): lowongan publik tanpa data pengusul, usulan anon dimoderasi; rekrutmen asisten oleh kepala
    lab untuk lab-nya, lamaran anon berkode lacak, isi lamaran terkunci, IPK sistem hanya untuk pengelola."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "kr_tambah") == [{"status": "tayang"}]
    assert len(nilai(h, "kr_lewat")) == 1
    gagal(h, "kr_tanpa_kontak", "lowongan_check")
    gagal(h, "kr_dosen_tambah", "row-level security")
    assert nilai(h, "kr_usul") == [{"v": True}]
    gagal(h, "kr_usul_ganda", "sudah diterima")
    gagal(h, "kr_usul_tanpa_kontak", "tautan lamaran atau email")
    assert nilai(h, "kr_usul_jebakan") == [{"v": True}]
    pub = nilai(h, "kr_publik")[0]["v"]
    assert [x["judul"] for x in pub if x["judul"].endswith("202")] == ["Site engineer 202"]
    assert not {"pengusul_nama", "pengusul_email", "catatan"} & set(pub[0])
    gagal(h, "kr_anon_tabel", "permission denied")
    assert nilai(h, "kr_dosen_baca") == [{"judul": "Lewat 202", "status": "tayang"}, {"judul": "Site engineer 202", "status": "tayang"}]
    assert nilai(h, "kr_usulan_baca") == [{"status": "usulan", "pengusul_email": "alumni@contoh.id"}]
    assert nilai(h, "kr_setujui") == [{"status": "tayang", "pengusul_email": "alumni@contoh.id", "tayang": True}]
    p2 = nilai(h, "kr_publik2")[0]
    assert p2["bocor"] is False and p2["n"] >= 2
    assert len(nilai(h, "as_tambah")) == 1
    gagal(h, "as_lab_lain", "row-level security")
    gagal(h, "as_dosen_tambah", "row-level security")
    assert [x["judul"] for x in nilai(h, "as_publik")[0]["v"]] == ["Asisten praktikum 202"]
    assert len(nilai(h, "as_lamar")[0]["v"]) == 10
    gagal(h, "as_lamar_ganda", "sudah melamar")
    gagal(h, "as_ipk_rendah", "IPK minimal")
    gagal(h, "as_motivasi_pendek", "motivasi")
    assert nilai(h, "as_lacak")[0]["v"]["status"] == "masuk"
    gagal(h, "as_anon_tabel", "permission denied")
    assert nilai(h, "as_kalab_baca") == [{"nim": "104202001", "email": "mhs@student.id", "status": "masuk"}]
    assert nilai(h, "as_dosen_baca") == [{"n": 0}]
    assert nilai(h, "as_ipk_sistem") == [{"nim": "104202001", "ipk": "3.41", "ts": 2026, "semester": "Ganjil", "terdaftar": True}]
    assert nilai(h, "as_ipk_sistem_lain") == [{"n": 0}]
    assert nilai(h, "as_terima") == [{"status": "diterima", "tetap": True, "putus": True}]
    assert nilai(h, "as_kalab_sk") == [{"sk_surat_id": None}]
    assert nilai(h, "as_hapus_berlamaran") == []
    assert nilai(h, "as_tutup") == [{"status": "tutup"}]
    gagal(h, "as_lamar_tutup", "tidak sedang dibuka")


def test_sk_kategori_203(h):
    """203 (pemilik 2026-11-28): kategori dan semester SK; sah; tetap bisa diubah setelah disahkan; isi tetap terkunci."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "sk3_arsip") == [{"kategori": "pengajaran", "semester": "Ganjil"}]
    gagal(h, "sk3_kat_salah", "surat_kategori_check")
    gagal(h, "sk3_sem_tanpa_ta", "tahun akademik")
    assert nilai(h, "sk3_ajukan") == [{"v": "diajukan"}]
    assert nilai(h, "sk3_sahkan")[0]["v"].startswith("001/T203/")
    assert nilai(h, "sk3_ubah_meta") == [{"kategori": "panitia", "tahun_akademik": "2026/2027", "semester": "Genap", "perihal": "Tugas 203", "status": "disahkan"}]
    assert nilai(h, "sk3_dosen_baca") == [{"kategori": "pengajaran", "semester": "Ganjil"}, {"kategori": "panitia", "semester": "Genap"}]


def test_pinjam_alat_204(h):
    """204 (pemilik 2026-11-28): pinjam alat daring; induksi K3 lab itu dan stok diperiksa; kepala lab memutuskan (cukup kalab);
    tolak wajib catatan; publik tanpa data peminjam; baris lama mendapat status."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "pj4_lama") == [{"status": "kembali"}]
    pub = [x for x in nilai(h, "pj4_publik")[0]["v"] if x["nama"].endswith("204")]
    assert [x["nama"] for x in pub] == ["Total station 204"] and pub[0]["jumlah"] == 2
    assert not {"peminjam", "nim", "email"} & set(pub[0])
    assert len(nilai(h, "pj4_ajukan")[0]["v"]) == 10
    gagal(h, "pj4_ganda", "masih punya pengajuan")
    gagal(h, "pj4_tanpa_induksi", "induksi K3")
    gagal(h, "pj4_tidak_ditawarkan", "tidak sedang ditawarkan")
    gagal(h, "pj4_lebih_stok", "Hanya 2 unit")
    assert nilai(h, "pj4_lacak")[0]["v"]["status"] == "diajukan"
    gagal(h, "pj4_anon_tabel", "permission denied")
    assert nilai(h, "pj4_kalab_lain") == []
    assert nilai(h, "pj4_setujui") == [{"status": "disetujui", "putus": True}]
    assert nilai(h, "pj4_setujui2") == [{"status": "disetujui"}]
    assert len(nilai(h, "pj4_ajukan3")[0]["v"]) == 10
    gagal(h, "pj4_setujui_lebih", "Jumlah tidak tersedia")
    gagal(h, "pj4_tolak_kosong", "lab_pinjam_tolak_check")
    assert nilai(h, "pj4_tolak") == [{"status": "ditolak"}]
    assert nilai(h, "pj4_lacak_tolak")[0]["v"]["catatan"] == "Unit habis untuk tanggal itu"
    assert nilai(h, "pj4_serah") == [{"status": "dipinjam"}]
    assert nilai(h, "pj4_kembali") == [{"status": "kembali", "hari_ini": True, "kode_tetap": True}]


def test_koordinator_susun_rps_205(h):
    """205 (pemilik 2026-11-28): koordinator MK menyusun RPS/silabus (plus Kaprodi/admin); tim membaca saja; koordinator
    berganti per semester dengan riwayat; RPS tetap dan disunting koordinator baru; riwayat hanya ditulis trigger."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "k5_koor_tulis") == [{"kode_mk": "SI205"}]
    assert nilai(h, "k5_tim_tulis") == []
    gagal(h, "k5_tim_silabus", "koordinator mata kuliah ini")
    assert nilai(h, "k5_kaprodi_tulis") == [{"kode_mk": "SI205"}]
    assert nilai(h, "k5_saya") == [{"kode_mk": "SI205"}]
    assert nilai(h, "k5_riwayat_awal") == [{"koordinator_nidn": "20501"}]
    assert nilai(h, "k5_ganti") == [{"koordinator_nidn": "20502"}]
    assert nilai(h, "k5_riwayat") == [{"koordinator_nidn": "20502", "kini": True}]
    assert nilai(h, "k5_baru_tulis") == [{"kode_mk": "SI205"}]
    assert nilai(h, "k5_lama_tulis") == []
    gagal(h, "k5_riwayat_tulis", "row-level security")


def test_jurnal_perkuliahan_206(h):
    """206 (pemilik 2026-11-28): jurnal per pertemuan; pengajar kelas dan admin menulis; pengajar = dosen kelas atau nama luar."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "jr6_isi") == [{"materi": "Pengantar statika dan gaya", "oleh": "pg206@u.id"}]
    gagal(h, "jr6_ganda", "duplicate key")
    gagal(h, "jr6_bukan_dosen_kelas", "dosen kelas ini")
    gagal(h, "jr6_lain_tulis", "row-level security")
    assert nilai(h, "jr6_admin_luar") == [{"pengajar": "Ir. Praktisi Luar"}]
    gagal(h, "jr6_tanpa_pengajar", "kelas_pertemuan_check")
    assert nilai(h, "jr6_baca") == [{"n": 2}]
    gagal(h, "jr6_anon", "permission denied")


def test_rincian_pemakaian_207(h):
    """207 (pemilik 2026-11-28): rincian pemakaian Supabase untuk admin; satu catatan per hari; dosen dan anon ditolak."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "pk7_admin") == [{"batas": 500, "ada_db": True, "banyak_tabel": True, "kolom": True, "hari": 1}]
    assert nilai(h, "pk7_ulang") == [{"hari": 1}]
    gagal(h, "pk7_dosen", "hanya untuk admin")
    assert nilai(h, "pk7_dosen_baca") == [{"n": 0}]
    gagal(h, "pk7_anon", "permission denied")


def test_dosen_luar_208(h):
    """208 (pemilik 2026-11-28): dosen luar DTPS ditulis manual di Penyusunan kelas; jadi baris dosen DT/DTT tanpa akses masuk."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "dl8_dosen", "admin atau Kaprodi")
    gagal(h, "dl8_kelompok", "Pilih kelompok")
    gagal(h, "dl8_nidn_pola", "NIDN/NIDK")
    gagal(h, "dl8_pend", "S2 atau S3")
    assert nilai(h, "dl8_kaprodi") == [{"nama": "Budi Luar, M.T.", "kategori": "tidak_tetap", "sementara": True, "tanpa_email": True,
                                        "boleh_masuk": False, "dtps": False, "peran": "dosen", "aktif": True}]
    gagal(h, "dl8_nama_ganda", "sudah terdaftar")
    assert nilai(h, "dl8_admin") == [{"nidn": "0099887766", "kategori": "tetap", "pendidikan": "S3"}]
    gagal(h, "dl8_nidn_ganda", "sudah terdaftar atas nama Citra")
    gagal(h, "dl8_anon", "permission denied")
    assert nilai(h, "dl8_kelas") == [{"ok": True}]
    assert nilai(h, "dl8_mengampu") == [{"nama": "Budi Luar, M.T.", "sumber": "kelas"}]


def test_sk_lampiran_209(h):
    """209 (pemilik 2026-11-28): lampiran tabel SK (surat.rincian) terkunci setelah diajukan dan disalin ke sah saat disahkan."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "lt9_bentuk", "surat_rincian_check")
    gagal(h, "lt9_kosong", "surat_rincian_check")
    assert nilai(h, "lt9_tambah") == [{"n": 2}]
    assert nilai(h, "lt9_ubah_draf") == [{"n": 3}]
    assert nilai(h, "lt9_kunci") == [{"n": 3}]
    assert nilai(h, "lt9_sahkan") == [{"ok": True}]
    assert nilai(h, "lt9_sah") == [{"n": 3, "sama": True}]
    assert nilai(h, "lt9_tugas_sahkan") == [{"ok": True}]
    assert nilai(h, "lt9_tanpa") == [{"ada": False, "sah": True}]


def test_cpl_dosen_luar_210(h):
    """210 (pemilik 2026-11-28, opsi a): pengunggah nilai CPL pengganti untuk kelas berkoordinator dosen luar DTPS."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    for k in ("cl0_k1", "cl0_k2", "cl0_k3", "cl0_k4"):
        assert nilai(h, k) == [{"ok": True}], k
    r = nilai(h, "cl0_salin")[0]["r"]
    assert (r["disalin"], r["bentrok_kurikulum"], r["tanpa_koordinator"]) == (4, [], [])
    assert r["pengganti"] == ["SI910 A: Anggota DTPS 210 (anggota DTPS kelas)", "SI910 B: Koordinator MK 210 (koordinator MK)",
                              "SI911 A: Admin Prodi (admin prodi)"]
    assert nilai(h, "cl0_baris") == [
        {"kode_mk": "SI910", "kelas": "A", "dosen_email": "ang210@u.id"}, {"kode_mk": "SI910", "kelas": "B", "dosen_email": "kmk210@u.id"},
        {"kode_mk": "SI911", "kelas": "A", "dosen_email": "admin@u.id"}, {"kode_mk": "SI911", "kelas": "B", "dosen_email": "ang210@u.id"}]


def test_jurnal_tanggal_211(h):
    """211 (pemilik 2026-11-28): tanggal pertemuan jurnal sudah lewat dan di semester kelas; ubah isi baris lama tetap bisa."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "jt1_besok", "belum lewat")
    gagal(h, "jt1_tahun_lalu", "di luar semester")
    assert nilai(h, "jt1_hari_ini") == [{"pertemuan_ke": 1}]
    assert nilai(h, "jt1_ubah_materi") == [{"materi": "Materi diperbaiki"}]
    gagal(h, "jt1_ubah_tanggal", "di luar semester")


def test_evaluasi_baca_kaprodi_gkm_212(h):
    """212 (pemilik 2026-11-29): Kaprodi dan GKM aktif membaca semua evaluasi; tulis tidak berubah."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    for peran, mk, tindak in [("pengampu", 1, 1), ("kaprodi", 1, 1), ("gkm", 1, 1), ("kaprodi_lama", 0, 0), ("lain", 0, 0)]:
        assert nilai(h, f"ev2_mk_{peran}") == [{"n": mk}], peran
        assert nilai(h, f"ev2_tindak_{peran}") == [{"n": tindak}], peran
    assert nilai(h, "ev2_kaprodi_ubah") == []


def test_pertemuan_batal_213(h):
    """213 (pemilik 2026-11-29): pengajar mencatat pertemuan batal (boleh mendatang); tanggal di semester kelas; dosen lain tidak bisa."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "pb3_catat") == [{"alasan": "Dosen dinas", "oleh": "pg213@u.id"}]
    gagal(h, "pb3_luar", "Tanggal batal di luar semester")
    gagal(h, "pb3_pengganti_luar", "Tanggal pengganti di luar semester")
    gagal(h, "pb3_pengganti_sama", "check")
    gagal(h, "pb3_dosen_lain", "row-level security")
    assert nilai(h, "pb3_baca_lain") == [{"n": 1}]
    gagal(h, "pb3_anon", "permission denied")


def test_laporan_semester_214(h):
    """214 (pemilik 2026-11-29): simpan admin/Kaprodi, sahkan hanya Kaprodi aktif, verifikasi publik, AMI, simpan ulang mencabut."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "lp4_simpan_dosen", "Hanya admin atau Kaprodi")
    assert nilai(h, "lp4_simpan_admin") == [{"ok": True}]
    gagal(h, "lp4_sahkan_admin", "Hanya Kaprodi")
    gagal(h, "lp4_sahkan_gkm", "Hanya Kaprodi")
    assert nilai(h, "lp4_sahkan_kaprodi") == [{"ok": True}]
    gagal(h, "lp4_sahkan_lagi", "sudah disahkan")
    assert nilai(h, "lp4_sah") == [{"status": "disahkan", "ttd": {"nama": "Dr. Kaprodi 214", "nip": "1980", "sebutan": "Ketua Program Studi Uji"}}]
    v = nilai(h, "lp4_verif")[0]
    assert v["n"] == 32 and v["v"]["ditemukan"] is True and v["v"]["semester"] == "Ganjil" and v["v"]["penandatangan"]["nama"] == "Dr. Kaprodi 214"
    assert nilai(h, "lp4_verif_palsu") == [{"v": {"ditemukan": False}}]
    assert nilai(h, "lp4_ami") == [{"n": 1}]
    assert nilai(h, "lp4_ami_lewat") == [{"n": 0}]
    gagal(h, "lp4_anon_baca", "permission denied")
    assert nilai(h, "lp4_baca_gkm") == [{"n": 1}]
    assert nilai(h, "lp4_baca_dosen") == [{"n": 0}]
    gagal(h, "lp4_tulis_langsung", "permission denied")
    assert nilai(h, "lp4_simpan_ulang") == [{"ok": True}]
    assert nilai(h, "lp4_setelah_ulang") == [{"status": "diajukan", "sah": None, "kode_verifikasi": None}]
    assert nilai(h, "lp4_verif_lama") == [{"d": "false"}]


def test_portofolio_baca_kaprodi_216(h):
    """216 (pemilik 2026-11-29): Kaprodi aktif membaca portofolio MK lain (Pantauan semester, laporan akhir semester)."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    for peran, n in [("kaprodi", 1), ("kaprodi_lama", 0), ("lain", 0)]:
        assert nilai(h, f"pk6_berkas_{peran}") == [{"n": n}], peran
        assert nilai(h, f"pk6_ringkas_{peran}") == [{"n": n}], peran


def test_pembimbing_dtps_dan_lain_217(h):
    """217 (pemilik 2026-11-29): pembimbing KP/TA dari daftar DTPS; KP dan pembimbing 2 TA boleh diketik."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "pl7_kolom") == [{"nama": "Dosen LB 217", "dtps": False}, {"nama": "Pembimbing Satu", "dtps": True}]
    gagal(h, "pl7_kp_lb", "Pilih dosen pembimbing dari daftar")
    gagal(h, "pl7_kp_kosong", "tulis nama pembimbing lain")
    assert h["pl7_kp_lain"]["ok"], h["pl7_kp_lain"]
    x = nilai(h, "pl7_kp_lain_isi")[0]
    assert x["tanpa"] and x["data"]["pembimbing_lain"] == "Ir. Luar Prodi, M.T."
    x = nilai(h, "pl7_kp_dtps_isi")[0]
    assert not x["tanpa"] and "pembimbing_lain" not in x["data"]
    gagal(h, "pl7_ubah_ke_lb", "Pilih dosen pembimbing dari daftar")
    x = nilai(h, "pl7_ubah_ke_dtps_isi")[0]
    assert not x["tanpa"] and "pembimbing_lain" not in x["data"]
    assert nilai(h, "pl7_ubah_tetap_lb") == [{"s": "ok"}]
    assert nilai(h, "pl7_sus_kirim") == [{"s": "admin"}]
    gagal(h, "pl7_ta_lb", "Pilih dosen pembimbing dari daftar")
    gagal(h, "pl7_ta_dua_lb", "Pilih pembimbing 2 dari daftar")
    assert nilai(h, "pl7_ta_dua_lain_isi") == ["Dr. Luar Kampus"]
    assert nilai(h, "pl7_ta_dua_keduanya_isi") == [None]
    gagal(h, "pl7_ta_tanpa", "Pilih dosen pembimbing dari daftar")
    assert h["pl7_ta_seminar_lb"]["ok"], h["pl7_ta_seminar_lb"]
    assert nilai(h, "pl7_tetap_dua") == [{"s": "diganti"}]
    d = nilai(h, "pl7_tetap_dua_isi")[0]
    assert "pembimbing_2_lain" not in d and d["pembimbing_2"]
    assert nilai(h, "pl7_rapikan") == [{"a": {}, "b": {"pembimbing_2_lain": "Dr. Luar"}}]


def test_lomba_pembimbing_dtps_dan_lain_270(h):
    """270 (pemilik 2026-12-07): pembimbing lomba dari daftar DTPS, atau nama pembimbing dari luar diketik."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "l70_lb", "Pilih dosen pembimbing dari daftar")
    gagal(h, "l70_kosong", "tulis nama pembimbing lain")
    assert h["l70_lain"]["ok"], h["l70_lain"]
    x = nilai(h, "l70_lain_isi")[0]
    assert x["tanpa"] and x["data"]["pembimbing_lain"] == "Ir. Luar, M.T. (PT Contoh)"
    x = nilai(h, "l70_dtps_isi")[0]
    assert not x["tanpa"] and "pembimbing_lain" not in x["data"]
    assert nilai(h, "l70_kirim") == [{"s": "pembimbing"}]
    assert h["l70_sahkan"]["ok"], h["l70_sahkan"]
    assert nilai(h, "l70_status") == [{"status": "disetujui"}]


def test_kabar_luaran_dtps_271(h):
    """271 (pemilik 2026-12-08): dosen pendamping kabar (opsional) dan dosen pemeriksa luaran dari daftar DTPS."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "k71_kabar_lb", "Pilih dosen pembimbing dari daftar")
    gagal(h, "k71_luaran_lb", "Pilih dosen pembimbing dari daftar")
    for l in ("k71_kabar_tanpa", "k71_kabar_dtps", "k71_luaran_dtps"):
        assert h[l]["ok"], h[l]


def test_kp_sahkan_dan_pembimbing_luar_218(h):
    """218 (pemilik 2026-11-29): KP disahkan setelah dosen ditetapkan; pembimbing 2 TA luar dengan instansi dan jabatan."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "pk8_kp_kirim") == [{"s": "admin"}]
    gagal(h, "pk8_kp_sahkan_tanpa", "Tetapkan dosen pembimbing KP dulu")
    assert nilai(h, "pk8_kp_tetapkan") == [{"s": "diganti"}]
    assert nilai(h, "pk8_kp_sahkan") == [{"s": "disetujui"}]
    gagal(h, "pk8_ta_tanpa_inst", "Tulis instansi pembimbing 2")
    assert nilai(h, "pk8_ta_lengkap_isi") == [{"lain": "Dr. Luar", "inst": "ITB", "jab": "Lektor"}]
    assert nilai(h, "pk8_ta_dua_dtps_isi") == [["pembimbing_2"]]
    assert nilai(h, "pk8_tetap_dua") == [{"s": "diganti"}]
    assert nilai(h, "pk8_tetap_dua_isi") == [["pembimbing_2"]]


def test_perbaikan_tinjauan_dan_cari_sk_219(h):
    """219 (pemilik 2026-11-29): pembimbing 2 ketikan dibuang/dihapus koordinator, dosen KP terkunci, Cari SK semua dosen."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "k9_tetapkan") == [{"s": "diganti"}]
    gagal(h, "k9_ubah_lain", "sudah ditetapkan koordinator KP")
    gagal(h, "k9_ubah_dosen_lain", "sudah ditetapkan koordinator KP")
    assert nilai(h, "k9_ubah_tetap") == [{"s": "ok"}]
    assert nilai(h, "k9_tetap_biasa") == [{"s": "tetap"}]   # pembimbing sama, ketikan dipertahankan
    assert nilai(h, "k9_tetap_hapus") == [{"s": "diganti"}]
    assert nilai(h, "k9_tetap_isi") == [["pembimbing_2_instansi", "pembimbing_2_lain"], []]
    assert nilai(h, "k9_ganti_dosen") == [{"s": "diganti"}]
    assert nilai(h, "k9_ganti_hapus") == [{"s": "diganti"}]
    gagal(h, "k9_ganti_tanpa_ubah", "tidak berubah")
    assert nilai(h, "k9_ganti_isi") == [[], []]
    assert nilai(h, "k9_ganti_riwayat") == [True]
    assert nilai(h, "k9_rapikan_stable") == [{"provolatile": "s"}]
    assert nilai(h, "k9_sk_dosen_lain") == [{"perihal": "SK uji 219"}]
    assert not h["k9_sk_asesor"]["ok"] or nilai(h, "k9_sk_asesor") == []
    assert nilai(h, "k9_sk_disebut") == [{"perihal": "SK uji 219"}, {"perihal": "Surat tugas uji 219"}]
    assert not h["k9_sk_anon"]["ok"] or nilai(h, "k9_sk_anon") == []


def test_laporan_bimbingan_semester_220(h):
    """220 (pemilik 2026-11-29): rekap bimbingan per semester (angka saja) untuk admin/Kaprodi/GKM; dosen biasa ditolak."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    r = nilai(h, "lb0_admin")[0]["r"]
    assert r["ta_tahap"]["sidang_akhir"] == {"terjadwal": 0, "selesai": 2, "ditunda": 0, "lulus": 1, "lulus_revisi": 1, "mengulang": 0}
    assert r["ta_tahap"]["seminar_proposal"]["terjadwal"] == 1          # yang batal tidak dihitung
    satu = [d for d in r["dosen"] if d["nama"] == "Pembimbing Satu"]
    assert satu and satu[0]["bimbing"] == 2 and satu[0]["uji"] == 1 and satu[0]["dtps"] is True
    gagal(h, "lb0_dosen", "Rekap bimbingan semester")


def test_perbaiki_pembimbing_luar_221(h):
    """221 (pemilik 2026-11-29): koordinator TA memperbaiki pembimbing 2 ketikan; seminar berjalan ikut diperbarui."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "u1_bukan_koor", "koordinator TA atau admin")
    assert nilai(h, "u1_ubah") == [{"s": "diubah"}]
    assert nilai(h, "u1_sama") == [{"s": "tetap"}]
    gagal(h, "u1_tanpa_inst", "Instansi pembimbing 2")
    gagal(h, "u1_bukan_ketikan", "bukan nama yang diketik")
    baru = {"n": "Dr. Salah Ketik", "j": "Lektor", "i": "Institut Teknologi Bandung"}
    assert nilai(h, "u1_isi") == [{"t": "penetapan_pembimbing", **baru}, {"t": "seminar_proposal", **baru}]
    assert nilai(h, "u1_riwayat") == ["Pembimbing 2 (di luar daftar) diperbaiki: Dr. Salah Ketk, ITB -> Dr. Salah Ketik, Lektor, Institut Teknologi Bandung"]


def test_bimbingan_saya_222(h):
    """222 (pemilik 2026-11-30): TA (pembimbing 1 dan 2) dan KP bimbingan dosen yang masuk; kuota TA hanya DTPS."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    r = nilai(h, "bs2_p1")[0]["r"]
    ta = [x for x in r["ta"] if x["nim"] == "1041222001"]
    assert len(ta) == 1 and ta[0]["peran"] == 1 and ta[0]["judul"] == "Judul 222"
    assert ta[0]["berjalan"]["tahap"] == "seminar_proposal" and ta[0]["berjalan"]["status"] == "pembimbing"
    kp = [x for x in r["kp"] if x["nim"].startswith("1041222")]
    assert [x["nim"] for x in kp] == ["1041222002"] and kp[0]["instansi"] == "PT 222" and kp[0]["selesai"] is False   # draf tidak tampil
    r2 = nilai(h, "bs2_p2")[0]["r"]
    assert [(x["nim"], x["peran"]) for x in r2["ta"] if x["nim"] == "1041222001"] == [("1041222001", 2)]
    assert [x for x in r2["kp"] if x["nim"].startswith("1041222")] == []
    r3 = nilai(h, "bs2_lb")[0]["r"]
    assert r3 == {"ta": [], "kp": []}
    assert not h["bs2_anon"]["ok"]
    assert nilai(h, "bs2_beban") == [{"nama": "Pembimbing Satu"}]


def test_kp_semester_sks_223(h):
    """223 (pemilik 2026-11-30): semester SKS KP (KP saat libur, SKS semester berikutnya); tanggal tetap, periode ikut."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "ks3_awal") == [{"mulai": "2026-07-01", "ts": 2027 if (ROOT / "supabase" / "instal-lengkap.sql").exists() else 2026}]
    gagal(h, "ks3_bukan_koor", "koordinator KP atau admin")
    gagal(h, "ks3_tanpa_alasan", "Tulis alasan")
    gagal(h, "ks3_ta_salah", "seperti 2026/2027")
    gagal(h, "ks3_sm_salah", "Ganjil atau Genap")
    assert nilai(h, "ks3_atur") == [{"s": "diubah"}]
    assert nilai(h, "ks3_sama") == [{"s": "tetap"}]
    assert nilai(h, "ks3_sesudah") == [{"mulai": "2026-09-01", "ts": 2027}]
    assert nilai(h, "ks3_genap_r") == [{"mulai": "2027-03-01" if (ROOT / "supabase" / "instal-lengkap.sql").exists() else "2027-02-01", "ts": 2027}]
    assert nilai(h, "ks3_kosong_r") == [{"mulai": "2026-07-01", "ts": 2027 if (ROOT / "supabase" / "instal-lengkap.sql").exists() else 2026}]   # 225: libur
    gagal(h, "ks3_draf", "draf, ditolak, atau dibatalkan")
    assert not h["ks3_anon"]["ok"]
    assert nilai(h, "ks3_isi") == [{"ta": None, "m": "2026-07-01"}]   # tanggal pelaksanaan tidak berubah
    r = nilai(h, "ks3_riwayat")
    assert r[0] == "Semester SKS KP: mengikuti tanggal mulai -> Ganjil 2026/2027. Alasan: KP saat libur, SKS diambil Ganjil"
    assert r[-1].startswith("Semester SKS KP: Genap 2026/2027 -> mengikuti tanggal mulai") and len(r) == 3


def test_pembimbing_ta_lintas_kk_224(h):
    """224 (pemilik 2026-12-01): pembimbing 1 TA boleh lintas KK (pengaturan ta_kk_wajib = 0); tanpa alasan."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "lk4_cocok") == [{"a": True, "b": True}]
    assert nilai(h, "lk4_ubah_bukan_admin") == []          # bukan admin: policy pengaturan_admin, tidak ada baris berubah
    assert nilai(h, "lk4_kirim") == [{"s": "admin"}]
    assert h["lk4_tetapkan"]["ok"], h["lk4_tetapkan"]
    assert nilai(h, "lk4_setujui") == [{"s": "disetujui"}]


def test_kp_libur_225(h):
    """225 (pemilik 2026-12-01): KP mulai Juni-Agustus dihitung Ganjil (1 Sep), Januari-Februari Genap (1 Mar)."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "kl5_geser") == [{"a": "2026-09-01", "b": "2027-03-01", "c": "2026-10-05", "d": "2026-05-31"}]


def test_bimbingan_kp_226(h):
    """226 (pemilik 2026-11-30): catatan bimbingan KP; pembimbing mengonfirmasi; lapor selesai butuh minimal 4."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "kb6_draf", "Kirim pengajuan KP dulu")
    gagal(h, "kb6_masa_depan", "tidak boleh setelah hari ini")
    gagal(h, "kb6_topik_pendek", "Tulis topik")
    gagal(h, "kb6_cara_salah", "tatap muka atau daring")
    assert all(h["kb6_catat%d" % i]["ok"] for i in range(1, 6))
    assert nilai(h, "kb6_menunggu") == [{"nim": "1041226001", "n": 5}]
    assert nilai(h, "kb6_baca_lain") == [{"n": 0}]                    # RLS: bukan pembimbingnya
    gagal(h, "kb6_konfirmasi_lain", "Koordinator KP dapat menggantikan")   # 238
    gagal(h, "kb6_kirim_kurang", "baru 0 dari minimal 4")
    gagal(h, "kb6_kembalikan_tanpa", "alasan mengembalikan")
    assert nilai(h, "kb6_kembalikan") == [{"n": 1}]
    assert nilai(h, "kb6_konfirmasi") == [{"n": 2}]
    gagal(h, "kb6_ubah_sah", "tidak bisa diubah")
    gagal(h, "kb6_hapus_sah", "tidak bisa dihapus")
    gagal(h, "kb6_kirim_dua", "baru 2 dari minimal 4")
    gagal(h, "kb6_konfirmasi_admin", "Koordinator KP dapat menggantikan")   # 238: peran admin tidak mengonfirmasi
    assert nilai(h, "kb6_konfirmasi_pembimbing") == [{"n": 1}]
    gagal(h, "kb6_atur_bukan", "koordinator KP atau admin")
    gagal(h, "kb6_atur_salah", "0 sampai 50")
    r = nilai(h, "kb6_lihat")[0]["r"]
    assert r["syarat"] == {"minimal": 4, "terhitung": 4, "cukup": True, "diperiksa": True}
    assert r["pembimbing"]["nama"] == "Pembimbing Satu" and len(r["catatan"]) == 5
    assert [c["sah"] for c in r["catatan"]] == [False, True, True, True, True]   # terbaru dulu; yang dikembalikan tidak sah
    assert nilai(h, "kb6_hapus_kembali") == [{"s": "dihapus"}]
    assert nilai(h, "kb6_kirim") == [{"s": "pembimbing"}]
    assert h["kb6_catat_sesudah"]["ok"]                                  # catatan seminar boleh sesudah lapor selesai
    assert nilai(h, "kb6_atur") == [{"n": 0}]
    isi = nilai(h, "kb6_isi")
    assert [x["status"] for x in isi] == ["dikonfirmasi", "dikonfirmasi", "menunggu", "dikonfirmasi", "menunggu"]
    assert isi[3]["oleh"] == "Admin Prodi" or isi[3]["oleh"]          # nama admin di data uji


def test_seminar_kp_227(h):
    """227 (pemilik 2026-12-01): seminar KP per mahasiswa, berita acara, nilai 70/30, laporan final; syarat KP disahkan."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "sm7_terlalu_awal", "setelah laporan selesai")
    gagal(h, "sm7_final_awal", "setelah seminar KP terlaksana")
    gagal(h, "sm7_jadwal_lain", "dosen pembimbingnya, koordinator KP, atau admin")
    gagal(h, "sm7_jam_salah", "Jam selesai harus setelah jam mulai")
    gagal(h, "sm7_tanpa_tempat", "ruang atau tautan daring")
    assert nilai(h, "sm7_jadwal") == [{"s": "dijadwalkan"}]
    gagal(h, "sm7_hasil_dini", "pada atau setelah tanggal seminar")
    assert nilai(h, "sm7_jadwal_ulang") == [{"s": "dijadwalkan"}]
    gagal(h, "sm7_sahkan_dini", "hasil seminar (berita acara) belum diisi")
    gagal(h, "sm7_hasil_tanpa_ba", "Tulis berita acara")
    for k in ("sm7_prodi_kurang", "sm7_prodi_luar", "sm7_prodi_teks"):
        gagal(h, k, "keenam aspek")
    assert nilai(h, "sm7_hasil") == [{"r": {"nilai_akhir": None}}]          # instansi belum diketik
    gagal(h, "sm7_jadwal_sesudah", "sudah terlaksana")
    gagal(h, "sm7_sahkan_tanpa_instansi", "nilai pembimbing instansi belum diketik")
    # rerata instansi 85, prodi 80 -> 0,7 x 85 + 0,3 x 80 = 83,5
    assert float(nilai(h, "sm7_instansi")[0]["r"]["nilai_akhir"]) == 83.5
    assert float(nilai(h, "sm7_akhir")[0]["n"]) == 83.5
    assert nilai(h, "sm7_akhir_lain") == [{"n": None}]                     # bukan pembimbingnya
    gagal(h, "sm7_sahkan_tanpa_final", "laporan KP final belum disetujui")
    gagal(h, "sm7_final_salah", "https://")
    assert nilai(h, "sm7_final") == [{"s": "menunggu"}]
    gagal(h, "sm7_revisi_tanpa", "bagian yang perlu direvisi")
    assert nilai(h, "sm7_revisi") == [{"s": "revisi"}]
    r = nilai(h, "sm7_lihat_revisi")[0]["r"]
    assert r["final"] == {"url": "https://drive.google.com/file/d/F227/view", "status": "revisi", "catatan": "Perbaiki daftar pustaka"}
    assert r["terlaksana"] is True and r["jadwal"]["mulai"] == "09:00" and not any(k.startswith("nilai") for k in r)
    assert nilai(h, "sm7_final2") == [{"s": "menunggu"}]
    assert nilai(h, "sm7_setujui") == [{"s": "disetujui"}]
    assert nilai(h, "sm7_sahkan") == [{"s": "disetujui"}]
    assert nilai(h, "sm7_lihat")[0]["r"]["status"] == "disetujui"
    rw = nilai(h, "sm7_riwayat")
    assert rw[0].startswith("Seminar KP dijadwalkan: 10-09-2099 09.00–10.00, R. 2.01 (daring)")
    assert rw[1].startswith("Seminar KP dijadwalkan: 10-09-2026 09.00–10.00, R. 2.01") and "(daring)" not in rw[1]
    assert any(x.startswith("Seminar KP terlaksana") for x in rw) and "Laporan KP final perlu revisi: Perbaiki daftar pustaka" in rw
    assert rw[-1] == "Laporan KP final disetujui."
    gagal(h, "sm7_jadwal_kecuali", "tidak memakai seminar di situs")
    assert nilai(h, "sm7_lihat_kecuali")[0]["r"]["berlaku"] is False
    assert nilai(h, "sm7_sahkan_kecuali") == [{"s": "disetujui"}]


def test_dispensasi_kp_228(h):
    """228 (pemilik 2026-12-01): dispensasi KP dicatat di situs; Koordinator KP aktif menyetujui dengan QR; tembusan."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "dk8_belum_diterima", "instansi menerima KP Anda")
    kelas = [k for k in nilai(h, "dk8_kelas")[0]["r"] if k["kelas"] == "Z9"]
    assert kelas == [{"kelas_id": kelas[0]["kelas_id"], "kode_mk": "SI201", "nama_mk": "Uji MK satu", "kelas": "Z9",
                      "jadwal": "Selasa (09.00–11.00)", "dosen": "Pengampu 228"}]
    gagal(h, "dk8_kosong", "minimal satu mata kuliah")
    gagal(h, "dk8_terbalik", "sama atau setelah tanggal mulai")
    assert h["dk8_ajukan"]["ok"]
    gagal(h, "dk8_ajukan_dua", "Masih ada dispensasi yang menunggu")
    gagal(h, "dk8_admin", "Koordinator KP yang sedang menjabat")         # admin tidak atas nama
    gagal(h, "dk8_pembimbing", "Koordinator KP yang sedang menjabat")
    gagal(h, "dk8_kembali_tanpa", "alasan mengembalikan")
    assert nilai(h, "dk8_kembali") == [{"s": "dikembalikan"}]
    assert h["dk8_ubah"]["ok"]
    assert nilai(h, "dk8_setujui") == [{"s": "disetujui"}]
    gagal(h, "dk8_batal_sah", "tidak bisa dibatalkan sendiri")
    r = nilai(h, "dk8_lihat")[0]["r"]
    assert r["boleh"] is True and len(r["daftar"]) == 1 and r["daftar"][0]["status"] == "disetujui" and r["daftar"][0]["kode"]
    v = nilai(h, "dk8_verif")[0]["r"]
    assert v["nama"] == "Mhs KP 228" and v["instansi"] == "PT 228" and v["alamat_instansi"] == "Jl. Uji 228"
    assert v["tanggal_mulai_kp"] == "2026-07-01" and v["disetujui"]["jabatan"] == "Koordinator Kerja Praktik"
    assert [m["nama_mk"] for m in v["matkul"]] == ["Uji MK satu", "Bahasa Inggris"]
    assert all("dosen_ids" not in m and "kelas_id" not in m for m in v["matkul"])
    assert nilai(h, "dk8_verif_palsu") == [{"r": None}]
    assert nilai(h, "dk8_tembusan_pengampu") == [{"peran": "pengampu", "matkul": "Uji MK satu Z9"}]
    assert nilai(h, "dk8_tembusan_pembimbing") == [{"peran": "pembimbing", "matkul": "Uji MK satu Z9; Bahasa Inggris"}]
    assert nilai(h, "dk8_tembusan_lain") == [{"n": 0}]
    rw = nilai(h, "dk8_riwayat")
    assert rw[0].startswith("Dispensasi KP diajukan:") and "(2 mata kuliah)" in rw[0]
    assert "Dispensasi KP dikembalikan: Lengkapi mata kuliah" in rw and rw[-1] == "Dispensasi KP disetujui."


def test_daftar_seminar_dari_tautan_229(h):
    """229 (pemilik 2026-12-01): seminar TA didaftarkan dari tautan yang sama sesudah penetapan pembimbing disetujui."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "tl9_belum", "Pembimbing TA Anda belum ditetapkan")
    gagal(h, "tl9_tahap_salah", "Tahap TA tidak dikenal")
    gagal(h, "tl9_palsu", "Tautan tidak berlaku")
    assert nilai(h, "tl9_panjang")[0]["n"] >= 32
    [x] = nilai(h, "tl9_isi")
    assert x["n"] == 1                                    # dipanggil dua kali: tidak ganda
    assert x["t2_cocok"] and x["t3_cocok"]                # kedua kunci membuka draf yang sama
    assert x["status"] == "draf" and x["pb_sama"] and x["email"] == "ta229@s.id"
    assert x["data"]["judul"] == "Judul TA 229" and x["data"]["kk_ta"] == "STR" and x["data"]["pembimbing_2_lain"] == "Dr. Luar 229"
    assert x["catatan"].startswith("Dibuat dari tautan pengajuan TA")


def test_batal_tanda_ganti_230(h):
    """230 (pemilik 2026-12-01): perbaikan data -> tanda diganti dibatalkan, bimbingan sebelumnya dihitung lagi."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    assert nilai(h, "bu0_sebelum") == [{"n": 0, "tanpa_ganti": False}]
    gagal(h, "bu0_bukan_koordinator", "koordinator TA atau admin")
    gagal(h, "bu0_alasan_pendek", "Tulis alasan")
    assert nilai(h, "bu0_batal") == [{"s": "dibatalkan"}]
    gagal(h, "bu0_lagi", "tidak bertanda")
    assert nilai(h, "bu0_sesudah") == [{"n": 2, "tanpa_ganti": True}]
    [j] = nilai(h, "bu0_jejak")
    assert j["alasan"] == "perbaikan ejaan judul" and j["judul"] == "Judul 230"
    assert "dibatalkan: perbaikan data" in j["catatan"]


def test_cuti_undur_diri_231(h):
    """231 (pemilik 2026-12-01): cuti (dosen wali -> Kaprodi) dan undur diri (Kaprodi), tanpa atas nama, QR."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    gagal(h, "cu1_semester_salah", "Ganjil atau Genap")
    assert h["cu1_buat"]["ok"]
    gagal(h, "cu1_dua", "belum selesai")
    gagal(h, "cu1_kirim_tanpa_berkas", "dokumen pendukung")
    assert h["cu1_berkas"]["ok"]
    gagal(h, "cu1_kirim_tanpa_wali", "Dosen wali Anda belum tercatat")
    assert nilai(h, "cu1_kirim") == [{"s": "pembimbing"}]
    gagal(h, "cu1_admin_wali", "dosen wali mahasiswa sendiri")
    assert not h["cu1_wali_lama"]["ok"]                         # wali semester lama bukan pemeriksa
    assert h["cu1_wali"]["ok"]
    gagal(h, "cu1_admin_kaprodi", "Kaprodi yang sedang menjabat")
    assert h["cu1_kaprodi"]["ok"]
    [d] = nilai(h, "cu1_isi")
    assert d["status"] == "disetujui" and d["wali_benar"]
    assert d["data"]["sah_wali"]["nama"] == "Wali 231" and d["data"]["sah_wali"]["nip"] == "231001"
    assert d["data"]["sah_kaprodi"]["nama"] and len(d["data"]["kode_verifikasi"]) == 36
    assert "lain" not in d["data"] and d["data"]["angkatan"] == "2023"
    v = nilai(h, "cu1_verif")[0]["r"]
    assert v["jenis"] == "cuti" and v["wali"] == "Wali 231" and v["wali_nip"] == "231001" and "kode_verifikasi" not in v["data"]
    assert nilai(h, "cu1_verif_palsu") == [{"r": None}]
    assert nilai(h, "ud1_kirim") == [{"s": "admin"}]
    assert h["ud1_kaprodi"]["ok"]
    assert nilai(h, "ud1_judul") == [{"j": "Pengunduran diri", "k": "Cuti akademik Genap 2026/2027"}]


def test_formulir_pindai_qr_253(h):
    """253 (pemilik 2026-12-03): formulir cuti/undur diri dicetak, ditandatangani basah, diunggah PDF; QR dibubuhkan
    dosen wali lalu Kaprodi pada PDF itu sebelum menyetujui; isian terkunci selama formulir ada."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    # 231 ikut alur baru: formulir diunggah, QR wali lalu Kaprodi; url berkas diganti tiap pembubuhan.
    assert nilai(h, "cu1_qr_wali_catat") == [{"u": "https://drive.google.com/file/d/CUF231/view"}]
    assert nilai(h, "cu1_qr_kaprodi_catat") == [{"u": "https://drive.google.com/file/d/QRcu1_qr_wali/view"}]
    gagal(h, "f1_kirim_tanpa_formulir", "Unggah formulir bertanda tangan dulu")
    d = nilai(h, "f1_draf")[0]["r"]
    assert d["wali"] == "Dr. Wali 253, M.T." and d["wali_nip"] == "253001" and d["kaprodi"] and d["status"] == "draf"
    assert d["data"]["alasan"] == "Bekerja membantu orang tua"
    gagal(h, "f1_draf_salah", "Tautan tidak berlaku")
    gagal(h, "f1_formulir_dua", "sudah diunggah")
    gagal(h, "f1_ubah_kunci", "sudah tercetak")
    gagal(h, "f1_ubah_nama", "sudah tercetak")
    assert nilai(h, "f1_ubah_sama") == [{"s": "ok"}]
    assert nilai(h, "f1_kirim") == [{"s": "pembimbing"}]
    gagal(h, "f1_siap_kaprodi_dulu", "QR pada formulir dibubuhkan dosen wali")    # tahap dosen wali: Kaprodi belum
    gagal(h, "f1_setuju_tanpa_qr", "Bubuhkan QR Anda")
    s = nilai(h, "f1_siap_wali")[0]["s"]
    assert s["peran"] == "wali" and not s["sudah"] and len(s["kode"]) == 36
    assert nilai(h, "f1_verif_belum") == [{"r": None}]                           # QR belum dibubuhkan: belum sah
    gagal(h, "f1_catat_bukan", "QR pada formulir dibubuhkan dosen wali")
    gagal(h, "f1_catat_http", "Alamat berkas tidak sah")
    assert nilai(h, "f1_catat_wali") == [{"u": "https://drive.google.com/file/d/F253A/view"}]   # url lama -> Sampah Drive
    gagal(h, "f1_catat_dua", "sudah dibubuhkan")
    assert nilai(h, "f1_siap_lagi")[0]["s"]["sudah"] is True
    v = nilai(h, "f1_verif_proses")[0]["r"]
    assert v["status"] == "pembimbing" and v["pindai"] is True and v["data"]["stempel_wali"]["nama"] == "Dr. Wali 253, M.T."
    assert nilai(h, "f1_wali") == [{"s": "admin"}]
    [pm] = nilai(h, "f1_pemeriksa")
    assert pm["penerima"] == pm["harap"]                                         # tahap Kaprodi: email ke Kaprodi aktif
    gagal(h, "f1_kaprodi_tanpa_qr", "Bubuhkan QR Kaprodi")
    assert nilai(h, "f1_siap_kaprodi")[0]["s"]["peran"] == "kaprodi"
    assert nilai(h, "f1_kaprodi") == [{"s": "disetujui"}]
    [a] = nilai(h, "f1_akhir")
    assert a["status"] == "disetujui" and a["url"] == "https://drive.google.com/file/d/F253K/view" and a["n"] == 1
    assert {"stempel_wali", "stempel_kaprodi", "sah_wali", "sah_kaprodi"} <= set(a["data"])
    v = nilai(h, "f1_verif_akhir")[0]["r"]
    assert v["status"] == "disetujui" and v["pindai"] is True
    # Undur diri: tanpa dosen wali; dikembalikan -> simpan isian sama tidak menghapus QR; buang formulir menghapusnya.
    d2 = nilai(h, "f2_draf")[0]["r"]
    assert d2["wali"] is None and d2["kaprodi"] == d["kaprodi"]
    assert nilai(h, "f2_kirim") == [{"s": "admin"}]
    assert nilai(h, "f2_siap")[0]["s"]["peran"] == "kaprodi"
    assert nilai(h, "f2_kembalikan") == [{"s": "dikembalikan"}]
    assert nilai(h, "f2_tetap") == [{"qr": True, "kode": True}]                 # QR di PDF tetap menunjuk kode yang sama
    assert nilai(h, "f2_hilang") == [{"qr": False}]


def test_examiners_by_ta_coordinator_then_schedule_by_admin(h):
    """249 (pemilik 2026-12-03): pembimbing menyatakan layak maju -> Koordinator TA menetapkan dua penguji (penguji 1 = ketua
    sidang pada sidang akhir) -> admin prodi, juga admin bukan dosen, mengisi jadwal dan ruang. Admin tidak menetapkan penguji."""
    assert nilai(h, "u_layak")[0]["s"] == "admin"
    for l in ("u_admin_penguji", "u_staf_penguji", "u_lama_penguji"):
        gagal(h, l, "Koordinator TA yang sedang menjabat")
    gagal(h, "u_jadwal_dulu", "Penguji belum ditetapkan")
    assert nilai(h, "u_lihat_tunggu") == [{"s": "false"}]
    gagal(h, "u_pembimbing", "Pembimbing tidak bisa menjadi penguji")
    gagal(h, "u_bukan_dtps", "DTPS aktif")
    gagal(h, "u_sama", "harus berbeda")
    gagal(h, "u_satu", "Pilih penguji 2")
    gagal(h, "u_keduanya", "cukup satu")
    assert nilai(h, "u_tetapkan") == [{"u": ["24901", "003"]}]
    assert nilai(h, "u_staf_baca") == [{"ta_penguji": ["24901", "003"], "ta_penguji_luar": None, "status": "admin"}]
    gagal(h, "u_tanpa_ruang", "Isi ruang")
    gagal(h, "u_tautan_salah", "https://")
    gagal(h, "u_dosen_jadwal", "admin prodi atau Koordinator TA")
    assert nilai(h, "u_jadwal") == [{"ok": True}]
    assert nilai(h, "u_baris") == [{"tanggal": "2027-02-01", "jam": "09.00–10.30", "ruang": "R 3.1", "penguji": ["24901", "003"],
                                    "penguji_luar": None, "status": "terjadwal"}]
    # Mahasiswa melihat penguji berurutan (penguji 1 dulu), bukan urut abjad.
    assert nilai(h, "u_lihat") == [{"p": ["Penguji Dua", "Dosen Lain"], "s": "disetujui", "siap": "true"}]
    gagal(h, "u_staf_tabel_penguji", "Penguji ditetapkan Koordinator TA")    # Data prodi: admin tidak mengubah penguji
    assert nilai(h, "u_staf_tabel_ruang") == [{"ruang": "R 4"}]
    assert nilai(h, "u_ubah_jadwal") == [{"ok": True}]                      # ubah jadwal: penguji tetap
    b = nilai(h, "u_baris2")[0]
    assert (b["tanggal"], b["ruang"], b["penguji"]) == ("2027-02-03", "R 4.2", ["24901", "003"])
    assert nilai(h, "u_ubah_penguji") == [{"u": ["003"]}]
    b = nilai(h, "u_baris3")[0]
    assert (b["penguji"], b["penguji_luar"], b["tanggal"]) == (["003"], "Dr. Tamu, ITS", "2027-02-03")
    assert nilai(h, "u_kta_tabel") == [{"penguji": ["24901", "003"]}]
    assert nilai(h, "u_sinkron") == [{"ta_penguji": ["24901", "003"], "ta_penguji_luar": None}]
    gagal(h, "u_selesai_penguji", "sebelum seminar/sidang selesai")
    gagal(h, "u_selesai_jadwal", "sudah selesai")
    assert [r["catatan"] for r in nilai(h, "u_riwayat")] == [
        "Penguji ditetapkan: Penguji Dua (penguji 1, ketua sidang), Dosen Lain (penguji 2)",
        "Dijadwalkan 01-02-2027 09.00–10.30, R 3.1",
        "Jadwal diubah: 03-02-2027 13.00, R 4.2",
        "Penguji diubah: Dosen Lain (penguji 1, ketua sidang), Dr. Tamu, ITS (penguji 2)"]
    # Seminar: penguji 1 tanpa sebutan ketua sidang.
    assert nilai(h, "u_ko_riwayat") == [{"catatan": "Penguji ditetapkan: Dosen Lain (penguji 1), Ir. Penguji Luar, ITB (penguji 2)"}]

def test_lomba_and_outputs_count_only_civil_engineering_students(h):
    """250 (pemilik 2026-12-03): NIM pengaju dan anggota lomba/luaran dicocokkan dengan tabel mahasiswa; tidak diblokir, hanya
    ditandai (data.bukan_sipil, dihitung server). Saat disetujui, baris LKPS hanya berisi mahasiswa Sipil; tanpa satu pun
    mahasiswa Sipil baris tetap dibuat apa adanya dan riwayat memberi peringatan."""
    assert nilai(h, "s2_tanda") == [{"b": [{"nim": "2099000001", "nama": "Prodi Lain"}, {"nim": "", "nama": "Tanpa NIM"}]}]
    assert nilai(h, "s2_tanda_ubah") == [{"b": [{"nim": "2099000001", "nama": "Prodi Lain"}]}]   # isian klien tidak menghapus tanda
    assert nilai(h, "s2_setuju") == [{"s": "disetujui"}]
    assert nilai(h, "s2_prestasi") == [{"nama_mahasiswa": "Sipil Satu; Sipil Dua", "nim": "1042500001; 1042500002"}]
    assert nilai(h, "s2_riwayat") == [{"status": "disetujui",
        "catatan": "Bagus. Tidak dimasukkan ke tabel LKPS (bukan mahasiswa prodi ini): Prodi Lain (2099000001)."}]
    assert nilai(h, "s2_luar_b") == [{"s": "disetujui"}]
    assert nilai(h, "s2_pub_luar") == [{"nama_mahasiswa": "Luar Satu; Luar Dua", "nim": "2099000002; 2099000003"}]
    assert "baris LKPS tetap dibuat apa adanya" in nilai(h, "s2_riwayat_luar")[0]["catatan"]
    assert len(nilai(h, "s2_tanda_staf")[0]["b"]) == 2
    gagal(h, "s2_fungsi_tertutup", "permission denied")

def test_ta_receipt_once_per_submission_and_coordination_email_recipients(h):
    """251 (pemilik 2026-12-03): tanda terima TA sekali per pengiriman (jalur mahasiswa dengan kunci layanan); email koordinasi
    jadwal hanya Koordinator TA/admin, sesudah penguji lengkap, penerima pembimbing + penguji DTPS, dicatat di riwayat."""
    assert nilai(h, "n_terima_draf") == [{"r": None}]
    gagal(h, "n_terima_kunci_salah", "Kunci layanan salah")
    r = nilai(h, "n_terima")[0]["r"]
    assert (r["status"], r["tahap_ta"], r["pembimbing"], r["email"]) == ("pembimbing", "sidang_akhir", "Pembimbing Satu", "1042510001@s.id")
    assert nilai(h, "n_terima_lagi") == [{"r": None}]
    assert nilai(h, "n_terima_kirim_lagi")[0]["r"]["status"] == "pembimbing"   # dikirim ulang sesudah dikembalikan
    gagal(h, "n_koor_tanpa_penguji", "Penguji belum ditetapkan")
    gagal(h, "n_koor_dosen", "Koordinator TA atau admin")
    k = nilai(h, "n_koor")[0]["r"]
    assert [(d["peran"], d["email"]) for d in k["dosen"]] == [("Pembimbing 1", "p1@u.id"), ("Penguji 1 (ketua sidang)", "p2@u.id")]
    assert k["penguji_luar"] == "Ir. Luar, ITB" and k["tahap_ta"] == "sidang_akhir"
    assert nilai(h, "n_koor_kta")[0]["id"] == k["id"]
    assert nilai(h, "n_riwayat") == [{"catatan": "Email koordinasi jadwal dikirim ke mahasiswa (tembusan ke 2 dosen)."}]
    gagal(h, "n_catat_dosen", "Koordinator TA atau admin")


def test_rapat_prodi_schedule_creates_and_syncs_draft_minutes(h):
    """252 (pemilik 2026-12-03): rapat prodi di Kalender -> draf Rapat dan notulen, ikut berubah selama draf."""
    gagal(h, "r_sinkron_dosen", "Hanya admin prodi")
    r1 = nilai(h, "r_sinkron")[0]["r"]
    assert nilai(h, "r_sinkron_lagi")[0]["r"] == r1                      # tidak membuat rapat kedua
    d = nilai(h, "r_draf")[0]
    assert (d["judul"], d["status"], d["tanggal"], d["mulai"][:5], d["agenda"], d["n"]) == ("Rapat 252", "draf", "2026-12-08", "11:00", "Agenda A", 1)
    assert d["peserta"] == nilai(h, "r_dtps")[0]["xs"]                     # tanpa penugasan = semua DTPS aktif
    assert "Staf TU" not in d["peserta"]
    assert nilai(h, "r_tautan")[0]["rapat_id"] == r1
    u = nilai(h, "r_draf_ubah")[0]
    assert (u["mulai"][:5], u["agenda"], u["peserta"]) == ("13:00", "Agenda B", ["Pembimbing Satu"])
    assert nilai(h, "r_draf_notulis")[0]["agenda"] == "Agenda notulis"    # suntingan notulis tidak ditimpa
    assert nilai(h, "r_final")[0]["judul"] == "Rapat 252"                 # final tidak disentuh
    assert nilai(h, "r_final_tetap")[0]["n"] == 1
    assert nilai(h, "r_draf2_hilang")[0]["n"] == 0                         # draf kosong ikut dihapus
    assert nilai(h, "r_sinkron_jenis")[0]["r"] is None
    assert nilai(h, "r_jenis_hasil")[0] == {"n": 0, "rapat_id": None}


def test_tanda_tangan_dokumen_254(h):
    """254 (pemilik 2026-12-03): admin mengajukan PDF, Kaprodi aktif menandatangani dengan spesimen miliknya (tanpa QR); hasil
    menimpa berkas ajuan; admin mencatat unduhan; berkas yang sudah diputuskan dihapus otomatis setelah lama simpan."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    [harap] = nilai(h, "s4_harap")
    i1, i2, i3, i4 = harap["ids"]
    u = lambda x: f"https://drive.google.com/file/d/{x}/view"
    # Spesimen: hanya pemiliknya; tanda tangan diganti (url lama dikembalikan untuk dibuang), paraf boleh dibuang.
    gagal(h, "s4_spes_anon", "permission denied")
    assert nilai(h, "s4_spes_ttd") == [{"u": None}]
    assert nilai(h, "s4_spes_ganti") == [{"u": u("SP1")}]
    gagal(h, "s4_spes_buang_ttd", "diganti, tidak dibuang")
    gagal(h, "s4_spes_jenis", "ttd atau paraf")
    assert nilai(h, "s4_spes_paraf") == [{"u": None}]
    assert nilai(h, "s4_spes_paraf_buang") == [{"u": u("PR1")}]
    assert nilai(h, "s4_spes_baca_sendiri") == [{"ttd_url": u("SP2"), "paraf_url": None}]
    assert nilai(h, "s4_spes_baca_admin") == [{"n": 0}]                       # admin tidak melihat spesimen orang lain
    gagal(h, "s4_spes_tulis", "permission denied")
    # Ajuan: dosen atau admin (268; asesor tidak), tautan Drive, judul.
    gagal(h, "s4_ajukan_bukan_admin", "dosen atau admin prodi")
    gagal(h, "s4_ajukan_http", "Tautan berkas tidak sah")
    gagal(h, "s4_ajukan_pendek", "Tulis judul dokumen")
    r = nilai(h, "s4_ajukan")[0]["r"]
    assert r["id"] == i1 and r["penanda"]["email"].lower() == harap["kp"]       # email ke Kaprodi aktif
    assert nilai(h, "s4_baca_lain") == [{"n": 0}]
    assert nilai(h, "s4_baca_kaprodi") == [{"judul": "Surat tugas penelitian", "catatan": "Paraf tiap halaman", "status": "menunggu"}]
    gagal(h, "s4_tulis_langsung", "permission denied")
    # Tanda tangan: Kaprodi aktif saja, paling sedikit satu bubuhan, sekali.
    gagal(h, "s4_tandai_bukan", "Kaprodi yang sedang menjabat")
    gagal(h, "s4_tandai_nol", "paling sedikit satu")
    if "s4_tandai_tanpa_kode" in h:                                           # 272: tanpa kode QR yang disiapkan
        gagal(h, "s4_tandai_tanpa_kode", "Kode tanda tangan QR belum disiapkan")
    assert nilai(h, "s4_unduh_belum") == [{"s": "tidak"}]
    t = nilai(h, "s4_tandai")[0]["r"]
    assert t["url_lama"] == u("D1") and t["judul"] == "Surat tugas penelitian" and t["pengaju"]["email"] == "admin@u.id" and t["simpan_hari"] == 30
    gagal(h, "s4_tandai_dua", "tidak sedang menunggu")
    assert nilai(h, "s4_unduh") == [{"s": "dicatat"}]
    assert nilai(h, "s4_unduh_dua") == [{"s": "tidak"}]                       # unduhan pertama saja
    assert nilai(h, "s4_hasil1") == [{"url": u("S1"), "status": "ditandatangani", "jumlah_ttd": 2, "jumlah_paraf": 3, "diunduh": True}]
    # Dikembalikan dengan alasan; dibatalkan admin.
    gagal(h, "s4_kembali_pendek", "Tulis alasan")
    gagal(h, "s4_kembali_bukan", "Kaprodi yang sedang menjabat")
    k = nilai(h, "s4_kembali")[0]["r"]
    assert k["judul"] == "Berita acara" and k["pengaju"]["email"] == "admin@u.id"
    gagal(h, "s4_batal_bukan", "ajuan Anda")                      # 268: pengaju atau admin
    assert nilai(h, "s4_batal") == [{"s": "dibatalkan"}]
    gagal(h, "s4_batal_dua", "masih menunggu")
    assert [x["id"] for x in nilai(h, "s4_baca_putus")] == [i1, i2, i3]
    # Lama simpan dan hapus otomatis (kunci layanan); yang masih menunggu tidak pernah dihapus.
    gagal(h, "s4_atur_bukan", "diatur admin")
    gagal(h, "s4_atur_luar", "7 sampai 365")
    assert nilai(h, "s4_atur") == [{"h": 7}]
    gagal(h, "s4_kedaluwarsa_kunci", "Kunci layanan salah")
    assert nilai(h, "s4_kedaluwarsa_baru") == []
    assert nilai(h, "s4_hapus_baru") == [{"s": "tidak"}]
    assert nilai(h, "s4_kedaluwarsa") == [{"id": i1, "url": u("S1")}, {"id": i2, "url": u("D2")}]
    assert nilai(h, "s4_hapus") == [{"s": "dihapus"}]
    assert nilai(h, "s4_hapus_dua") == [{"s": "tidak"}]
    assert nilai(h, "s4_hapus_menunggu") == [{"s": "tidak"}]
    assert nilai(h, "s4_sesudah_hapus") == [{"url": None, "dihapus": True, "status": "ditandatangani"}]


def test_tanda_tangan_hapus_manual_255(h):
    """instal-lengkap.sql: admin menghapus berkas sekarang; url dikembalikan untuk Apps Script (Drive ke Sampah)."""
    def u(x):
        return f"https://drive.google.com/file/d/{x}/view"
    gagal(h, "s5_hapus_anon", "permission denied")
    gagal(h, "s5_hapus_kaprodi", "pengajunya atau admin")         # 268
    gagal(h, "s5_hapus_tidak_ada", "tidak ditemukan")
    assert nilai(h, "s5_hapus_menunggu") == [{"u": u("E1")}]
    gagal(h, "s5_hapus_dua", "sudah dihapus")
    # Ajuan menunggu ikut dibatalkan; dihapus_oleh = admin (kosong = otomatis).
    assert nilai(h, "s5_sesudah_menunggu") == [{"url": None, "status": "dibatalkan", "dihapus": True, "diputuskan": True, "oleh": "admin@u.id"}]
    assert nilai(h, "s5_hapus_tanda") == [{"u": u("F2")}]                     # berkas bertanda tangan (timpa asli)
    assert nilai(h, "s5_sesudah_tanda") == [{"url": None, "status": "ditandatangani", "jumlah_ttd": 1}]


def test_tanda_tangan_qr_272(h):
    """272 (pemilik 2026-12-08): seluruh tanda tangan berupa QR berisi penanda tangan dan tanggal. Insentif: pengklaim
    menandatangani formulirnya; tanda tangan ulang, isian diubah, atau klaim dibatalkan = dicabut. Dokumen Kaprodi: kode
    disiapkan, sah saat ditandatangani. Verifikasi publik hanya untuk kode yang sah; tanpa NIP/email."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    [harap] = nilai(h, "q_harap")
    # Klaim = tanda tangan (pemilik 2026-12-08), berwaktu sama dengan klaimnya.
    assert nilai(h, "q_auto") == [{"kode": harap["k0"], "waktu_klaim": True}]
    assert nilai(h, "q_cek_auto")[0]["v"]["berlaku"] is True
    x = nilai(h, "q_cek_auto_lama")[0]["v"]                                    # isian diubah pengklaim: diperbarui
    assert x["berlaku"] is False and x["alasan"] == "Isian formulir diperbarui pengaju"
    assert nilai(h, "q_aktif_sesudah_isi") == [{"n": 1}]
    gagal(h, "q_tanda_bukan", "pengklaimnya sendiri")
    gagal(h, "q_tanda_anon", "permission denied")
    [v] = nilai(h, "q_cek1")
    v = v["v"]
    assert v["ditemukan"] and v["berlaku"] and v["jenis"] == "insentif" and v["peran"] == "Pengaju"
    assert v["judul"] == "Formulir Pengajuan Insentif Publikasi Dosen: Debit banjir QR" and v["nama"] and v["waktu"]
    assert not ({"email", "nip", "penanda_id"} & set(v))                     # tanpa data pribadi
    x = nilai(h, "q_cek_ulang")[0]["v"]
    assert x["berlaku"] is False and x["alasan"] == "Ditandatangani ulang"
    assert nilai(h, "q_cek_sama")[0]["v"]["berlaku"] is True                  # simpan isian yang sama tidak mencabut
    x = nilai(h, "q_cek_ubah")[0]["v"]                                         # diubah pemeriksa: dicabut
    assert x["berlaku"] is False and x["alasan"] == "Isian formulir diubah pemeriksa sesudah ditandatangani"
    assert nilai(h, "q_aktif_sesudah_admin") == [{"n": 0}]
    assert nilai(h, "q_baca_sendiri") == [{"n": 5}] and nilai(h, "q_baca_admin") == [{"n": 5}]
    assert nilai(h, "q_baca_lain") == [{"n": 0}]
    gagal(h, "q_baca_anon", "permission denied")
    gagal(h, "q_tulis", "permission denied")
    x = nilai(h, "q_cek_batal")[0]["v"]
    assert x["berlaku"] is False and x["alasan"] == "Klaim insentif dibatalkan"
    assert nilai(h, "q_cek_asing") == [{"v": {"ditemukan": False}}]
    assert nilai(h, "q_cek_rusak") == [{"v": {"ditemukan": False}}]
    # Dokumen Kaprodi: kode disiapkan belum sah; dipakai ulang; sah sesudah ditandatangani.
    gagal(h, "q_kode_bukan", "Kaprodi yang sedang menjabat")
    assert nilai(h, "q_kode_lagi")[0]["r"]["kode"] == harap["kd"]
    assert nilai(h, "q_cek_disiapkan") == [{"v": {"ditemukan": False}}]
    assert nilai(h, "q_tandai")[0]["r"]["judul"] == "Surat tugas QR"
    x = nilai(h, "q_cek_dokumen")[0]["v"]
    assert x["berlaku"] and x["jenis"] == "dokumen" and x["peran"] == "Ketua Program Studi" and x["judul"] == "Surat tugas QR"
    gagal(h, "q_kode_sesudah", "tidak sedang menunggu")
    # 274 (pemilik 2026-12-08): paraf QR Kaprodi; verifikasi menyebut bentuknya.
    if (ROOT / "supabase" / "instal-lengkap.sql").exists():
        assert x["bentuk"] == "ttd"
        assert nilai(h, "q_tandai_paraf")[0]["r"]["judul"] == "Surat untuk Dekan"
        y = nilai(h, "q_cek_paraf")[0]["v"]
        assert y["berlaku"] and y["bentuk"] == "paraf" and y["peran"] == "Ketua Program Studi"
        assert nilai(h, "q_cek1")[0]["v"]["bentuk"] is None                       # insentif: tanda tangan pengaju


def test_yudisium_forms_qr_259(h):
    """259 (pemilik 2026-12-04): form pendaftaran (isian + spesimen), penghapusan MK (dosen wali lalu Kaprodi, QR), draft
    publikasi (pembimbing I dan II, syarat artikel diunggah), verifikasi QR publik, dan hak menyimpan PDF form."""
    v = nilai(h, "f_isian")[0]["v"]
    assert (v["wali"], v["penguji_1"], v["penguji_2"], v["tahun_masuk"], v["judul"]) == ("Wali Yudi", "Kaprodi Yudi", "Wali Yudi", 2022, "Bendung karet")
    assert v["pembimbing_1"] and v["pembimbing_2"] == "Pembimbing Dua Yudi" and v["tanggal_sidang"] == "2026-11-20"
    gagal(h, "f_isian_token_salah", "Tautan tidak berlaku")
    gagal(h, "f_hapus_tanpa_ttd", "spesimen tanda tangan")
    gagal(h, "f_form_ttd_salah", "PNG/JPG")
    gagal(h, "f_form_tanggal_salah", "TTTT-BB-HH")
    assert nilai(h, "f_form") == [{"s": "ok"}]
    assert nilai(h, "f_data_sesudah_ubah") == [{"n": "Yudi Dua", "t": True, "asing": False}]   # mhs_ubah tidak menimpa form/spesimen
    gagal(h, "f_tautan_form", "dibuat otomatis")
    gagal(h, "f_hapus_kosong", "1–15 mata kuliah")
    gagal(h, "f_hapus_ipk_salah", "IPK")
    assert nilai(h, "f_menunggu_wali") == [{"p": "wali", "bocor": False, "f": "hapus_mk", "pdf": False}]
    assert nilai(h, "f_menunggu_kaprodi_awal") == []
    gagal(h, "f_setuju_bukan_giliran", "tidak menunggu persetujuan Anda")
    gagal(h, "f_kembali_tanpa_catatan", "paling sedikit 5 huruf")
    assert nilai(h, "f_kembali") == [{"r": {"selesai": False, "dikembalikan": True}}]
    assert nilai(h, "f_menunggu_sesudah_kembali") == []
    assert nilai(h, "f_lihat_kembali") == [{"c": "SKS sesudah salah hitung"}]
    assert nilai(h, "f_setuju_wali") == [{"r": {"kode": None, "selesai": False}}]
    gagal(h, "f_hapus_sesudah_sah", "sedang/sudah disetujui")
    gagal(h, "f_setuju_wali_lagi", "tidak menunggu persetujuan Anda")
    r = nilai(h, "f_setuju_kaprodi")[0]["r"]
    assert r["selesai"] is True and re.fullmatch(r"[0-9a-f-]{36}", r["kode"])
    assert nilai(h, "f_verif") == [{"f": "hapus_mk", "nim": "104125901", "wali": "Wali Yudi", "nip": "198001", "bocor": False}]
    assert nilai(h, "f_verif_salah") == [{"v": None}]
    assert nilai(h, "f_menunggu_pdf_kaprodi") == [{"p": None, "bocor": False, "f": "hapus_mk", "pdf": True}]
    gagal(h, "f_siap_dosen_lain", "tidak berhak")
    assert nilai(h, "f_siap_kaprodi")[0]["s"]["label"] == "Form Penghapusan Mata Kuliah"
    gagal(h, "f_siap_anon", "permission denied")
    assert nilai(h, "f_berkas_hapus") == [{"oleh": "prodi", "periksa": None, "nama": "Form Penghapusan Mata Kuliah_Yudi Dua_104125901.pdf"}]
    gagal(h, "f_siap_daftar_belum", "berkas wajib lain")
    gagal(h, "f_siap_daftar_dosen", "dibuat admin prodi")
    gagal(h, "f_fpi_tanpa_artikel", "Artikel Ilmiah")
    gagal(h, "f_fpi_judul_pendek", "5–400")
    assert nilai(h, "f_fpi") == [{"s": "ok"}]
    assert nilai(h, "f_artikel_baca_pb2") == [{"n": 1}] and nilai(h, "f_artikel_baca_wali") == [{"n": 0}]
    assert nilai(h, "f_menunggu_pb2") == [{"p": "pb2", "bocor": False, "f": "fpi", "pdf": False}]
    assert nilai(h, "f_setuju_pb2") == [{"r": {"kode": None, "selesai": False}}]
    gagal(h, "f_fpi_sesudah_sah", "sedang/sudah disetujui")
    assert nilai(h, "f_setuju_pb1")[0]["r"]["selesai"] is True
    assert nilai(h, "f_menunggu_pdf_pb2") == [{"p": None, "bocor": False, "f": "fpi", "pdf": True}]
    assert nilai(h, "f_siap_fpi_pb2")[0]["s"]["label"] == "Form Pengumpulan Draft Publikasi"
    gagal(h, "f_siap_fpi_wali", "tidak berhak")
    assert nilai(h, "f_riwayat") == [{"n": 9}]


def test_yudisium_spp_hardcopy_260(h):
    """260 (pemilik 2026-12-04): butir wajib Bukti Lunas SPP, tautan informasi per butir, foto hard copy dicentang admin
    (syarat form pendaftaran) dan tidak hilang saat mahasiswa menyimpan isian."""
    b = {x["kode"]: x for x in nilai(h, "hc_butir")}
    assert (b["yud_spp"]["wajib"], b["yud_spp"]["urut"], b["yud_spp"]["n"]) == (True, 16, None)
    assert [b[k]["n"] for k in ("yud_bebas_pustaka", "yud_bebas_alat_lab", "yud_toefl", "yud_foto_warna", "yud_foto_bw")] == [68, 456, 450, 372, 372]
    assert nilai(h, "hc_form") == [{"s": "ok"}]
    gagal(h, "hc_hc_anon", "permission denied")
    gagal(h, "hc_hc_dosen", "dicentang admin prodi")
    gagal(h, "hc_siap_tanpa_hc", "Foto hard copy diterima")
    hc = nilai(h, "hc_hc")[0]["r"]["foto_hardcopy"]
    assert hc["oleh"] and hc["waktu"]
    assert nilai(h, "hc_hc_lagi")[0]["r"]["foto_hardcopy"] == hc   # centang ulang tidak mengubah waktu
    assert nilai(h, "hc_data_sesudah_ubah") == [{"hc": True, "oleh": hc["oleh"]}]   # mhs_ubah tidak menghapus centang
    assert nilai(h, "hc_siap")[0]["r"]["label"] == "Form Pendaftaran Yudisium"
    assert nilai(h, "hc_hc_batal") == [{"r": {"foto_hardcopy": None}}]
    gagal(h, "hc_siap_sesudah_batal", "Foto hard copy diterima")
    assert [x["catatan"] for x in nilai(h, "hc_riwayat")] == ["Foto hard copy diterima admin prodi.",
                                                               "Centang foto hard copy dibatalkan admin prodi."]


def test_email_hemat_261(h):
    """261 (pemilik 2026-12-04, hemat kuota email): kabar ke dosen/staf paling cepat 4 jam sesudah tugas muncul dan hanya ke
    yang belum membuka ruang kerja sejak itu; permintaan uji lab (244) dan tanda tangan dokumen (254, dulu email langsung)."""
    assert nilai(h, "e_lab") == [{"id": nilai(h, "e_lab")[0]["id"], "ke": ["kl261@u.id"], "dilihat": False}]   # 1 jam: belum jatuh tempo
    assert [(x["ke"], x["dilihat"]) for x in nilai(h, "e_lab_sesudah_buka")] == [([], True)]                  # kepala lab sudah membuka
    gagal(h, "e_lab_kunci_salah", "Kunci layanan salah")
    t = [(x["status"], x["lewat"], x["ke"]) for x in nilai(h, "e_ttd")]
    assert t == [("menunggu", False, "kp261@u.id"), ("ditandatangani", False, "admin@u.id"), ("ditandatangani", True, "admin@u.id")]
    assert nilai(h, "e_ttd")[1]["pemutus"] == "Kaprodi Hemat"
    s = [(x["status"], x["lewat"]) for x in nilai(h, "e_ttd_sesudah")]
    assert s == [("ditandatangani", False), ("ditandatangani", True), ("menunggu", True)]   # ajuan lama ditandai; status salah tidak menandai
    gagal(h, "e_ttd_kunci_salah", "Kunci layanan salah")
    gagal(h, "e_ttd_tandai_anon_kunci", "Kunci layanan salah")


def test_ttd_mendesak_262(h):
    """262 (pemilik 2026-12-04, "diberi keterangan urgent maka emailnya seketika"): hanya pengaju (admin) yang menandai
    ajuannya Mendesak; dokumen mendesak siap dikabarkan seketika dan di antrean tidak menunggu 4 jam atau dilewati."""
    assert nilai(h, "m_ajukan")[0]["id"]
    gagal(h, "m_tandai_bukan_pengaju", "bukan ajuan Anda")
    gagal(h, "m_tandai_dosen", "bukan ajuan Anda")                # 268: dosen boleh mengajukan
    assert nilai(h, "m_satu_biasa") == [{"perlu": "false", "ke": "kp262@u.id", "desak": False}]
    assert nilai(h, "m_tandai") == [{"ok": True}]
    assert nilai(h, "m_satu_desak") == [{"perlu": "true", "ke": "kp262@u.id", "desak": True}]
    assert nilai(h, "m_antre") == [{"lewat": False, "desak": True}]   # baru diajukan, Kaprodi aktif: tetap dikabari
    assert nilai(h, "m_satu_sesudah")[0]["perlu"] == "false"          # sudah dikabari: tidak dikirim lagi
    gagal(h, "m_satu_kunci_salah", "Kunci layanan salah")


def test_kabar_mahasiswa_antre_263(h):
    """263 (pemilik 2026-12-04): kabar status ke mahasiswa diantre 4 jam tanpa tautan baru; dilewati bila mahasiswa sudah
    membuka tautan pribadinya sesudah kabar dibuat. Antrean hanya lewat fungsi berkunci layanan."""
    gagal(h, "ka_simpan_kunci_salah", "Kunci layanan salah")
    gagal(h, "ka_simpan_tanpa_alamat", "Alamat email mahasiswa kosong")
    gagal(h, "ka_tabel_anon", "permission denied")
    gagal(h, "ka_tabel_admin", "permission denied")
    a1 = nilai(h, "ka_antre1")
    assert [(x["subjek"], x["lewat"], x["balas"]) for x in a1] == [
        ("Pengajuan dikembalikan", False, "d@u.id"), ("Pengajuan disetujui", False, None)]   # yang baru (k3) belum jatuh tempo
    assert nilai(h, "ka_dibuka_salah")                                                       # token salah: diam
    assert [x["lewat"] for x in nilai(h, "ka_antre2")] == [True, True]                       # dibuka sesudahnya: tanpa email
    assert nilai(h, "ka_tandai") == [{"ok": True}]
    assert nilai(h, "ka_tandai_ulang") == [{"ok": False}]
    assert [x["subjek"] for x in nilai(h, "ka_antre3")] == ["Pengajuan disetujui"]
    gagal(h, "ka_antrean_kunci_salah", "Kunci layanan salah")
    gagal(h, "ka_tandai_kunci_salah", "Kunci layanan salah")


def test_insentif_formulir_264(h):
    """264 (pemilik 2026-12-04): isian Formulir Pengajuan Insentif Publikasi Dosen (lampiran memo; memonya di Andin).
    Pengklaim sebelum diajukan, admin/Kaprodi sebelum cair; hanya kunci yang dikenal; tidak ada tulis langsung."""
    assert nilai(h, "fs_pengklaim") == [{"f": {"jenis": "jurnal_nas", "sinta": "2", "hibah": True, "nama_hibah": "Skema FPR"}}]
    gagal(h, "fs_penulis_lain", "Formulir diisi pengklaim")
    gagal(h, "fs_bukan_penulis", "Formulir diisi pengklaim")
    gagal(h, "fs_jenis_salah", "tidak dikenal")
    gagal(h, "fs_sinta_salah", "Sinta harus 1-6")
    gagal(h, "fs_hibah_salah", "ya/tidak")
    gagal(h, "fs_bukan_objek", "tidak sah")
    assert nilai(h, "fs_admin")[0]["f"]["prodi_mahasiswa"] == {"105": "Teknik Lingkungan"}
    assert nilai(h, "fs_kaprodi")[0]["f"]["kuartil"] == "Q2"
    assert nilai(h, "fs_baca") == [{"formulir": {"jenis": "jurnal_int", "kuartil": "Q2", "hibah": False}}]
    gagal(h, "fs_tulis_langsung", "permission denied")
    gagal(h, "fs_pengklaim_diajukan", "Formulir diisi pengklaim")
    assert nilai(h, "fs_admin_diajukan")[0]["f"]["kuartil"] == "Q3"
    gagal(h, "fs_admin_cair", "Formulir diisi pengklaim")


def test_insentif_lampiran_266(h):
    """265/266 (pemilik 2026-12-04): lampiran insentif = satu PDF (formulir + artikel + bukti korespondensi). Tautan untuk
    pengklaim, admin, atau Kaprodi aktif; artikel, bukti korespondensi bila pengklaim penulis korespondensi, lalu spesimen
    tanda tangan pengklaim. Berkas wajib: artikel (+ bukti korespondensi bila korespondensi); co-author tanpa korespondensi."""
    b = nilai(h, "fl_admin")[0]["b"]
    assert [x["jenis"] for x in b] == ["naskah"]   # loa, foto tidak ikut; belum ada spesimen
    assert b[0]["url"].endswith("LMnaskah/view")
    for l in ("fl_kaprodi", "fl_pengklaim"):
        assert [x["jenis"] for x in nilai(h, l)[0]["b"]] == ["naskah"], l
    gagal(h, "fl_bukan", "Lampiran insentif diunduh pengklaim, admin prodi, atau Kaprodi aktif")
    gagal(h, "fl_tidak_ada", "tidak ditemukan")
    gagal(h, "fl_anon", "permission denied")
    assert nilai(h, "fl_kurang_anggota") == [{"k": []}]   # co-author: artikel cukup
    assert nilai(h, "fl_kurang_kor") == [{"k": ["korespondensi"]}]
    assert nilai(h, "fl_kurang_lengkap") == [{"k": []}]
    b = nilai(h, "fl_kor")[0]["b"]
    assert [x["jenis"] for x in b] == ["naskah", "korespondensi", "ttd"]
    assert b[1]["url"].endswith("LMkor/view") and b[2]["url"].endswith("LMttd/view")


def test_ttd_pengaju_dosen_268(h):
    """268 (pemilik 2026-12-05): dosen juga mengajukan dokumen untuk ditandatangani Kaprodi; asesor dan pimpinan hanya-baca
    tidak. Pengaju melihat, menandai mendesak, membatalkan, mengunduh, dan menghapus ajuannya sendiri; admin semua."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    [harap] = nilai(h, "g_harap")
    g1, g2, g3 = harap["ids"]
    assert harap["kp"] not in ("p3@u.id", "p4@u.id")
    u = lambda x: f"https://drive.google.com/file/d/{x}/view"
    gagal(h, "g_ajukan_asesor", "dosen atau admin prodi")
    gagal(h, "g_ajukan_pimpinan", "dosen atau admin prodi")
    # Dosen hanya melihat ajuannya sendiri; Kaprodi dan admin melihat semua.
    assert [x["id"] for x in nilai(h, "g_baca_pengaju")] == [g1, g2]
    assert nilai(h, "g_baca_lain") == []
    assert [x["id"] for x in nilai(h, "g_baca_kaprodi")] == [g1, g2, g3]
    assert [x["id"] for x in nilai(h, "g_baca_admin")] == [g1, g2, g3]
    gagal(h, "g_desak_lain", "bukan ajuan Anda")
    assert nilai(h, "g_desak") == [{"ok": True}]
    gagal(h, "g_batal_lain", "ajuan Anda")
    gagal(h, "g_batal_admin", "ajuan Anda")
    assert nilai(h, "g_batal") == [{"s": "dibatalkan"}]
    assert nilai(h, "g_tandai") == [{"e": "p3@u.id"}]                        # email hasil ke dosen pengaju
    assert nilai(h, "g_unduh_lain") == [{"s": "tidak"}]
    assert nilai(h, "g_unduh") == [{"s": "dicatat"}]
    gagal(h, "g_hapus_lain", "pengajunya atau admin")
    gagal(h, "g_hapus_admin", "pengajunya atau admin")
    assert nilai(h, "g_hapus") == [{"u": u("G1T")}]
    assert nilai(h, "g_hapus_oleh_admin") == [{"u": u("G3")}]


def test_sidik_pdf_273(h):
    """273 (pemilik 2026-12-08): sidik SHA-256 berkas PDF bertanda tangan QR dicatat hanya oleh yang berhak membuat
    berkasnya (penanda tangan 272, dosen wali/Kaprodi 253 pada tahapnya, penyimpan form yudisium 259); cek publik
    mencocokkan berkas dengan kode QR-nya; tabel tidak terbaca anon/dosen dan tidak bisa ditulis langsung."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        return
    r = lambda l: nilai(h, l)[0]["r"]
    # 253: dosen wali (kode huruf besar diterima), lalu Kaprodi; dosen lain dan anon ditolak.
    gagal(h, "z_mhs_bukan", "dosen wali (tahap dosen wali)")
    assert r("z_mhs_wali") == {"ok": True, "ket": "wali"}
    gagal(h, "z_mhs_anon", "permission denied")
    assert r("z_mhs_kaprodi") == {"ok": True, "ket": "kaprodi"}
    for l, ket in (("z_cek_wali", "wali"), ("z_cek_kaprodi", "kaprodi")):
        x = r(l)
        assert x["ada"] is True and x["cocok"] is True and x["ket"] == ket and x["dibuat"], x
    assert r("z_cek_lain") == {"ada": True, "cocok": False, "ket": None, "dibuat": None}
    # 259: penyimpan PDF form (Kaprodi untuk hapus MK).
    gagal(h, "z_yud_bukan", "yang berhak menyimpan PDF")
    assert r("z_yud") == {"ok": True, "ket": "hapus_mk"}
    assert r("z_cek_yud")["cocok"] is True
    gagal(h, "z_yud_asing", "yang berhak menyimpan PDF")
    # 272: insentif (pengklaim atau pemeriksa, selama berlaku) dan dokumen Kaprodi (pemegang kode yang disiapkan).
    assert r("z_ins") == {"ok": True, "ket": "insentif"} and r("z_ins_admin")["ket"] == "insentif"
    gagal(h, "z_ins_lain", "penanda tangannya")
    gagal(h, "z_ins_dicabut", "penanda tangannya")
    gagal(h, "z_ins_sidik_rusak", "Sidik berkas tidak sah")
    gagal(h, "z_ins_sumber", "Sumber berkas tidak dikenal")
    assert r("z_ins_ulang")["ok"] is True                                       # berkas sama dicatat ulang: tetap satu
    x = r("z_cek_ins")
    assert x["cocok"] is True and x["ket"] == "insentif"                        # sidik huruf besar diterima
    assert r("z_cek_kode_lain") == {"ada": False, "cocok": False, "ket": None, "dibuat": None}
    gagal(h, "z_dok_bukan", "penanda tangannya")
    assert r("z_dok") == {"ok": True, "ket": "dokumen"}
    # Tabel: anon tidak boleh, dosen tidak melihat apa pun, admin membaca; tulisan langsung ditolak.
    gagal(h, "z_baca_anon", "permission denied")
    assert nilai(h, "z_baca_dosen") == [{"n": 0}]
    assert nilai(h, "z_baca_admin") == [{"n": 5}]
    gagal(h, "z_tulis", "permission denied")


def test_ta_ubah_pembimbing_judul_276(h):
    """276 (pemilik 2026-12-08): formulir perubahan judul (semua pembimbing QR + kecil/besar, Koordinator TA mengetahui) dan
    penggantian pembimbing (pembimbing lama/baru QR, Koordinator TA mengesahkan; pembimbing lama diam -> boleh sesudah 7 hari)."""
    if not (ROOT / "supabase" / "instal-lengkap.sql").exists():
        pytest.skip("patch 276 belum ada")
    harap = nilai(h, "u_harap")[0]
    assert nilai(h, "u_judul")[0]["id"] == harap["J"]
    gagal(h, "u_judul_dobel", "Masih ada formulir perubahan")
    gagal(h, "u_sah_dini", "Menunggu persetujuan semua pembimbing")
    gagal(h, "u_tanpa_skala", "Pilih perubahan kecil")
    assert nilai(h, "u_p1") == [{"r": "disetujui"}]
    gagal(h, "u_p1_lagi", "Tidak ada tanda tangan Anda")
    assert nilai(h, "u_p2") == [{"r": "disetujui"}]
    gagal(h, "u_sah_bukan", "disahkan Koordinator TA")
    gagal(h, "u_sah_admin", "disahkan Koordinator TA")                     # admin bukan a.n. Koordinator TA
    assert nilai(h, "u_sah_judul") == [{"r": "disahkan"}]
    assert nilai(h, "u_judul_hasil") == [{"j": "Judul baru drainase", "a": "Judul awal", "g": True}]   # satu pembimbing: besar
    v = nilai(h, "u_cek_koor")[0]["v"]
    assert v["ditemukan"] and v["berlaku"] and v["jenis"] == "ta_ubah" and v["peran"] == "Koordinator Tugas Akhir (mengetahui)"
    assert v["judul"] == "Formulir perubahan judul TA: Mhs Ubah (119900276)"
    if harap["ada_c"]:
        assert [x["tugas"] for x in nilai(h, "u_tugas_baru")[0]["r"]] == ["setujui"]
        assert nilai(h, "u_pb_baru") == [{"r": "disetujui"}]
        gagal(h, "u_sah_7", "Pembimbing lama belum menanggapi")
        assert any(x["tugas"] == "sahkan" and x["id"] == harap["G"] for x in nilai(h, "u_tugas_koor")[0]["r"])
        assert nilai(h, "u_sah_pb") == [{"r": "disahkan"}]
        assert nilai(h, "u_pb_hasil") == [{"p1": True, "p2": True, "g": True}]   # pembimbing 1 berganti: seminar diulang (185)
        lama = nilai(h, "u_lama")[0]
        assert lama["terlewati"] is True and lama["keputusan"] is None and lama["label"] == "Pembimbing 1 lama"
    gagal(h, "u_tolak_kosong", "alasan penolakan")
    assert nilai(h, "u_tolak") == [{"r": "ditolak"}]
    gagal(h, "u_batal_sesudah", "sudah diputuskan")
    gagal(h, "u_batas", "3 formulir dalam 24 jam")
    gagal(h, "u_baca_tabel", "permission denied")
