"""Integration tests for doxtr-html-layout-grid, search index, and TRON Easter egg."""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest
from sphinx.application import Sphinx

from doxtr_theme_core import get_contrast_ratio


def _build_sphinx(srcdir: Path, outdir: Path) -> Sphinx:
    app = Sphinx(
        srcdir=str(srcdir),
        confdir=str(srcdir),
        outdir=str(outdir),
        doctreedir=str(outdir.parent / "doctrees"),
        buildername="html",
        freshenv=True,
    )
    app.build()
    return app


def test_grid_html_layout_standalone_tokens_nav_and_search(tmp_path: Path) -> None:
    src = tmp_path / "src"
    out = tmp_path / "out"
    src.mkdir()

    (src / "conf.py").write_text(
        """
extensions = ["doxtr_html_layout_grid"]
html_theme = "doxtr_grid"
project = "Grid Docs"
html_theme_options = {
    "repo_url": "https://github.com/doxtr/dox",
}
""",
        encoding="utf-8",
    )
    (src / "index.rst").write_text(
        """
Grid Manual
===========

.. toctree::
   :maxdepth: 2

   telemetry
   arcade
""",
        encoding="utf-8",
    )
    (src / "telemetry.rst").write_text(
        """
Telemetry Systems
=================

Optical Bus
-----------

König tested the optical relay across Straße sectors and Café terminals.

.. note::

   Verify sector boundaries before initializing light cycles.
""",
        encoding="utf-8",
    )
    (src / "arcade.rst").write_text(
        """
Arcade Protocols
================

.. code-block:: python

   def cycle_speed(level: int = 2) -> int:
       return 8 + level * 2
""",
        encoding="utf-8",
    )

    _build_sphinx(src, out)

    index_html = (out / "index.html").read_text(encoding="utf-8")
    # Stylesheet loaded exactly once via theme.conf
    assert index_html.count("doxtr-grid.css") == 1
    assert "doxtr-tokens.css" in index_html
    assert "doxtr-core.css" in index_html
    assert "doxtr-grid-game.js" in index_html
    assert "doxtr-search-index.js" in index_html
    assert index_html.index("doxtr-search-index.js") < index_html.index("doxtr-search.js")

    # Core author contracts preserved
    assert "Grid Docs" in index_html
    assert 'data-doxtr-theme-shortcut="t"' in index_html
    assert 'data-doxtr-search-shortcut="/"' in index_html
    assert "data-doxtr-social-menu" in index_html
    assert "data-doxtr-tron-modal" in index_html
    assert "doxtr-announcement" not in index_html
    assert 'data-nav-expand="current_subtree"' in index_html

    # CSS safety: no `in oklch`, sharp 0px radius override present
    grid_css = (out / "_static" / "doxtr-grid.css").read_text(encoding="utf-8")
    assert "in oklch" not in grid_css.lower()
    assert "--doxtr-radius: 0px;" in grid_css

    # Search index built with orthography folding
    search_json = json.loads((out / "_static" / "doxtr-search-index.json").read_text(encoding="utf-8"))
    assert "konig" in search_json["postings"]
    assert "koenig" in search_json["postings"]
    assert "strasse" in search_json["postings"]
    assert "cafe" in search_json["postings"]
    assert (out / "_static" / "doxtr-search-index.js").is_file()


def test_grid_html_with_grid_brand_theme_and_wcag_aa(tmp_path: Path) -> None:
    pytest.importorskip("doxtr_theme_grid")

    src = tmp_path / "src"
    out = tmp_path / "out"
    src.mkdir()

    (src / "conf.py").write_text(
        """
extensions = ["doxtr_theme_grid"]
project = "The Grid Docs"
html_context = {"doxtr_xlink_global_search": True}
html_theme_options = {"announcement_banner": "GRID SECTOR ONLINE"}
""",
        encoding="utf-8",
    )
    (src / "index.rst").write_text(
        """
System Overview
===============

Welcome to the Grid.
""",
        encoding="utf-8",
    )

    app = _build_sphinx(src, out)
    assert app.config.html_theme == "doxtr_grid"
    assert app.config.doxtr_active_brand == "grid"

    html = (out / "index.html").read_text(encoding="utf-8")
    assert "GRID SECTOR ONLINE" in html
    assert "doxtr-announcement" in html
    assert "data-doxtr-open-xlink-search" in html
    assert "XLink bookmarks" in html
    assert 'data-doxtr-brand="grid"' in html

    tokens_css = (out / "_static" / "doxtr-tokens.css").read_text(encoding="utf-8")
    assert "#FF8300" in tokens_css
    assert "#00D8FF" in tokens_css
    assert "Orbitron" in tokens_css

    dark_match = re.search(
        r"@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{(.*?)\}",
        tokens_css,
        re.DOTALL,
    )
    assert dark_match is not None
    dd = dict(re.findall(r"(--dd-[a-z0-9-]+)\s*:\s*([^;]+);", dark_match.group(1)))
    assert get_contrast_ratio(dd["--dd-on-primary"], dd["--dd-primary"]) >= 4.5
    assert get_contrast_ratio(dd["--dd-text"], dd["--dd-bg"]) >= 7.0
    assert get_contrast_ratio(dd["--dd-secondary"], dd["--dd-bg"]) >= 7.0


def test_grid_can_disable_tron_easter_egg_and_use_short_alias(tmp_path: Path) -> None:
    src = tmp_path / "src"
    out = tmp_path / "out"
    src.mkdir()

    (src / "conf.py").write_text(
        """
extensions = ["doxtr_html_layout_grid"]
html_theme = "grid"
project = "No Egg Grid"
html_theme_options = {"enable_tron_easter_egg": False}
""",
        encoding="utf-8",
    )
    (src / "index.rst").write_text("Title\n=====\n\nBody.\n", encoding="utf-8")

    _build_sphinx(src, out)
    html = (out / "index.html").read_text(encoding="utf-8")
    assert "data-doxtr-tron-modal" not in html


def test_grid_sidebar_nav_collapse_and_active_css_rules(tmp_path: Path) -> None:
    from doxtr_html_layout_grid import __version__

    assert __version__ == "0.1.1"
    grid_css = (
        Path(__file__).resolve().parent.parent
        / "doxtr_html_layout_grid"
        / "static"
        / "doxtr-grid.css"
    ).read_text(encoding="utf-8")

    assert "in oklch" not in grid_css.lower()
    assert re.search(
        r'nav\.doxtr-nav\[data-doxtr-sidebar-nav\]\[data-nav-enhanced="true"\]\s+li\[data-expanded="false"\]\s*>\s*ul\s*\{\s*display:\s*none;',
        grid_css,
        re.S,
    )
    assert re.search(
        r'nav\.doxtr-nav\[data-doxtr-sidebar-nav\]\[data-nav-enhanced="true"\]\s+li\[data-expanded="true"\]\s*>\s*ul\s*\{\s*display:\s*block;',
        grid_css,
        re.S,
    )
    assert re.search(
        r'nav\.doxtr-nav\[data-doxtr-sidebar-nav\]:not\(\[data-nav-enhanced="true"\]\)\[data-nav-expand="current"\]\s+li:not\(\.current\)\s*>\s*ul\s*\{\s*display:\s*none;',
        grid_css,
        re.S,
    )
    assert re.search(
        r'nav\.doxtr-nav\[data-doxtr-sidebar-nav\]:not\(\[data-nav-enhanced="true"\]\)\[data-nav-expand="current_subtree"\]\s+li:not\(\.current\)\s*>\s*ul\s*\{\s*display:\s*none;',
        grid_css,
        re.S,
    )
    assert ".doxtr-grid-nav a.is-active" in grid_css
    assert re.search(r"\.doxtr-nav-chevron\s*\{[^}]*display:\s*inline-block;", grid_css, re.S)
