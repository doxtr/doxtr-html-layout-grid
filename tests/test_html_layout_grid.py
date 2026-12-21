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
    assert index_html.count("doxtr-nav.js") == 1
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
    assert 'data-nav-expand="current"' in index_html
    assert 'data-nav-layout="tree"' in index_html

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
html_theme_options = {"doxtr_theme_grid_enable_tron_easter_egg": False, "doxtr_theme_grid_intensity": "high"}
""",
        encoding="utf-8",
    )
    (src / "index.rst").write_text("Title\n=====\n\nBody.\n", encoding="utf-8")

    _build_sphinx(src, out)
    html = (out / "index.html").read_text(encoding="utf-8")
    assert "data-doxtr-tron-modal" not in html
    assert 'data-tron-intensity="high"' in html


def test_grid_sidebar_nav_collapse_and_active_css_rules(tmp_path: Path) -> None:
    from doxtr_html_layout_grid import __version__

    assert __version__ == "0.3.0"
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


def test_grid_split_navigation_layout_option(tmp_path: Path) -> None:
    src = tmp_path / "split_src"
    out = tmp_path / "split_out"
    (src / "ecosystem").mkdir(parents=True)
    (src / "core").mkdir(parents=True)
    (src / "conf.py").write_text(
        """
extensions = ["doxtr_html_layout_grid"]
html_theme = "doxtr_grid"
project = "Grid Split"
html_theme_options = {"navigation_layout": "split"}
""",
        encoding="utf-8",
    )
    (src / "index.rst").write_text(
        """
Grid Root
=========

.. toctree::
   :maxdepth: 2

   core/index
   ecosystem/index
""",
        encoding="utf-8",
    )
    (src / "core" / "index.rst").write_text("Core Elements\n=============\n\nCore.\n", encoding="utf-8")
    (src / "ecosystem" / "index.rst").write_text(
        """
Bundled Ecosystem
=================

.. toctree::
   :maxdepth: 2

   needs
   diagrams
""",
        encoding="utf-8",
    )
    (src / "ecosystem" / "needs.rst").write_text("sphinx-needs\n============\n\nNeeds.\n", encoding="utf-8")
    (src / "ecosystem" / "diagrams.rst").write_text(
        """
PlantUML, Diagrams, OpenAPI & Todo
==================================

PlantUML Sequence Diagrams
--------------------------

Diagrams.
""",
        encoding="utf-8",
    )

    _build_sphinx(src, out)

    eco_idx = (out / "ecosystem" / "index.html").read_text(encoding="utf-8")
    eco_diag = (out / "ecosystem" / "diagrams.html").read_text(encoding="utf-8")
    left_match = re.search(r'<aside id="doxtr-sidebar-left"[^>]*>.*?</aside>', eco_idx, re.S)
    right_match = re.search(r'<aside id="doxtr-sidebar-right"[^>]*>.*?</aside>', eco_idx, re.S)
    assert left_match is not None and right_match is not None

    left_html = left_match.group(0)
    right_html = right_match.group(0)
    assert 'data-nav-layout="split"' in left_html
    assert "Core Elements" in left_html
    assert "Bundled Ecosystem" in left_html
    assert "sphinx-needs" not in left_html

    assert 'data-has-right="true"' in eco_idx
    assert "doxtr-split-nav" in right_html
    assert "sphinx-needs" in right_html
    assert "PlantUML, Diagrams, OpenAPI &amp; Todo" in right_html
    assert "PlantUML Sequence Diagrams" in right_html

    right_diag_match = re.search(r'<aside id="doxtr-sidebar-right"[^>]*>.*?</aside>', eco_diag, re.S)
    assert right_diag_match is not None
    assert 'href="index.html"' in right_diag_match.group(0)


def test_grid_single_lightbox_max_zoom_and_flex_stage(tmp_path: Path) -> None:
    src = tmp_path / "lb_src"
    out = tmp_path / "lb_out"
    src.mkdir()
    (src / "conf.py").write_text(
        'extensions = ["doxtr_html_layout_grid"]\nhtml_theme = "doxtr_grid"\nproject = "Grid LB"\n',
        encoding="utf-8",
    )
    (src / "index.rst").write_text("Home\n====\n\nBody.\n", encoding="utf-8")

    _build_sphinx(src, out)
    html = (out / "index.html").read_text(encoding="utf-8")
    grid_css = (out / "_static" / "doxtr-grid.css").read_text(encoding="utf-8")

    assert html.count('id="doxtr-lightbox"') == 1
    assert html.count("doxtr-lightbox.js") == 1
    assert 'data-doxtr-lightbox-max-zoom="800"' in html
    assert re.search(r"\.doxtr-lightbox-stage\s*\{[^}]*display:\s*flex;", grid_css, re.S)


