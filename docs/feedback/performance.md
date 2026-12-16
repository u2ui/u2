# u2 Performance Feedback

Performance findings measured in Chrome (Mobile 4G 1.6 Mbps / 75 ms RTT, cold cache) on `qino` (`cms.layout.standard.2`).

- **`u2/auto.js` runtime & transfer cost**: loads `projects.json` (14.1 KB) and attaches a global `MutationObserver` on every page. Removing it from a finished layout saved **−24 KB, −10 requests** (Load `618 ms → 547 ms`).
- **Unbundled CSS stylesheets**: loading 7+ individual CSS files (`norm`, `base`, `variables`, `classless`, `more`, `width`, `flex`, …) adds network waterfall overhead. A single minified bundle saved **−76 ms FCP / −352 ms Load** on Mobile 4G.
- **Expensive layout & style-recalc rules on large DOMs** (measured at 1,700 DOM nodes): `hyphens: auto`, `text-wrap: pretty`/`balance`, `:has(+...)`, `* { line-height: var(--line-height) }`, and `transition: all`. Removing these cut Chrome Layout time by **−27%** (`24.97 → 18.21 ms`) and Style Recalc by **−15%**.
