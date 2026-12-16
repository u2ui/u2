# u2 Feedback – Performance

Gaps, bugs and friction found while using u2, by topic: [issues](issues.md), [performance](performance.md), [a11y](a11y.md), [security](security.md), [ideas](ideas.md).

- Search all five files first; hit again → add the location (upvote), raise priority if needed
- Done → delete right away
- Keep it short, no history

## Measured

In Chrome (Mobile 4G 1.6 Mbps / 75 ms RTT, cold cache) on `qino` (`cms.layout.standard.2`).

- **`u2/auto.js` runtime & transfer cost**: scans the page and attaches a global `MutationObserver`. Removing it from a finished layout saved **−24 KB, −10 requests** (Load `618 ms → 547 ms`). Measured while it still loaded `projects.json` (14.1 KB transferred); it now loads `assets.json` (0.4 KB gzipped) instead, so measure again. [`u2/auto.js`](../../u2/auto.js#L23)
- **Unbundled CSS stylesheets**: loading 7+ individual CSS files (`norm`, `base`, `variables`, `classless`, `more`, `width`, `flex`, …) adds network waterfall overhead. A single minified bundle saved **−76 ms FCP / −352 ms Load**. [`u2/auto.js`](../../u2/auto.js#L44)
- **Expensive layout & style-recalc rules on large DOMs** (1,700 DOM nodes): `hyphens: auto`, `text-wrap: pretty`/`balance`, `:has(+...)`, `* { line-height: var(--line-height) }`, and `transition: all`. Removing these cut Chrome Layout time by **−27%** (`24.97 → 18.21 ms`) and Style Recalc by **−15%**. [`css/base/base.css`](../../css/base/base.css#L10) [`css/classless/classless.css`](../../css/classless/classless.css#L35)
  - `transition: all` is left in the drop indicator and the tour spotlight: animate only position and size, respect reduced motion. [`attr/dropzone/dropzone.js`](../../attr/dropzone/dropzone.js#L344) [`js/Tour/Tour.js`](../../js/Tour/Tour.js#L78)

## Laden und Caches

- [ ] **Persistent Cache begrenzen und LRU statt FIFO:** `cacheSize` gilt nur im RAM; CacheStorage wächst unbegrenzt. Zugriff sollte Recency aktualisieren, alte Versionen müssen bereinigt werden. [`js/navigator/navigator.js`](../../js/navigator/navigator.js#L217)
- [ ] **Prefetch budgetieren:** Bis zu 13 Seiten pro Idle-Phase; `saveData`, Hash- und Download-Links sind berücksichtigt, Concurrency/Bytebudget und ein no-prefetch-Opt-out fehlen. [`js/navigator/navigator.js`](../../js/navigator/navigator.js#L296)
- [ ] **Service-Worker-Responsegröße ohne Voll-Blob messen:** `res.clone().blob()` puffert jede Antwort komplett. Zuerst `Content-Length`, konfigurierbare Grenzen und Streaming-Verhalten nutzen; 100 KiB Default begründen. [`js/serviceWorker/sw.js`](../../js/serviceWorker/sw.js#L148)

## Laufzeit

- [ ] **Auto-Scanner benchmarken:** Bei großen eingefügten Subtrees werden alle Elemente, Klassen und Attribute synchron besucht. Mutation-Batches deduplizieren und Grenzwerte/Idle-Aufteilung mit realistischen DOM-Größen messen. [`u2/enhance.js`](../../u2/enhance.js#L97)
- [ ] **Layout-Hotpaths messen:** Parallax, Masonry, Carousel, Table, Textfit und Responsive kombinieren Resize-/MutationObserver mit synchronen Geometrie-Lese-/Schreibzyklen. Pro Komponente Read/compute/write phasen, RAF-Coalescing und Benchmarks für viele Instanzen ergänzen.
- [ ] **Parallax-Listener zentral drosseln und passiv machen:** Jetzt passiv mit Pool; es fehlt ein gemeinsamer Scheduler — jedes Scroll-/Wheel-Event plant eigenen RAF. [`attr/parallax/parallax.js`](../../attr/parallax/parallax.js#L51) [`el/parallaxbg/parallaxbg.js`](../../el/parallaxbg/parallaxbg.js#L45)
- [ ] **Placer-Messungen bündeln statt pollen:** Geschrieben wird pro Frame einmal, gemessen aber bei jedem Event: `followElement()` hört auf fünf globale Events (auch `mousemove`) und pollt zusätzlich alle 200 ms. ResizeObserver/Scroll-Scheduler verwenden und pro Frame höchstens einmal messen. [`js/Placer/Placer.js`](../../js/Placer/Placer.js#L117)
- [ ] **Masonry: eigene Writes lösen Layoutzyklen aus:** Renders sind pro Frame gebündelt, die eigenen Grössen-Writes triggern aber den ResizeObserver erneut. [`el/masonry/masonry.js`](../../el/masonry/masonry.js#L27)
- [ ] **Tour-Polling durch zielgerichtete Observer ersetzen:** Zusätzlich zu Scroll/Resize läuft dauerhaft ein 200-ms-Interval. Target/Info mit ResizeObserver beobachten und Updates in einem Frame bündeln. [`js/Tour/Tour.js`](../../js/Tour/Tour.js#L97)
- [ ] **Skin-Selektoren mit `:has(>&)`:** breite `:has()`-Regeln in `[u2-skin=invert]`/`[u2-skin=theme]` können teure Style-Neuberechnungen auslösen; der rote Dev-`outline` („invert can not be child of skin“) behalten? [`attr/skin/skin.css`](../../attr/skin/skin.css#L22)

## Absicherung

- [ ] **Performance-Budgets definieren:** Modul-/CSS-Größe, initiale Requests, Auto-Scan-Zeit, Observer-/Listenerzahl und Scroll/Resize-Framebudget messen und in CI gegen Regressionen schützen.
