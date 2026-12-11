"""Capaian CPL dari penilaian sidang akhir TA di situs (181, pemilik 2026-11-25).

Sumber: cadangan jadwal_ta, ta_nilai, ta_rubrik (Supabase; final_grades.reference_dir, sama dengan peta MK-CPL).
Aturan (pemilik 2026-11-25):
  - hanya sidang akhir yang berita acaranya ditetapkan (ba_ditetapkan) dan tidak batal;
  - capaian CPL X = rata-rata berbobot nilai komponen form bertanda X; bobot = bobot bagian (penguji, pembimbing saat
    sidang, proses bimbingan) x bobot komponen; tiap bagian memakai rata-rata penilainya per komponen. Rumus sama
    persis dengan capaianCPL di site/penilaian-ta.js (diuji silang di tests/test_cpl_ta_sidang.py);
  - penilai dihitung menurut panel jadwal (pembimbing/penguji); nilai tanpa NIDN = penguji luar bila jadwal punya;
  - capaian ini MENGGANTIKAN estimasi "nilai akhir MK Tugas Akhir dibagi rata ke CPL-nya" untuk mahasiswa yang sama;
    bobot MK di CPL tetap SKS x porsi peta MK-CPL; baris ditandai estimate=False (penilaian langsung per komponen).
  - CPL yang ditandai di form tetapi tidak dipikul MK Tugas Akhir di peta MK-CPL tidak dihitung (dicatat).
"""
from pathlib import Path
import json
import re

import pandas as pd

from .final_grades import curriculum_for, norm_name, shares

COLS = ["file", "curriculum", "course_code", "course_name", "class_name", "term", "term_order", "nim", "total_co",
        "cpl", "score", "weight", "estimate"]
NAMA_MK_TA = norm_name("Tugas Akhir")


def _baca(folder, name):
    p = Path(folder) / f"{name}.csv"
    if not p.is_file() or p.stat().st_size <= 2:
        return []
    return pd.read_csv(p, dtype=str, keep_default_na=False).to_dict("records")


def _json(v, bawaan):
    if isinstance(v, (list, dict)):
        return v
    try:
        return json.loads(v) if str(v).strip() else bawaan
    except (TypeError, ValueError):
        return bawaan


def _angka(v, bawaan=None):
    try:
        return float(v)
    except (TypeError, ValueError):
        return bawaan


def bulat(x):
    """Sama dengan bulat() di site/penilaian-ta.js: Math.round((x + EPSILON) * 100) / 100."""
    import math
    return math.floor((x + 2.220446049250313e-16) * 100 + 0.5) / 100


def bobot_bagian(r):
    penguji = _angka(r.get("bobot_penguji"), 40.0)
    bimbingan = _angka(r.get("bobot_bimbingan"), 0.0)
    return {"penguji": penguji, "bimbingan": bimbingan, "pembimbing": bulat(100 - penguji - bimbingan)}


def capaian(rubrik, pembimbing, penguji, penguji_luar, nilai):
    """{cpl: capaian}. rubrik: {komponen, komponen_bimbingan, bobot_penguji, bobot_bimbingan};
    nilai: [{bagian, nidn, nilai: {kode: angka}}]. Cermin capaianCPL (site/penilaian-ta.js)."""
    luar = bool(str(penguji_luar or "").strip())
    w = bobot_bagian(rubrik)
    pg, pb = set(penguji), set(pembimbing)
    sem = [n for n in nilai if (n.get("bagian") or "seminar") == "seminar"]
    bim = [n for n in nilai if n.get("bagian") == "bimbingan"]
    bagian = [([n for n in sem if (n.get("nidn") and n["nidn"] in pg) or (not n.get("nidn") and luar)], rubrik.get("komponen"), w["penguji"]),
              ([n for n in sem if n.get("nidn") and n["nidn"] in pb], rubrik.get("komponen"), w["pembimbing"]),
              ([n for n in bim if n.get("nidn") and n["nidn"] in pb], rubrik.get("komponen_bimbingan"), w["bimbingan"])]
    jml, bobot = {}, {}
    for xs, komponen, b in bagian:
        if not b > 0 or not xs:
            continue
        for k in komponen or []:
            if not k.get("cpl"):
                continue
            v = [n["nilai"][k["kode"]] for n in xs if isinstance((n.get("nilai") or {}).get(k["kode"]), (int, float))]
            if not v:
                continue
            r, bb = sum(v) / len(v), b * float(k["bobot"])
            for c in k["cpl"]:
                jml[c] = jml.get(c, 0.0) + r * bb
                bobot[c] = bobot.get(c, 0.0) + bb
    return {c: bulat(jml[c] / bobot[c]) for c in sorted(jml)}


def semester_dari(tanggal, urutan):
    """'2026-11-03' -> ('2026/2027', 'Ganjil', term_order); Ganjil September-Februari, Genap Maret-Agustus (138)."""
    m = re.match(r"^(\d{4})-(\d{2})", str(tanggal or ""))
    if not m:
        return None
    y, b = int(m[1]), int(m[2])
    awal, sem = (y, "Ganjil") if b >= 9 else (y - 1, "Ganjil") if b <= 2 else (y - 1, "Genap")
    so = {str(k).casefold(): int(v) for k, v in (urutan or {"Ganjil": 1, "Genap": 2}).items()}
    return f"{awal}/{awal + 1}", sem, awal * 10 + so.get(sem.casefold(), 0)


def sidang_scores(folder, cfg, mk, peta):
    """(DataFrame berbentuk final_scores, {(kurikulum, kode_mk, nim)} yang digantikan, catatan [teks tanpa NIM])."""
    fg = cfg.get("final_grades") or {}
    J = [j for j in _baca(folder, "jadwal_ta") if j.get("tahap") == "sidang_akhir" and str(j.get("ba_ditetapkan", "")).strip()
         and j.get("status") != "batal" and str(j.get("nim", "")).strip()]
    catatan = []
    if not J:
        return pd.DataFrame(columns=COLS), set(), catatan
    R = _baca(folder, "ta_rubrik")
    for r in R:
        r["komponen"] = _json(r.get("komponen"), [])
        r["komponen_bimbingan"] = _json(r.get("komponen_bimbingan"), [])
        r["versi"] = int(_angka(r.get("versi"), 0))
    N = {}
    for n in _baca(folder, "ta_nilai"):
        N.setdefault(str(n.get("jadwal_id")), []).append({"bagian": n.get("bagian") or "seminar", "nidn": n.get("penilai_nidn") or None,
                                                          "nilai": _json(n.get("nilai"), {})})
    sh = shares(peta)
    aktif = mk[(mk.get("aktif", pd.Series(["true"] * len(mk))).astype(str).str.lower() == "true")
               & (mk["nama"].map(norm_name) == NAMA_MK_TA)] if len(mk) else mk
    prefixes = [str(p) for p in (fg.get("student_id_prefixes") or [])]
    rows, ganti, luar_peta = [], set(), set()
    for j in J:
        rub = next((r for r in R if str(r.get("id")) == str(j.get("rubrik_id"))), None) if str(j.get("rubrik_id", "")).strip() else None
        rub = rub or max((r for r in R if r.get("tahap") == "sidang_akhir"), key=lambda r: r["versi"], default=None)
        smt = semester_dari(j.get("tanggal"), cfg.get("semester_order"))
        if not rub or not smt:
            continue
        nim = str(j["nim"]).strip()
        if prefixes and not any(nim.startswith(p) for p in prefixes):
            continue
        kur = curriculum_for(int(smt[0][:4]), fg.get("curriculum_by_year") or []) or (aktif["kurikulum"].iloc[0] if len(aktif) else None)
        ta = mk[(mk["kurikulum"] == kur) & (mk["nama"].map(norm_name) == NAMA_MK_TA)] if kur else mk.iloc[0:0]
        if len(ta) != 1:
            catatan.append(f"MK Tugas Akhir {kur or '(kurikulum?)'} tidak ditemukan tunggal di Data prodi; sidang {j.get('tanggal')} dilewati")
            continue
        kode, porsi = ta["kode"].iloc[0], dict(sh.get((kur, ta["kode"].iloc[0]), []))
        c = capaian(rub, _json(j.get("pembimbing"), []), _json(j.get("penguji"), []), j.get("penguji_luar"), N.get(str(j.get("id")), []))
        for cpl, skor in c.items():
            if cpl not in porsi:
                luar_peta.add(f"{kur} {cpl}")
                continue
            rows.append({"file": f"Sidang TA {j.get('tanggal')}", "curriculum": kur, "course_code": kode, "course_name": ta["nama"].iloc[0],
                         "class_name": "sidang akhir", "term": f"{smt[0]} {smt[1]}", "term_order": smt[2], "nim": nim,
                         "total_co": _angka(j.get("nilai_akhir"), 0.0), "cpl": cpl, "score": skor,
                         "weight": float(ta["sks"].iloc[0]) * porsi[cpl], "estimate": False})
        if c:
            ganti.add((kur, kode, nim))
    if luar_peta:
        catatan.append("tanda CPL di form sidang yang bukan CPL MK Tugas Akhir (tidak dihitung): " + ", ".join(sorted(luar_peta)))
    return pd.DataFrame(rows, columns=COLS), ganti, catatan


def gabung(final_scores_df, ta_rows, ganti):
    """Baris nilai akhir MK Tugas Akhir milik mahasiswa yang punya capaian sidang dibuang, lalu baris sidang ditambahkan."""
    if not ganti:
        return final_scores_df
    kunci = list(zip(final_scores_df["curriculum"], final_scores_df["course_code"], final_scores_df["nim"].astype(str)))
    sisa = final_scores_df[[k not in ganti for k in kunci]]
    return pd.concat([sisa, ta_rows], ignore_index=True) if len(sisa) else ta_rows.reset_index(drop=True)
