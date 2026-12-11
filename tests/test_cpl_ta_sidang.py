"""Capaian CPL dari penilaian sidang akhir TA (181, pemilik 2026-11-25): cpl/ta_sidang.py."""
import json
import shutil
import subprocess
from pathlib import Path

import pandas as pd
import pytest

from cpl.final_grades import load_reference
from cpl.ta_sidang import capaian, gabung, semester_dari, sidang_scores

ROOT = Path(__file__).resolve().parents[1]
JS = ROOT / "site" / "penilaian-ta.js"


def rubrik():
    """Form sidang akhir bawaan + tanda CPL awal, diambil dari site/penilaian-ta.js lewat node (sumber yang sama dengan situs)."""
    out = subprocess.run(["node", "--input-type=module", "-e",
                          f"import('{JS.as_uri()}').then(m => {{ const r = JSON.parse(JSON.stringify(m.RUBRIK_AWAL.sidang_akhir));"
                          " for (const g of ['komponen', 'komponen_bimbingan']) for (const k of r[g]) k.cpl = m.CPL_AWAL.sidang_akhir[g][k.kode];"
                          " console.log(JSON.stringify(r)); })"], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def nilai_js(r, pembimbing, penguji, luar, nilai):
    panel = [{"peran": "pembimbing", "nidn": n} for n in pembimbing] + [{"peran": "penguji", "nidn": n} for n in penguji]
    arg = json.dumps({"rubrik": r, "panel": panel, "nilai": nilai, "penguji_luar": luar})
    out = subprocess.run(["node", "--input-type=module", "-e",
                          f"import('{JS.as_uri()}').then(m => console.log(JSON.stringify(m.capaianCPL({arg}))))"],
                         capture_output=True, text=True, check=True)
    return {x["cpl"]: x["nilai"] for x in json.loads(out.stdout)}


pytestmark = pytest.mark.skipif(not shutil.which("node") or not JS.is_file(), reason="node atau site/penilaian-ta.js tidak ada")


def isi(r, nidn, bagian, vs):
    ks = r["komponen_bimbingan"] if bagian == "bimbingan" else r["komponen"]
    return {"nidn": nidn, "bagian": bagian, "nilai": {k["kode"]: v for k, v in zip(ks, vs)}}


@pytest.mark.parametrize("kasus", [
    dict(pb=["1"], pg=["2"], luar=None, n=[("1", "seminar", [80, 80, 80, 80, 80]), ("2", "seminar", [70, 60, 90, 50, 100]),
                                           ("1", "bimbingan", [90, 90, 90, 90])]),
    dict(pb=["1", "3"], pg=["2", "4"], luar="Ir. Luar", n=[("1", "seminar", [81.5, 77, 69, 90, 84]), ("3", "seminar", [73, 88, 91, 66, 70]),
                                                           ("2", "seminar", [55, 62.25, 71, 80, 77]), (None, "seminar", [90, 85, 80, 75, 70]),
                                                           ("1", "bimbingan", [88, 71, 93, 64]), ("3", "bimbingan", [77, 82, 59, 91]),
                                                           ("9", "seminar", [0, 0, 0, 0, 0])]),
    dict(pb=["1"], pg=["2"], luar=None, n=[("2", "seminar", [70, 60, 90, 50, 100])]),
])
def test_rumus_sama_dengan_js(kasus):
    r = rubrik()
    n = [isi(r, a, b, v) for a, b, v in kasus["n"]]
    assert capaian(r, kasus["pb"], kasus["pg"], kasus["luar"], n) == nilai_js(r, kasus["pb"], kasus["pg"], kasus["luar"], n)


def test_semester():
    assert semester_dari("2026-11-03", {"Ganjil": 1, "Genap": 2}) == ("2026/2027", "Ganjil", 20261)
    assert semester_dari("2027-02-28", {"Ganjil": 1, "Genap": 2}) == ("2026/2027", "Ganjil", 20261)
    assert semester_dari("2027-03-01", {"Ganjil": 1, "Genap": 2}) == ("2026/2027", "Genap", 20262)
    assert semester_dari("", None) is None


def tulis(folder, name, rows):
    pd.DataFrame(rows).to_csv(folder / f"{name}.csv", index=False)


def test_sidang_scores_dan_gabung(tmp_path):
    r = rubrik()
    r["komponen"][3]["cpl"] = ["E", "K"]   # K bukan CPL MK Tugas Akhir: tidak dihitung, dicatat
    tulis(tmp_path, "ref_mata_kuliah", [dict(kurikulum="K26", kode="41353", nama="Tugas Akhir", sks=4, semester=8, sifat="wajib", aktif="true"),
                                        dict(kurikulum="K26", kode="41301", nama="Kalkulus 1", sks=4, semester=1, sifat="wajib", aktif="true")])
    tulis(tmp_path, "ref_mk_cpl", [dict(kurikulum="K26", kode_mk="41353", cpl=c, bobot="") for c in "CEFHIJ"])
    tulis(tmp_path, "ta_rubrik", [dict(id=7, tahap="sidang_akhir", versi=1, komponen=json.dumps(r["komponen"]),
                                       komponen_bimbingan=json.dumps(r["komponen_bimbingan"]), bobot_penguji=40, bobot_bimbingan=50)])
    jd = lambda i, nim, tahap, ba, status="selesai": dict(id=i, tahap=tahap, nim=nim, tanggal="2026-12-01", pembimbing=json.dumps(["1"]),
                                                          penguji=json.dumps(["2"]), penguji_luar="", status=status, ba_ditetapkan=ba,
                                                          rubrik_id=7, nilai_akhir=80)
    tulis(tmp_path, "jadwal_ta", [jd(1, "104126001", "sidang_akhir", "2026-12-01T10:00:00+07:00"),
                                  jd(2, "104126002", "sidang_akhir", ""),                       # belum ditetapkan
                                  jd(3, "104126003", "seminar_proposal", "2026-12-01T10:00:00+07:00"),
                                  jd(4, "104126004", "sidang_akhir", "2026-12-01T10:00:00+07:00", "batal")])
    N = [isi(r, "1", "seminar", [80, 80, 80, 80, 80]), isi(r, "2", "seminar", [70, 60, 90, 50, 100]), isi(r, "1", "bimbingan", [90, 90, 90, 90])]
    tulis(tmp_path, "ta_nilai", [dict(id=i + 1, jadwal_id=j, bagian=n["bagian"], penilai_nidn=n["nidn"], nilai=json.dumps(n["nilai"]))
                                 for j in (1, 2, 3, 4) for i, n in enumerate(N)])
    mk, peta = load_reference(tmp_path)
    cfg = {"semester_order": {"Ganjil": 1, "Genap": 2}, "final_grades": {"curriculum_by_year": [{"until": "2025/2026", "curriculum": "K21"}]}}
    rows, ganti, catatan = sidang_scores(tmp_path, cfg, mk, peta)
    assert ganti == {("K26", "41353", "104126001")}
    assert sorted(rows["cpl"]) == list("CEFHIJ") and set(rows["nim"]) == {"104126001"}
    assert rows["weight"].round(6).tolist() == [round(4 / 6, 6)] * 6 and not rows["estimate"].any()
    assert rows["term"].iloc[0] == "2026/2027 Ganjil" and rows["term_order"].iloc[0] == 20261
    harap = capaian(r, ["1"], ["2"], None, [dict(n) for n in N])
    assert dict(zip(rows["cpl"], rows["score"])) == {c: v for c, v in harap.items() if c != "K"}
    assert any("K26 K" in c for c in catatan)
    # gabung: baris estimasi nilai akhir MK Tugas Akhir mahasiswa itu dibuang; MK lain dan mahasiswa lain tetap.
    est = pd.DataFrame([dict(file="f", curriculum="K26", course_code=k, course_name="", class_name="A", term="", term_order=0, nim=nim,
                             total_co=70, cpl="C", score=70, weight=1, estimate=True)
                        for k, nim in (("41353", "104126001"), ("41353", "104126009"), ("41301", "104126001"))])
    g = gabung(est, rows, ganti)
    assert len(g) == 2 + 6
    assert not ((g["course_code"] == "41353") & (g["nim"] == "104126001") & g["estimate"]).any()
    assert gabung(est, rows.iloc[0:0], set()).equals(est)


def test_tanpa_data_sidang(tmp_path):
    mk, peta = load_reference(tmp_path)
    rows, ganti, catatan = sidang_scores(tmp_path, {"final_grades": {}}, mk, peta)
    assert rows.empty and ganti == set() and catatan == []


def test_prepare_final_tanpa_folder_nilai_akhir(tmp_path):
    """Tanpa berkas nilai akhir: None bila tidak ada sidang; ada sidang ditetapkan -> hanya baris sidang."""
    from cpl.final_grades import prepare_final
    cfg = {"paths": {}, "semester_order": {"Ganjil": 1, "Genap": 2}, "thresholds": {"student": 60, "class_pct": 45},
           "final_grades": {"reference_dir": str(tmp_path), "curriculum_by_year": []}}
    assert prepare_final(cfg, tmp_path) is None
    test_sidang_scores_dan_gabung(tmp_path)   # menulis CSV contoh ke tmp_path
    f = prepare_final(cfg, tmp_path)
    assert f["files"] == [] and set(f["scores"]["cpl"]) == set("CEFHIJ") and f["ta_sidang"]["mahasiswa"] == 1
