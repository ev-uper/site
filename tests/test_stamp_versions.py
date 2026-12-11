"""stamp_versions: version on every local import (owner 2026-11-04; per file since 2026-12-01).

Fictitious site in tmp_path. Rules under test: each local reference carries the version of its target
(content of the target and everything it imports); VERSI is the site version; re-running changes nothing;
editing any file gives a new version (stylesheets included); module pages get the load-error
banner once; external URLs are left alone.
"""
import datetime as dt

import stamp_versions as sv

DAY1 = dt.date(2026, 11, 4)
DAY2 = dt.date(2026, 11, 5)


def site(tmp_path):
    (tmp_path / "skor.html").write_text(
        '<link href="https://fonts.example.org/css2?family=X" rel="stylesheet">\n'
        '<link rel="stylesheet" href="kepala.css">\n'
        '<script src="config.js"></script>\n'
        '<script src="https://cdn.example.org/lib.js"></script>\n'
        '<script type="module">\n'
        "import { a } from './a.js?v=lama';\n"
        "import { x } from 'https://cdn.example.org/x.js';\n"
        "const VERSI = '2026-11-03w';\n"
        "const m = await import('./a.js');\n"
        "</script>\n", encoding="utf-8")
    (tmp_path / "a.js").write_text("import { b } from './b.js';\nexport const a = 1;\n",
                                   encoding="utf-8")
    (tmp_path / "b.js").write_text("export const b = 2;\n", encoding="utf-8")
    (tmp_path / "index.html").write_text("<p>tanpa modul</p>\n", encoding="utf-8")
    return tmp_path


def run(path, day=DAY1):
    version, changed = sv.plan(path, day)
    for name, text in changed.items():
        sv.write(path / name, text)
    return version, changed


def versi(p):
    return sv.versi_berkas({f.name: f.read_text(encoding="utf-8") for f in p.iterdir() if f.is_file()})


def test_references_carry_the_version_of_their_target(tmp_path):
    p = site(tmp_path)
    v, _ = run(p)
    ver = versi(p)
    skor = (p / "skor.html").read_text(encoding="utf-8")
    assert v.startswith("2026-11-04-")
    assert f'src="config.js?v={v}"' in skor            # berkas tidak ada di site/: versi situs
    assert f'href="kepala.css?v={v}"' in skor
    assert f"from './a.js?v={ver['a.js']}'" in skor
    assert f"import('./a.js?v={ver['a.js']}')" in skor
    assert f"const VERSI = '{v}'" in skor
    assert f"from './b.js?v={ver['b.js']}'" in (p / "a.js").read_text(encoding="utf-8")
    assert ver["a.js"] != ver["b.js"]


def test_editing_a_module_moves_only_it_and_its_importers(tmp_path):
    """2026-12-01: satu suntingan tidak lagi mengganti versi semua berkas."""
    p = site(tmp_path)
    (p / "c.js").write_text("export const c = 0;", encoding="utf-8")
    (p / "lain.html").write_text("<head></head><script type='x'></script><script type=\"module\">import { c } from './c.js';</script>",
                                 encoding="utf-8")
    run(p)
    (p / "b.js").write_text("export const b = 3;", encoding="utf-8")
    _, changed = run(p, DAY2)
    assert {"skor.html", "a.js"} <= set(changed)
    assert "lain.html" not in changed and "c.js" not in changed


def test_side_effect_import_is_stamped(tmp_path):
    """mulai.html memakai import './menu.js' (cap tertinggal sebelum 2026-12-01)."""
    p = site(tmp_path)
    (p / "mulai.html").write_text("<head></head><script type=\"module\">import './b.js?v=lama';</script>", encoding="utf-8")
    run(p)
    assert f"import './b.js?v={versi(p)['b.js']}'" in (p / "mulai.html").read_text(encoding="utf-8")


def test_module_pages_get_preload_of_static_imports(tmp_path):
    p = site(tmp_path)
    (p / "halaman.html").write_text("<html><head><title>x</title></head><body><script type=\"module\">"
                                    "import { a } from './a.js'; const m = await import('./c.js');</script></body></html>",
                                    encoding="utf-8")
    (p / "c.js").write_text("export const c = 0;", encoding="utf-8")
    run(p)
    ver = versi(p)
    h = (p / "halaman.html").read_text(encoding="utf-8")
    blok = h[h.index("<!-- muat-awal"):h.index("<!-- /muat-awal -->")]
    assert f'<link rel="modulepreload" href="a.js?v={ver["a.js"]}">' in blok
    assert f'<link rel="modulepreload" href="b.js?v={ver["b.js"]}">' in blok      # berantai lewat a.js
    assert "c.js" not in blok                                                       # impor dinamis: tidak dimuat awal
    assert h.index("<!-- /muat-awal -->") < h.index("</head>")
    assert h.count("<!-- muat-awal") == 1
    run(p, DAY2)
    assert (p / "halaman.html").read_text(encoding="utf-8") == h                    # jalankan ulang: tetap


def test_external_urls_untouched(tmp_path):
    p = site(tmp_path)
    run(p)
    skor = (p / "skor.html").read_text(encoding="utf-8")
    assert 'src="https://cdn.example.org/lib.js"' in skor
    assert 'href="https://fonts.example.org/css2?family=X"' in skor
    assert "from 'https://cdn.example.org/x.js'" in skor


def test_rerun_is_a_no_op_even_on_another_day(tmp_path):
    p = site(tmp_path)
    v1, _ = run(p)
    v2, changed = run(p, DAY2)
    assert v2 == v1
    assert changed == {}


def test_editing_a_module_gives_a_new_version(tmp_path):
    p = site(tmp_path)
    v1, _ = run(p)
    (p / "b.js").write_text("export const b = 3;\n", encoding="utf-8")
    v2, changed = run(p, DAY2)
    assert v2 != v1 and v2.startswith("2026-11-05-")
    assert {"skor.html", "a.js"} <= set(changed)


def test_banner_added_once_to_module_pages_only(tmp_path):
    p = site(tmp_path)
    run(p)
    run(p, DAY2)
    skor = (p / "skor.html").read_text(encoding="utf-8")
    assert skor.count("d.id = 'galat-muat'") == 1
    assert skor.index("galat-muat") < skor.index('<script type="module">')
    assert "galat-muat" not in (p / "index.html").read_text(encoding="utf-8")


def test_subfolder_modules_are_stamped_and_fingerprinted(tmp_path):
    """Instrument modules live in site/instrumen/<id>/ (owner 2026-11-24)."""
    p = site(tmp_path)
    v0, _ = run(p)
    sub = p / "instrumen" / "x"
    sub.mkdir(parents=True)
    (sub / "c.js").write_text("import { a } from '../../a.js';\nexport const c = 1;\n", encoding="utf-8")
    (p / "b.js").write_text("export * from './instrumen/x/c.js';\nexport const b = 2;\n", encoding="utf-8")
    v1, changed = run(p, DAY2)
    assert v1 != v0
    assert "instrumen/x/c.js" in changed
    ver = sv.versi_berkas({f.relative_to(p).as_posix(): f.read_text(encoding="utf-8") for f in p.rglob("*") if f.is_file()})
    assert f"from '../../a.js?v={ver['a.js']}'" in (sub / "c.js").read_text(encoding="utf-8")
    assert f"from './instrumen/x/c.js?v={ver['instrumen/x/c.js']}'" in (p / "b.js").read_text(encoding="utf-8")
    # editing only the nested module moves the version too
    (sub / "c.js").write_text((sub / "c.js").read_text(encoding="utf-8").replace("c = 1", "c = 2"),
                              encoding="utf-8")
    v2, _ = run(p, DAY2)
    assert v2 != v1


def test_flat_site_version_unchanged_by_recursive_scan(tmp_path):
    """Keys of top-level files are the bare name, as before 2026-11-24."""
    p = site(tmp_path)
    files = {f.name: f.read_text(encoding="utf-8") for f in p.iterdir() if f.is_file()}
    v, _ = sv.plan(p, DAY1)
    assert v == f"{DAY1:%Y-%m-%d}-{sv.fingerprint({n: sv.add_banner(n, t) for n, t in files.items()})}"


def test_check_mode_reports_without_writing(tmp_path, capsys):
    p = site(tmp_path)
    before = (p / "skor.html").read_text(encoding="utf-8")
    assert sv.main(["--check", "--site", str(p)]) == 1
    assert (p / "skor.html").read_text(encoding="utf-8") == before
    assert sv.main(["--site", str(p)]) == 0
    assert sv.main(["--check", "--site", str(p)]) == 0


def test_apps_script_version_stamped_and_mirrored(tmp_path):
    """184 (pemilik 2026-11-26): KODE_VERSI di Code.gs = sidik isi; site/versi-apps-script.js memuat nilai sama; ulang = tetap;
    isi Code.gs berubah = versi baru; tanpa Code.gs dilewati."""
    s = tmp_path / "site"; s.mkdir(); (tmp_path / "apps-script").mkdir()
    gs = tmp_path / "apps-script" / "Code.gs"
    assert sv.apps_script_plan(s) == (None, {})
    gs.write_text("var KODE_VERSI = '';\nfunction a() {}\n", encoding="utf-8")
    v1, ubah = sv.apps_script_plan(s)
    assert len(v1) == 8 and set(p.name for p in ubah) == {"Code.gs", "versi-apps-script.js"}
    for p, t in ubah.items():
        sv.write(p, t)
    assert f"var KODE_VERSI = '{v1}';" in gs.read_text(encoding="utf-8")
    assert f"export const VERSI_APPS_SCRIPT = '{v1}';" in (s / "versi-apps-script.js").read_text(encoding="utf-8")
    assert sv.apps_script_plan(s) == (v1, {})
    gs.write_text(gs.read_text(encoding="utf-8").replace("function a() {}", "function a() { return 1; }"), encoding="utf-8")
    v2, ubah2 = sv.apps_script_plan(s)
    assert v2 != v1 and ubah2
