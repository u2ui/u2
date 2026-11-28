/* The core: U2Element (a subtree on one u2 version), sheet() and importCss(), u2.el()/u2.js(), repos(). */
import { test, truthy, equal, until } from './harness.js';
import U2Element, { sheet } from '../Element.js';
import { importCss } from '../utils.js';
import { repos } from '../u2.js';

const root = new URL('../../', import.meta.url).href;
const scoped = 'customElementRegistry' in ShadowRoot.prototype;

let n = 0;
/** A fresh U2Element subclass with an open shadow root. */
function host() {
    const tag = `x-core-${n++}`;
    customElements.define(tag, class extends U2Element { constructor() { super(); this.attachShadow({ mode: 'open' }); } });
    return document.body.appendChild(document.createElement(tag));
}

test('sheet(): one parsed CSSStyleSheet per url, shared by every caller', async () => {
    const url = root + 'class/badge/badge.css';
    const [a, b] = await Promise.all([sheet(url), sheet(url)]);
    truthy(a instanceof CSSStyleSheet, 'a constructed sheet');
    equal(a, b, 'the same object');
    truthy(a.cssRules.length > 0, 'with the rules of the file');
});

test('U2Element: its shadow root uses the registry of the element', () => {
    const el = host();
    if (scoped) equal(el.shadowRoot.customElementRegistry, el.customElementRegistry);
    truthy(el.shadowRoot, 'attachShadow works as usual');
    el.remove();
});

test('useEl(): css into the shadow root, the element defined', async () => {
    const el = host();
    await el.useEl('bytes');
    const registry = el.customElementRegistry ?? customElements;
    truthy(registry.get('u2-bytes'), 'u2-bytes is defined');
    const css = await sheet(root + 'el/bytes/bytes.css');
    await until(() => el.shadowRoot.adoptedStyleSheets.includes(css), 'bytes.css adopted');
    el.remove();
});

test('useEl(): child sheets go first, so the element\'s own styles keep winning ties', async () => {
    const el = host();
    const own = new CSSStyleSheet();
    el.shadowRoot.adoptedStyleSheets = [own];
    await el.useEl('number');
    const css = await sheet(root + 'el/number/number.css');
    await until(() => el.shadowRoot.adoptedStyleSheets.includes(css));
    equal(el.shadowRoot.adoptedStyleSheets.at(-1), own, 'own sheet stays last');
    el.remove();
});

test('useClass(): css only; useAttr(): js only', async () => {
    const el = host();
    el.useClass('badge');
    await el.useAttr('focusgroup');
    const badge = await sheet(root + 'class/badge/badge.css');
    await until(() => el.shadowRoot.adoptedStyleSheets.includes(badge), 'badge.css adopted');
    equal(el.shadowRoot.adoptedStyleSheets.length, 1, 'focusgroup brings no css');
    el.remove();
});

test('useEl() of something that does not exist warns instead of throwing', async () => {
    const el = host();
    const warn = console.warn, warned = [];
    console.warn = (...args) => warned.push(args.join(' '));
    try {
        await el.useEl('does-not-exist');
        await until(() => warned.length >= 2, 'css and js both warn');
    } finally { console.warn = warn; el.remove(); }
    truthy(warned.every(w => w.includes('el/does-not-exist')), 'names what is missing');
});

test('importCss(): a <link> once per url, later calls resolve as already available', async () => {
    const url = root + 'class/flex/flex.css';
    equal(await importCss(url), { available: false }, 'loaded now');
    equal(await importCss(url), { available: true }, 'already there');
    equal(document.querySelectorAll(`link[href="${url}"]`).length, 1);
});

test('importCss(): a stylesheet added by hand counts as loaded', async () => {
    const url = root + 'class/grid/grid.css';
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: url });
    document.head.append(link);
    equal(await importCss(url), { available: true });
    link.remove();
});

test('importCss(): media and a failing url', async () => {
    const url = root + 'class/card/card.css';
    await importCss(url, { media: 'print' });
    equal(document.querySelector(`link[href="${url}"]`).media, 'print');
    let failed = false;
    await importCss(root + 'class/missing/missing.css').catch(() => failed = true);
    truthy(failed, 'rejects on a 404');
});

test('repos(): the projects as one flat map, fetched once', async () => {
    const [a, b] = await Promise.all([repos(), repos()]);
    equal(a, b);
    truthy(a['el/tabs']?.js && a['el/tabs']?.css, 'el/tabs with its flags');
    truthy(a['attr/focusgroup'] && a['class/badge'], 'every category');
});

test('u2.el() loads css and js of an element, u2.js() a module', async () => {
    const mod = await u2.el('number');
    equal(customElements.get('u2-number'), mod.default);
    truthy(document.querySelector(`link[href="${root}el/number/number.css"]`), 'css linked');
    const dialog = await u2.js('dialog');
    truthy(typeof dialog.alert === 'function');
});

test.todo('importCss("./…") resolves against the file that calls it (it reads the wrong stack line: relative to utils.js)', async () => {
    const { load } = await import('../../class/flex/tests/import-relative.js'); // calls importCss('../flex.css') there
    await load();
    truthy(document.querySelector(`link[href="${root}class/flex/flex.css"]`), 'class/flex/flex.css, from the caller\'s place');
});
