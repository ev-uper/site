"""Skrip di dalam halaman site/*.html harus lolos pemeriksaan sintaks (node --check).

Asal: 2026-11-25, `let TAB` dideklarasikan dua kali di pengajuan-mahasiswa.html (patch 174) sehingga seluruh skrip
halaman gagal dimuat ("Memuat…" terus) tanpa satu pun uji yang gagal: uji JS hanya memuat berkas .js.
Pemeriksaan sintaks saja (redeklarasi, kurung, dsb.), tidak menjalankan kode dan tidak mengambil impor.
"""
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
pytestmark = pytest.mark.skipif(not shutil.which("node"), reason="node tidak ada")

SKRIP = re.compile(r"<script(?P<atr>[^>]*)>(?P<isi>.*?)</script>", re.S | re.I)


def skrip_halaman(p: Path):
    for m in SKRIP.finditer(p.read_text(encoding="utf-8")):
        atr, isi = m.group("atr"), m.group("isi")
        if re.search(r"\bsrc\s*=", atr) or not isi.strip():
            continue
        jenis = re.search(r'type\s*=\s*["\']?([^"\'\s>]+)', atr)
        jenis = jenis.group(1).lower() if jenis else "text/javascript"
        if jenis == "module":
            yield ".mjs", isi
        elif jenis in ("text/javascript", "application/javascript"):
            yield ".cjs", isi
        # application/ld+json, importmap, dst.: bukan JavaScript.


HALAMAN = sorted(SITE.glob("*.html"))


@pytest.mark.parametrize("hal", HALAMAN, ids=[p.name for p in HALAMAN])
def test_skrip_halaman_lolos_node_check(hal, tmp_path):
    for i, (akhiran, isi) in enumerate(skrip_halaman(hal)):
        f = tmp_path / f"{hal.stem}-{i}{akhiran}"
        f.write_text(isi, encoding="utf-8")
        r = subprocess.run(["node", "--check", str(f)], capture_output=True, text=True, encoding="utf-8")
        assert r.returncode == 0, f"{hal.name} skrip ke-{i + 1}:\n{r.stderr[-1500:]}"


def test_menemukan_redeklarasi(tmp_path):
    """Uji ini sendiri harus menangkap kasus 2026-11-25."""
    hal = tmp_path / "x.html"
    hal.write_text('<script type="module">let TAB = 1;\nlet TAB = 2;</script>', encoding="utf-8")
    (akhiran, isi), = list(skrip_halaman(hal))
    f = tmp_path / f"x{akhiran}"; f.write_text(isi, encoding="utf-8")
    r = subprocess.run(["node", "--check", str(f)], capture_output=True, text=True)
    assert r.returncode != 0 and "already been declared" in r.stderr
