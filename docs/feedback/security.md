# u2 Feedback – Security

Gaps, bugs and friction found while using u2, by topic: [issues](issues.md), [performance](performance.md), [a11y](a11y.md), [security](security.md), [ideas](ideas.md).

- Search all five files first; hit again → add the location (upvote), raise priority if needed
- Done → delete right away
- Keep it short, no history

## Markup aus fremden Quellen

- [ ] **Externes SVG vor DOM-Injektion sanitizen:** `u2-ico` schreibt beliebig konfigurierbares, per `fetch()` geladenes SVG direkt in `innerHTML`. Scripts, Event-Attribute, `foreignObject`, externe Referenzen und gefährliche URLs müssen entfernt oder SVGs als Bild/Mask geladen werden. [`el/ico/ico.js`](../../el/ico/ico.js#L72)
- [ ] **Skeleton-DSL begrenzen:** `template` wird nahezu direkt zu beliebigen Tags/verschachteltem `innerHTML`. Grammatik und Tag-Allowlist definieren sowie Zeilen-, Spalten- und Knotenzahl begrenzen, damit untrusted Konfiguration weder Markup einschleust noch riesige DOM-Bäume erzeugt. [`el/skeleton/skeleton.js`](../../el/skeleton/skeleton.js#L30)
- [ ] **Dialog-HTML-Vertrauensgrenze explizit machen:** Objekt-`body`, Button-Titel und Modaloptionen gehen direkt in `innerHTML`. Eine sichere Text/Node-API als Default anbieten und bewusstes Trusted-HTML separat kennzeichnen. [`js/dialog/dialog.js`](../../js/dialog/dialog.js#L24)
- [ ] **Contextmenu-Texte ohne `innerHTML` erstellen:** Label, Icon und Shortcut werden ungeescaped in Buttonmarkup interpoliert. Textfelder via `textContent`, bewusstes Icon-/HTML-API separat behandeln. [`js/contextmenu/contextmenu.js`](../../js/contextmenu/contextmenu.js#L71)
- [ ] **Behavior-Texte: Text oder HTML:** Die Sprache folgt jetzt dem nächsten `lang` (wie Pagination); die Texte gehen weiter als `innerHTML` hinein, ein Text-vs.-HTML-Vertrag fehlt. [`attr/behavior/behavior.js`](../../attr/behavior/behavior.js#L18)
- [ ] **Live-HTML-Editing als gefährlichen Opt-in kennzeichnen:** Das README warnt jetzt; standardmässig Text/Preview statt `innerHTML` fehlt. [`el/code/code.js`](../../el/code/code.js#L137)
- [ ] **Chart-Engine allowlisten:** Das freie `engine`-Attribut wird Teil eines dynamischen Importpfads. Nur im Manifest registrierte Adapter laden und unbekannte Namen ohne Pfadnavigation ablehnen. [`el/chart/chart.js`](../../el/chart/chart.js#L99)

## Drittanbieter und Datenschutz

- [ ] **Drittanbieter-Policy festlegen:** Module laden zur Laufzeit JavaScript von jsDelivr, esm.sh und unpkg (versioniert; `dump.js@main` in den Dev-Werkzeugen ohne festen Stand). Vendoring (wie `vendor/dragdroptouch`), CSP, Offline-Verhalten, SRI und Updateprozess festlegen. [`el/chart/engines`](../../el/chart/engines) [`el/rte/rte.js`](../../el/rte/rte.js#L11) [`el/qrcode/qrcode.js`](../../el/qrcode/qrcode.js#L33) [`u2/auto.ui.js`](../../u2/auto.ui.js#L1) [`u2/tools/ce-inspector.js`](../../u2/tools/ce-inspector.js#L9)
- [ ] **Google-Fonts nicht ungefragt aus Themes laden:** Externe Requests sind Datenschutz-, Offline- und CSP-relevant. System-Fallback oder opt-in Font-Pakete anbieten. Auch `js/contextmenu` hängt immer einen `<link>` auf fonts.googleapis.com (Material Symbols) ein, auch ohne Icon; der Styler ebenso (DSGVO: IP geht an Google). [`theme/soft/theme.css`](../../theme/soft/theme.css#L1) [`js/contextmenu/contextmenu.js`](../../js/contextmenu/contextmenu.js)

## Cache, Push und Tests

- [ ] **Persistentes HTML-Caching opt-in und benutzersicher machen:** Vollständige personalisierte Seiten werden drei Stunden in CacheStorage/localStorage gehalten. Cache-Control/`no-store`, Auth-Zustand, Logout/Purge und Versions-/Tenant-Namespace respektieren (Grössenlimit: siehe „Persistent Cache begrenzen“). [`js/navigator/navigator.js`](../../js/navigator/navigator.js#L24)
- [ ] **Push: Ziel-URLs begrenzen:** Notifications öffnen weiterhin ungeprüfte externe URLs. [`js/serviceWorker/sw.js`](../../js/serviceWorker/sw.js#L192)
- [ ] **Security/CSP-Testprofil einführen:** Strikte CSP ohne `unsafe-inline`, Trusted Types, bösartige SVG/Heading/AI-Fixtures, URL-Schema-Tests und Sanitizer-Vertrag automatisieren.
