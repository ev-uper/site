"""cv-data does not depend on heslab-core: set what heslab_core sets (2026-11-29).

openpyxl with lxml crashed in Workbook() on Python 3.14 (heslab-irrigation 2026-11-29, 3/3); without lxml it is
clean. Must run before any test imports openpyxl."""
import os

os.environ.setdefault("OPENPYXL_LXML", "False")
