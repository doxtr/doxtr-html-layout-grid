# doxtr-html-layout-grid

GridCN-inspired futuristic tactical HUD HTML layout for Sphinx and the Doxtr documentation ecosystem.

## Features

- Extends `doxtr-html-layout-core` while delivering sharp `0px` tactical borders, HUD corner brackets, scanline surface framing, Orbitron display typography, Rajdhani body copy, and Geist Mono telemetry labels.
- Supports all Doxtr semantic `--dd-*` color tokens in both dark (neon orange + cool neon cyan-blue) and light (architectural blueprint) color schemes, as well as any Doxtr brand theme.
- Full-text positional search modal (`/`) with orthography folding and optional XLink bookmark search trigger (`Cmd+/` / `Ctrl+/`).
- Keyboard navigation overflow handling, accessible collapsible navigation sidebar (`current` progressive 1-level-below default, configurable via `navigation_expand`), optional split chapter/section layout (`navigation_layout = "split"`), SVG/diagram lightbox viewer, and single-key `t` dark/light toggle.
- Built-in **TR0N Light Cycle Arena** Easter egg: type `tron` anywhere outside text inputs to launch the arcade modal directly over the documentation without disrupting single-key `t` theme toggles.

## Usage

Recommended via `doxtr-theme-grid`:

```python
extensions = ["doxtr_theme_grid"]
```

Or directly as an HTML layout with another Doxtr brand theme:

```python
extensions = ["doxtr_html_layout_grid"]
html_theme = "doxtr_grid"
```

Theme options in `html_theme_options`:
- `doxtr_theme_grid_intensity` (`low` / `medium` / `high`): Control neon grid glow intensity (default `medium`).
- `doxtr_theme_grid_enable_tron_easter_egg` (`true` / `false`): Enable the TR0N Light Cycle Arena keyboard Easter egg (`tron`).
