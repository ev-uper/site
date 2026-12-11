"""Templat impor data laboratorium (pemilik 2026-12-04, tahap 3; Klien dan Sertifikat dari patch 267, tahap 2): lembar, judul kolom, dan pilihan di
site/Templat_Laboratorium.xlsx sama dengan site/impor-lab.js dan site/lab.js; templat tanpa data."""
import re
from pathlib import Path

from openpyxl import load_workbook

AKAR = Path(__file__).resolve().parents[1]
JS = (AKAR / "site" / "impor-lab.js").read_text(encoding="utf-8")
JS_LAB = (AKAR / "site" / "lab.js").read_text(encoding="utf-8")
WB = load_workbook(AKAR / "site" / "Templat_Laboratorium.xlsx")


def lembar_js():
    blok = re.search(r"export const LEMBAR = \{(.*?)\};", JS).group(1)
    return dict(re.findall(r"(\w+): '([^']+)'", blok))


def kolom_js(jenis):
    blok = re.search(r"\n  " + jenis + r": \[(.*?)\n  \],", JS, re.S).group(1)
    return re.findall(r"\['(\w+)', '([^']+)', (true|false)\]", blok)


def test_lembar_dan_judul_kolom_sama_dengan_impor():
    lembar = lembar_js()
    assert set(lembar) == {"lab", "layanan", "alat", "klien", "sertifikat"}
    for jenis, nama in lembar.items():
        ws = WB[nama]
        kolom = kolom_js(jenis)
        assert kolom, jenis
        assert [c.value for c in ws[1]] == [k[1] for k in kolom], nama
        # Kolom wajib kuning, lainnya biru (sama dengan templat kerja sama).
        warna = [c.fill.fgColor.rgb[-6:] for c in ws[1]]
        assert warna == ["FFE699" if k[2] == "true" else "DCE6F1" for k in kolom], nama
        # Sel sudah berformat, tetapi tidak boleh ada nilai: contoh hanya di Petunjuk.
        assert not [c.coordinate for r in ws.iter_rows(min_row=2) for c in r if c.value not in (None, "")], nama


def test_pilihan_sama_dengan_situs():
    pl = WB["Pilihan"]
    kol = {pl.cell(row=1, column=j).value: [pl.cell(row=r, column=j).value for r in range(2, pl.max_row + 1)
                                             if pl.cell(row=r, column=j).value] for j in range(1, pl.max_column + 1)}
    ya = re.search(r"export const YA_TIDAK = \[(.*?)\];", JS).group(1)
    assert kol["ya_tidak"] == re.findall(r"\['\w+', '([^']+)'\]", ya)
    kondisi = re.search(r"export const KONDISI_ALAT = \{(.*?)\};", JS_LAB).group(1)
    assert kol["kondisi"] == re.findall(r"\w+: '([^']+)'", kondisi)
    assert pl.sheet_state == "hidden"


def test_daftar_tarik_turun_dan_nama_lab():
    for nama, n_pilihan in (("Layanan", 1), ("Alat", 3), ("Klien", 1), ("Sertifikat", 1)):
        dvs = WB[nama].data_validations.dataValidation
        daftar = [dv for dv in dvs if dv.type == "list"]
        assert sum(dv.formula1.startswith("=Pilihan!") for dv in daftar) == n_pilihan, nama
        lab = [dv for dv in daftar if dv.formula1.startswith("=Laboratorium!")]
        # Nama lab: hanya peringatan, supaya lab yang sudah ada di situs tetap bisa ditulis.
        assert len(lab) == 1 and lab[0].errorStyle == "warning" and str(lab[0].sqref).startswith("A2:"), nama
    for nama in ("Alat", "Sertifikat"):
        tanggal = [dv for dv in WB[nama].data_validations.dataValidation if dv.type == "date"]
        assert len(tanggal) == 1, nama
    # Tahun klien: bilangan bulat 1990-2100 (sama dengan check tabel lab_klien).
    tahun = [dv for dv in WB["Klien"].data_validations.dataValidation if dv.type == "whole"]
    assert [(dv.formula1, dv.formula2) for dv in tahun] == [("1990", "2100")]


def test_petunjuk_memuat_semua_kolom():
    pt = WB["Petunjuk"]
    ada = {(pt.cell(row=r, column=1).value, pt.cell(row=r, column=2).value) for r in range(5, pt.max_row + 1)}
    for jenis, nama in lembar_js().items():
        for _, judul, _ in kolom_js(jenis):
            assert (nama, judul) in ada
