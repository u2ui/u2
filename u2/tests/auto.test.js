/* auto.js: the prototyping entry. Global css, then whatever the markup of the document uses is
   loaded (elements into window.customElements, css as <link>), and what was needed is recorded
   (needed, localStorage "u2-needed") for the export of ctrl+F12. */
import { test, truthy, equal, fixture, until, after, key } from './harness.js';

const root = new URL('../../', import.meta.url).href;
const stored = localStorage.getItem('u2-needed');
after(() => stored == null ? localStorage.removeItem('u2-needed') : localStorage.setItem('u2-needed', stored));
const { addShadowRoot, needed } = await import('../auto.js');
const linked = path => document.querySelector(`link[href="${root}${path}"]`);
const load = (fn, message) => until(fn, message, 4000);
// the configuration window renders with uhtml from unpkg: offline it is skipped
// auto.ui.js renders with uhtml from unpkg: imported here already (with its own imports), so a slow CDN skips instead of timing out
const online = await Promise.race([import('https://unpkg.com/uhtml@3.1.0/esm/index.js?module').then(() => true, () => false), new Promise(r => setTimeout(r, 15000, false))]);

test('the global css is linked: norm, base, variables, classless, more', async () => {
    for (const path of ['css/norm/norm.css', 'css/base/base.css', 'css/classless/variables.css', 'css/classless/classless.css', 'css/classless/more.css']) {
        await load(() => linked(path), path);
    }
    const order = [...document.querySelectorAll('link[href*="/css/"]')].map(l => l.href.replace(root, ''));
    truthy(order.indexOf('css/norm/norm.css') < order.indexOf('css/classless/classless.css'), 'norm before classless');
});

test('print and reduced motion styles come a little later, for their media only', async () => {
    equal((await load(() => linked('css/base/print.css'))).media, 'print');
    equal((await load(() => linked('css/base/nomotion.css'))).media, '(prefers-reduced-motion)');
});

test('attributes: the document keeps the one registry, documentElement gets none of its own', () => {
    const KEY = Symbol.for('u2.customAttributes');
    truthy(document[KEY], 'the document has the registry');
    equal(Object.hasOwn(document.documentElement, KEY), false, 'no second set of listeners and observer');
});

test('needed: what was loaded, with its priority (1 = needed at once)', async () => {
    await load(() => needed.css[root + 'css/base/base.css'] != null);
    equal(needed.css[root + 'css/base/base.css'], 1, 'loaded at once: critical');
    equal(needed.css[root + 'css/base/print.css'], 2, 'deferred');
});

test('an element in the markup: defined globally, its css linked, recorded', async () => {
    fixture('<u2-bytes value=1000></u2-bytes>');
    await load(() => customElements.get('u2-bytes'), 'u2-bytes defined');
    await load(() => linked('el/bytes/bytes.css'), 'bytes.css linked');
    truthy(needed.js[root + 'el/bytes/bytes.js'] >= 2, 'recorded as not critical (it came later)');
});

test('an element of a project with several (u2-calendar-item comes with el/calendar)', async () => {
    fixture('<u2-calendar-item start=2024-01-01>x</u2-calendar-item>');
    await load(() => customElements.get('u2-calendar-item'), 'defined');
    truthy(customElements.get('u2-calendar'));
});

test('a class brings its css, an attribute its js', async () => {
    fixture('<span class="x u2-badge">1</span><button u2-confirm>x</button>');
    await load(() => linked('class/badge/badge.css'), 'badge.css');
    await load(() => needed.js[root + 'attr/confirm/confirm.js'], 'confirm.js loaded');
    truthy(!linked('attr/confirm/confirm.css'), 'an attribute without css has none');
});

test('addShadowRoot(): a shadow root of the page gets the same, as adopted sheets', async () => {
    const shadow = fixture('<div></div>').attachShadow({ mode: 'open' });
    addShadowRoot(shadow);
    shadow.innerHTML = '<u2-number value=5></u2-number>';
    await load(() => shadow.adoptedStyleSheets.some(s => [...s.cssRules].some(r => r.cssText.includes('u2-number'))), 'number.css adopted');
    await load(() => shadow.querySelector('u2-number').shadowRoot, 'upgraded');
});

test('on leaving the page what was needed is merged into localStorage', async () => {
    localStorage.setItem('u2-needed', JSON.stringify({ js: { 'old.js': 3 }, css: {} }));
    dispatchEvent(new PageTransitionEvent('pagehide'));
    const saved = JSON.parse(localStorage.getItem('u2-needed'));
    equal(saved.js['old.js'], 3, 'earlier pages are kept');
    truthy(saved.css[root + 'css/base/base.css'] === 1, 'this page is added');
});

test.skip(!online, 'ctrl+F12 opens the configuration window with the html to copy', async () => {
    const opened = [], open = window.open;
    const doc = document.implementation.createHTMLDocument();
    window.open = (...args) => { opened.push(args); return { document: Object.assign(doc, { write() {} }), focus() {}, close() {}, navigator, localStorage }; };
    after(() => window.open = open);
    dispatchEvent(new PageTransitionEvent('pagehide')); // the export lists what pages needed when they were left
    key(document.body, 'F12', { ctrlKey: true });
    await until(() => opened.length, 'opened (after loading auto.ui.js and uhtml from unpkg)', 10000);
    equal(opened[0][1], 'u2-config');
    const pre = await until(() => doc.body.querySelector('pre'), 'rendered (uhtml from unpkg: needs the network)', 10000);
    truthy(pre.textContent.includes('<link href="' + root + 'css/base/base.css"'), 'the critical css as <link>');
});

test.skip(!online, 'the configuration window: an open one is replaced, copy and reset, the js of the pages listed', async () => {
    const { open: openUi } = await import('../auto.ui.js');
    let closed = 0, copied = null;
    const doc = document.implementation.createHTMLDocument();
    const fake = { document: Object.assign(doc, { write() {} }), focus() {}, localStorage, closed: false, close() { closed++; },
        navigator: { clipboard: { writeText: text => copied = text } } };
    const open = window.open;
    window.open = () => fake;
    after(() => window.open = open);
    localStorage.setItem('u2-needed', JSON.stringify({ js: { [root + 'el/tabs/tabs.js']: 1 }, css: {} }));
    openUi();
    openUi();
    equal(closed, 1, 'the open configuration window is closed first');
    const pre = await until(() => doc.body.querySelector('pre'), 'rendered', 10000);
    truthy(pre.textContent.includes(`<script type=module>\nimport U2Tabs from "${root}el/tabs/tabs.js";\ncustomElements.define("u2-tabs", U2Tabs);\n</script>`), 'an element imported and defined');
    const [copy, reset] = doc.body.querySelectorAll('button');
    copy.click();
    equal(copied, pre.textContent);
    reset.click();
    equal(localStorage.getItem('u2-needed'), null, 'reset forgets what was needed');
});

test.skip(!online, 'the configuration window without anything recorded', async () => {
    const { open: openUi } = await import('../auto.ui.js');
    localStorage.removeItem('u2-needed');
    const doc = document.implementation.createHTMLDocument();
    const open = window.open;
    window.open = () => ({ document: Object.assign(doc, { write() {} }), focus() {}, close() {}, navigator, localStorage });
    after(() => window.open = open);
    openUi();
    const pre = await until(() => doc.body.querySelector('pre'), 'rendered', 10000);
    truthy(pre.textContent.includes('non critical at the end'), 'an empty export');
    truthy(!pre.textContent.includes('<script'), 'nothing in it');
});
