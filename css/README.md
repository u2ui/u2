# u2 - Design System - CSS
Sophisticated CSS Base

## Spacing Tokens: `--gap` vs. `--u2-Gap`

u2 separates **global** and **local** spacing into two layers:

- **`--gap`** (global, inherited, default `1rem` in `css/classless/variables.css`) — controls the overall density of a page or section (e.g. a compact admin theme `--gap: .75rem` vs. a spacious layout `--gap: 1.5rem`). Inherited by cards, dialogs, and all layout classes.
- **`--u2-Gap`** (local, component-scoped, defaults to `var(--gap, 1rem)`) — sets the gap on a single layout container (`u2-flex`, `u2-stack`, `u2-grid`, `u2-table`) without leaking into nested children. Because it is a custom property rather than native `gap`, it works uniformly even where CSS has no native `gap` (such as cell padding in `u2-table`) and when switching between layout classes. Fine-grained axes use `--u2-Row-gap` and `--u2-Col-gap`.

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

