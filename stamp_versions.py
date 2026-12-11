"""Cap versi pada semua impor lokal di site/ (pemilik 2026-11-04).

GitHub Pages menyajikan berkas dengan max-age 600, jadi browser bisa
mencampur halaman baru dengan modul lama dari cache. Tanpa ekspor yang
dicari, modul gagal diam-diam dan halaman kosong (kejadian 03j,
2026-11-03). Karena itu setiap impor lokal membawa ?v=<versi> yang sama:

    from './x.js?v=V'    import('./x.js?v=V')    <script src="x.js?v=V">
    <link href="x.css?v=V">

dan `const VERSI = 'V'` (label versi di skor.html) ikut V.

V = <tanggal>-<sidik isi>, sidik dihitung dari semua .html/.js di site/ (termasuk subfolder)
dengan cap versinya dibuang. Selama isi tidak berubah, V tetap: menjalankan
skrip ini berulang kali tidak mengubah berkas. Isi berubah -> V baru, jadi
browser mengambil semua modul baru sekaligus.

Halaman bermodul yang belum punya pesan galat muat (#galat-muat) diberi
BANNER, supaya galat tampil sebagai pesan, bukan halaman kosong.

Versi Apps Script (pemilik 2026-11-26): `var KODE_VERSI = '...'` di apps-script/Code.gs diisi sidik isi
Code.gs (8 heksadesimal, baris KODE_VERSI sendiri dibuang dulu), dan site/versi-apps-script.js memuat nilai yang
sama. Apps Script mengirim KODE_VERSI di laporan kesehatan per jam; Dasbor membandingkannya dengan
versi-apps-script.js, jadi Code.gs yang belum ditempel ulang di editor Apps Script terlihat. Code.gs dicari di
<site>/../apps-script/Code.gs; tidak ada = dilewati.

Versi per berkas (pemilik 2026-12-01, "kenapa membuka tautan terkadang lama"): sebelumnya satu V untuk semua impor, jadi
satu suntingan membuat peramban mengunduh ulang SEMUA modul setiap push. Sekarang tiap rujukan lokal membawa versi berkas
tujuannya: sidik isi berkas itu bersama semua berkas yang diimpornya (berantai, tanpa cap). Berkas yang berubah, dan
berkas yang (berantai) mengimpornya, mendapat versi baru; yang lain tetap di cache. Tetap tidak ada modul campuran: modul
yang dependensinya berubah ikut berganti versi. VERSI (label skor.html) tetap <tanggal>-<sidik seluruh situs>.
Muat-awal: halaman bermodul mendapat <link rel="modulepreload"> untuk semua modul yang diimpor statis (berantai), di blok
<!-- muat-awal --> sebelum </head>, supaya peramban meminta semuanya sekaligus, bukan berantai satu per satu.
Dijalankan otomatis oleh install.py dan workflow Bangun situs. Manual:
    python stamp_versions.py            cap berkas di site/
    python stamp_versions.py --check    hanya laporkan; kode 1 bila belum dicap
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import os
import posixpath
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent / "site"

BANNER = """<script>
// Galat saat memuat skrip (mis. modul lama dari cache bercampur dengan
// halaman baru) ditampilkan sebagai pesan, bukan halaman kosong.
addEventListener('error', function (e) {
  if (document.getElementById('galat-muat')) return;
  var d = document.createElement('div');
  d.id = 'galat-muat';
  d.style.cssText = 'margin:16px;padding:12px 14px;border:1px solid var(--merah);' +
    'background:var(--merah-m3);color:var(--ink);font:14px/1.5 system-ui,sans-serif';
  d.textContent = 'Halaman gagal dimuat: ' + (e.message || 'galat skrip') +
    '. Tekan Ctrl+Shift+R untuk memuat ulang tanpa cache; bila tetap muncul, kirim pesan ini ke admin.';
  document.body.insertBefore(d, document.body.firstChild);
});
</script>
"""

# from './x.js'  /  import('./x.js')  (kutip tunggal, seperti seluruh site/).
# Sejak 2026-11-24 juga subfolder dan naik folder: './instrumen/<id>/x.js',
# '../../x.js' (modul instrumen di site/instrumen/<id>/, pemilik 2026-11-24).
# 2026-12-01: juga impor efek-samping import './x.js' (mulai.html: cap menu.js tertinggal sejak 2026-11-29).
IMPORT = re.compile(
    r"""(from\s+|import\(|import\s+)'((?:\./|(?:\.\./)+)(?:[A-Za-z0-9_\-]+/)*[A-Za-z0-9_\-]+\.js)(?:\?v=[^']*)?'""")
# <script src="x.js">  (berkas lokal saja: tanpa garis miring atau skema)
SCRIPT_SRC = re.compile(r"""(<script\b[^>]*\bsrc=")([A-Za-z0-9_\-]+\.js)(?:\?v=[^"]*)?(")""")
# <link rel="stylesheet" href="x.css">  (kepala.css, 2026-11-04)
LINK_HREF = re.compile(r"""(<link\b[^>]*\bhref=")([A-Za-z0-9_\-]+\.css)(?:\?v=[^"]*)?(")""")
VERSI = re.compile(r"const VERSI = '[^']*'")
MUAT_AWAL = re.compile(r"<!-- muat-awal[^>]*-->.*?<!-- /muat-awal -->\n?", re.S)
MODULE_TAG = '<script type="module">'


def stamp(text: str, version: str) -> str:
    """Set every local import and VERSI in one file to `version`."""
    text = IMPORT.sub(lambda m: f"{m.group(1)}'{m.group(2)}?v={version}'", text)
    for pola in (SCRIPT_SRC, LINK_HREF):
        text = pola.sub(lambda m: f"{m.group(1)}{m.group(2)}?v={version}{m.group(3)}", text)
    return VERSI.sub(f"const VERSI = '{version}'", text)


def polos(text: str) -> str:
    """Isi tanpa cap versi dan tanpa blok muat-awal (keduanya turunan dari isi)."""
    return MUAT_AWAL.sub("", stamp(text, ""))


def rujukan(name: str, text: str) -> list[tuple[str, str]]:
    """[(jenis, path relatif site/)] rujukan lokal satu berkas; jenis 'statis' (from / import '...'), 'dinamis'
    (import()), 'aset' (<script src>, <link href>)."""
    d = posixpath.dirname(name)
    out = []
    for m in IMPORT.finditer(text):
        out.append(("dinamis" if m.group(1).startswith("import(") else "statis", posixpath.normpath(posixpath.join(d, m.group(2)))))
    for pola in (SCRIPT_SRC, LINK_HREF):
        out += [("aset", posixpath.normpath(posixpath.join(d, m.group(2)))) for m in pola.finditer(text)]
    return out


def versi_berkas(files: dict[str, str]) -> dict[str, str]:
    """Versi tiap berkas: sidik isi polos berkas itu dan semua yang dirujuknya (berantai; aman untuk impor melingkar)."""
    isi = {n: polos(t) for n, t in files.items()}
    dep = {n: {p for _, p in rujukan(n, t) if p in files} for n, t in files.items()}
    out = {}
    for n in files:
        lihat, tumpuk = {n}, [n]
        while tumpuk:
            for p in dep[tumpuk.pop()]:
                if p not in lihat:
                    lihat.add(p); tumpuk.append(p)
        h = hashlib.sha256()
        for k in sorted(lihat):
            h.update(k.encode()); h.update(b"\0"); h.update(isi[k].encode()); h.update(b"\0")
        out[n] = h.hexdigest()[:8]
    return out


def cap_berkas(name: str, text: str, ver: dict[str, str], cadangan: str) -> str:
    """Cap tiap rujukan lokal dengan versi berkas tujuannya (tujuan tidak dikenal: versi situs)."""
    d = posixpath.dirname(name)
    v = lambda raw: ver.get(posixpath.normpath(posixpath.join(d, raw)), cadangan)
    text = IMPORT.sub(lambda m: f"{m.group(1)}'{m.group(2)}?v={v(m.group(2))}'", text)
    for pola in (SCRIPT_SRC, LINK_HREF):
        text = pola.sub(lambda m: f"{m.group(1)}{m.group(2)}?v={v(m.group(2))}{m.group(3)}", text)
    return VERSI.sub(f"const VERSI = '{cadangan}'", text)


def muat_awal(name: str, text: str, files: dict[str, str], ver: dict[str, str]) -> str:
    """Blok modulepreload untuk halaman bermodul: semua modul .js yang diimpor statis, berantai."""
    text = MUAT_AWAL.sub("", text)
    if not name.endswith(".html") or MODULE_TAG not in text or "</head>" not in text:
        return text
    urut, lihat, antre = [], set(), [p for j, p in rujukan(name, text) if j == "statis" and p in files]
    while antre:
        p = antre.pop(0)
        if p in lihat or not p.endswith(".js"):
            continue
        lihat.add(p); urut.append(p)
        antre += [q for j, q in rujukan(p, files[p]) if j == "statis" and q in files]
    if not urut:
        return text
    d = posixpath.dirname(name) or "."
    baris = "".join(f'<link rel="modulepreload" href="{posixpath.relpath(p, d)}?v={ver[p]}">\n' for p in urut)
    blok = "<!-- muat-awal: dibuat stamp_versions.py; jangan disunting tangan -->\n" + baris + "<!-- /muat-awal -->\n"
    i = text.index("</head>")
    return text[:i] + blok + text[i:]


def add_banner(name: str, text: str) -> str:
    """Insert BANNER before the first module script of a page that lacks it."""
    if not name.endswith(".html") or MODULE_TAG not in text:
        return text
    if 'id="galat-muat"' in text or "getElementById('galat-muat')" in text:
        return text
    i = text.index(MODULE_TAG)
    return text[:i] + BANNER + text[i:]


def fingerprint(files: dict[str, str]) -> str:
    """Hash of all files with their version stamps removed."""
    h = hashlib.sha256()
    for name in sorted(files):
        h.update(name.encode())
        h.update(b"\0")
        h.update(polos(files[name]).encode())
        h.update(b"\0")
    return h.hexdigest()[:6]


def current_version(files: dict[str, str]) -> str | None:
    for text in files.values():
        m = re.search(r"const VERSI = '([^']*)'", text)
        if m:
            return m.group(1)
    return None


def plan(site: Path, today: dt.date) -> tuple[str, dict[str, str]]:
    """Return the version and the files whose content would change.

    Keys are paths relative to site/ ('a.js', 'instrumen/lam-teknik-s1/b.js');
    top-level keys equal the bare name, so adding subfolders does not shift
    the fingerprint of an unchanged flat site."""
    old = {p.relative_to(site).as_posix(): p.read_text(encoding="utf-8")
           for p in sorted(site.rglob("*")) if p.is_file() and p.suffix in (".html", ".js", ".css")}
    with_banner = {n: add_banner(n, t) for n, t in old.items()}
    fp = fingerprint(with_banner)
    cur = current_version(old)
    version = cur if cur and cur.endswith("-" + fp) else f"{today:%Y-%m-%d}-{fp}"
    ver = versi_berkas(with_banner)
    new = {n: muat_awal(n, cap_berkas(n, t, ver, version), with_banner, ver) for n, t in with_banner.items()}
    return version, {n: t for n, t in new.items() if t != old[n]}


KODE_VERSI = re.compile(r"var KODE_VERSI = '[^']*';")
VERSI_AS = "versi-apps-script.js"


def apps_script_plan(site: Path) -> tuple[str | None, dict[Path, str]]:
    """Versi Code.gs dan berkas yang berubah ({path: isi baru}); (None, {}) bila Code.gs atau KODE_VERSI tidak ada."""
    code = site.parent / "apps-script" / "Code.gs"
    if not code.is_file():
        return None, {}
    text = code.read_text(encoding="utf-8")
    if not KODE_VERSI.search(text):
        return None, {}
    # read_text sudah menyatukan akhir baris (CRLF -> LF), jadi sidik sama di semua komputer.
    versi = hashlib.sha256(KODE_VERSI.sub("var KODE_VERSI = '';", text).encode()).hexdigest()[:8]
    js = ("// Dibuat stamp_versions.py dari apps-script/Code.gs (pemilik 2026-11-26); jangan disunting tangan.\n"
          f"export const VERSI_APPS_SCRIPT = '{versi}';\n")
    baru = {code: KODE_VERSI.sub(f"var KODE_VERSI = '{versi}';", text), site / VERSI_AS: js}
    return versi, {p: t for p, t in baru.items() if not p.is_file() or p.read_text(encoding="utf-8") != t}


def write(path: Path, text: str) -> None:
    tmp = path.with_name(path.name + ".new")
    tmp.write_text(text, encoding="utf-8", newline="\n")
    os.replace(tmp, path)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true",
                    help="hanya laporkan; kode 1 bila ada berkas yang belum dicap")
    ap.add_argument("--site", type=Path, default=SITE, help=argparse.SUPPRESS)
    a = ap.parse_args(argv)

    versi_as, ubah_as = apps_script_plan(a.site)
    if versi_as:
        print(f"  Versi Apps Script: {versi_as}")
        for path in sorted(ubah_as):
            print(f"    {'perlu dicap' if a.check else 'dicap'} : {path.name}")
        if not a.check:
            for path, text in ubah_as.items():
                write(path, text)
    version, changed = plan(a.site, dt.date.today())
    print(f"  Versi halaman : {version}")
    if not changed:
        print("  Cap versi sudah sesuai; tidak ada berkas yang diubah.")
        return 1 if a.check and ubah_as else 0
    for name in sorted(changed):
        print(f"    {'perlu dicap' if a.check else 'dicap'} : {name}")
    if a.check:
        return 1
    for name, text in changed.items():
        write(a.site / name, text)
    print(f"  {len(changed)} berkas dicap.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
