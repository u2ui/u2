/* enhance(): each root loads the u2 parts its own markup uses, elements into that root's registry,
   css as adopted sheets. Nothing lands in window.customElements and nothing in the document — unless
   the browser has no scoped registries: then everything falls back to global and the isolation
   tests are skipped. See ../plan-scoped-refactoring.md */
import { test, truthy, equal, fixture, until, tick, watchConsole } from './harness.js';
import { enhance, attachShadow } from '../enhance.js';
import U2Element from '../Element.js';
import { customAttributes } from '../../js/customAttribute/customAttribute.js';

const scoped = 'customElementRegistry' in ShadowRoot.prototype;
const registryOf = root => root.customElementRegistry ?? customElements;
const attributesOf = root => root[Symbol.for('u2.customAttributes')];
/** A host in the document with a root of its own u2 (attachShadow of enhance.js). */
function host(markup = '') {
    const root = attachShadow(fixture('<div></div>'));
    root.innerHTML = markup;
    return root;
}
const sheetWith = (root, text) => root.adoptedStyleSheets.find(s => [...s.cssRules].some(r => r.cssText.includes(text)));
const load = (fn, message) => until(fn, message, 4000); // over the network of the test server

test('an element in the markup is defined for the root and upgraded', async () => {
    const root = host('<u2-ico icon=edit>✎</u2-ico>');
    await load(() => registryOf(root).get('u2-ico'), 'u2-ico defined');
    await load(() => root.querySelector('u2-ico').constructor !== HTMLElement, 'upgraded');
});

test.skip(!scoped, 'window.customElements stays clean', async () => {
    const root = host('<u2-ico icon=edit>✎</u2-ico>');
    await load(() => registryOf(root).get('u2-ico'));
    truthy(!customElements.get('u2-ico'));
});

test('css lands in the root, not in the document', async () => {
    const root = host('<u2-ico icon=edit>✎</u2-ico>');
    const sheet = await load(() => sheetWith(root, 'u2-ico'), 'ico.css adopted');
    truthy(!document.adoptedStyleSheets.includes(sheet), 'not adopted by the document');
    truthy(![...document.styleSheets].some(s => s.href?.includes('/ico/')), 'no <link> in the document');
});

test('sheets are parsed once and shared by all roots', async () => {
    const a = host('<u2-ico icon=edit>✎</u2-ico>'), b = host('<u2-ico icon=edit>✎</u2-ico>');
    const [sa, sb] = [await load(() => sheetWith(a, 'u2-ico')), await load(() => sheetWith(b, 'u2-ico'))];
    equal(sa, sb, 'the same CSSStyleSheet object');
});

test('norm and base come along, variables do not (tokens reach the root by inheritance)', async () => {
    const root = host();
    await load(() => root.adoptedStyleSheets.length >= 2);
    truthy(sheetWith(root, 'box-sizing'), 'base.css: a root cannot inherit box-sizing');
    truthy(!sheetWith(root, '--color-text:'), 'not variables.css');
});

test('markup added later is picked up', async () => {
    const root = host();
    root.innerHTML = '<div><u2-alert open>later</u2-alert></div>';
    await load(() => registryOf(root).get('u2-alert'), 'u2-alert defined');
});

test('classes bring their css, attributes their js', async () => {
    const root = host('<div class=u2-card>card</div><div u2-dropzone>zone</div>');
    await load(() => sheetWith(root, 'u2-card'), 'card.css adopted');
});

test.skip(!scoped, 'a root may bring its own registry', async () => {
    const shared = host('<u2-ico icon=edit>✎</u2-ico>');
    const own = new CustomElementRegistry();
    const mine = attachShadow(fixture('<div></div>'), { customElementRegistry: own });
    equal(mine.customElementRegistry, own, 'attachShadow() honours a registry that is passed in');
    truthy(shared.customElementRegistry !== own, 'separate from the version default');
    mine.innerHTML = '<u2-ico icon=edit>✎</u2-ico>';
    await load(() => own.get('u2-ico'), 'enhance defines into that registry');
});

test.skip(!scoped, 'nested shadow roots: an element carries its registry; a nested root with its own stays separate', () => {
    const outer = new CustomElementRegistry();
    outer.define('x-probe', class extends HTMLElement { connectedCallback() { this.dataset.up = '1'; } });
    const root = fixture('<div></div>').attachShadow({ mode: 'open', customElementRegistry: outer });
    root.innerHTML = '<div id=inner></div>';
    const el = root.getElementById('inner');
    equal(el.customElementRegistry, outer, 'an element parsed in a scoped root carries that registry');
    const el2 = root.appendChild(document.createElement('div'));
    const inner2 = el2.attachShadow({ mode: 'open', customElementRegistry: new CustomElementRegistry() });
    inner2.innerHTML = '<x-probe></x-probe>';
    truthy(inner2.querySelector('x-probe').dataset.up !== '1', 'does not see the outer definitions');
});

test.skip(!scoped, 'one registry per version: the same for every root, passing it on makes nesting resolve', () => {
    const root = attachShadow(fixture('<div></div>'));
    const versionRegistry = root.customElementRegistry;
    truthy(versionRegistry && versionRegistry !== customElements, 'a scoped registry by default');
    equal(attachShadow(document.createElement('div')).customElementRegistry, versionRegistry, 'the same for every root');
    versionRegistry.define('x-nested', class extends HTMLElement { connectedCallback() { this.dataset.up = '1'; } });
    root.innerHTML = '<x-nested></x-nested>';
    equal(root.querySelector('x-nested').dataset.up, '1', 'resolves in the root');
    const inner = root.appendChild(document.createElement('div')).attachShadow({ mode: 'open', customElementRegistry: versionRegistry });
    inner.innerHTML = '<x-nested></x-nested>';
    equal(inner.querySelector('x-nested').dataset.up, '1', 'and nested');
    truthy(!customElements.get('x-nested'), 'nothing reaches window.customElements');
});

test('U2Element.useClass() brings the class css into its shadow', async () => {
    const root = host();
    registryOf(root).define('x-uses-class', class extends U2Element {
        constructor() { super(); this.attachShadow({ mode: 'open' }); this.useClass('badge'); }
    });
    root.innerHTML = '<x-uses-class></x-uses-class>';
    const shadow = root.querySelector('x-uses-class').shadowRoot;
    await load(() => sheetWith(shadow, 'u2-badge'), 'badge.css adopted');
});

test('a real u2 element passes its registry on to what it renders', async () => {
    const root = host('<u2-alert variant=info>nested</u2-alert>');
    const alert = root.querySelector('u2-alert');
    await load(() => alert.shadowRoot, 'u2-alert opens its shadow');
    if (scoped) {
        equal(alert.shadowRoot.customElementRegistry, root.customElementRegistry, 'inherits the registry of its root');
        await load(() => root.customElementRegistry.get('u2-ico'), 'the child it needs is defined there');
    }
    await load(() => alert.shadowRoot.querySelector('u2-ico')?.constructor !== HTMLElement, 'the nested u2-ico is upgraded');
});

test('outside any scoped root: customElementRegistry undefined is treated as absent', () => {
    const inner = fixture('<div></div>').attachShadow({ mode: 'open', customElementRegistry: undefined });
    equal(inner.customElementRegistry, scoped ? customElements : undefined, 'the global registry');
});

test.skip(!scoped, 'one class in several registries', () => {
    class Shared extends HTMLElement {}
    new CustomElementRegistry().define('x-shared', Shared);
    new CustomElementRegistry().define('x-shared', Shared); // must not throw: roots may bring their own
});

test('onLoad reports what was loaded', async () => {
    const seen = [];
    const root = fixture('<div></div>').attachShadow({ mode: 'open' });
    enhance(root, { onLoad: (kind, url) => seen.push(kind + ' ' + url.split('/').pop()) });
    root.innerHTML = '<u2-ico icon=edit>✎</u2-ico>';
    await load(() => seen.includes('js ico.js'), 'ico.js reported');
    truthy(seen.includes('css ico.css') && seen.includes('css base.css'), `css too (${seen})`);
});

test('an unknown part only warns', async () => {
    const calls = watchConsole('warn');
    host('<u2-nope></u2-nope>');
    await load(() => calls.some(c => c.text.includes('el/nope')), 'warned');
});

test('stop() ends the watching', async () => {
    const root = fixture('<div></div>').attachShadow({ mode: 'open' });
    const seen = [];
    const stop = enhance(root, { onLoad: (kind, url) => seen.push(url) });
    stop();
    await tick(50);
    const before = seen.length;
    root.innerHTML = '<u2-rating></u2-rating>';
    await tick(200);
    equal(seen.length, before, 'nothing loaded after stop()');
});

test('each part is loaded once, however often the markup uses it', async () => {
    const seen = [];
    const root = fixture('<div></div>').attachShadow({ mode: 'open' });
    enhance(root, { onLoad: (kind, url) => seen.push(url.split('/').pop()) });
    root.innerHTML = '<u2-bytes></u2-bytes>'.repeat(30);
    root.append(...Array.from({ length: 10 }, () => document.createElement('u2-bytes')));
    await load(() => seen.includes('bytes.js'));
    await tick(100);
    equal(seen.filter(f => f === 'bytes.js').length, 1, 'one js');
    equal(seen.filter(f => f === 'bytes.css').length, 1, 'one css');
});

test('the assets of assets.json: an attribute without css, a class without js', async () => {
    const seen = [];
    const root = fixture('<div></div>').attachShadow({ mode: 'open' });
    enhance(root, { onLoad: (kind, url) => seen.push(kind + ' ' + url.split('/').slice(-2).join('/')) });
    root.innerHTML = '<div u2-confirm class=u2-badge>x</div>';
    await load(() => seen.includes('js confirm/confirm.js') && seen.includes('css badge/badge.css'), () => `loaded (${seen})`);
    await tick(100);
    truthy(!seen.includes('css confirm/confirm.css') && !seen.includes('js badge/badge.js'), `no requests for what does not exist (${seen})`);
});

test.skip(!scoped, 'extra elements of a project (u2-calendar-item) are defined in the root too', async () => {
    const root = host('<u2-calendar-item start=2024-01-01>x</u2-calendar-item>');
    await load(() => root.customElementRegistry.get('u2-calendar-item'), 'u2-calendar-item in the root registry');
    truthy(root.customElementRegistry.get('u2-calendar'), 'and its project element');
});

test('svg elements (className is an SVGAnimatedString) and attributes with a suffix', async () => {
    const seen = [];
    const root = fixture('<div></div>').attachShadow({ mode: 'open' });
    enhance(root, { onLoad: (kind, url) => seen.push(url.split('/').pop()) });
    root.innerHTML = '<svg class="u2-x"><circle/></svg><div u2-href-target=_blank u2-href="#y">x</div>';
    await load(() => seen.includes('href.js'), 'u2-href-target belongs to href');
    truthy(!seen.includes('x.css'), 'an svg class is not read as a u2 class');
});

test('elements nested deep in added markup are found', async () => {
    const root = host();
    const wrap = document.createElement('section');
    wrap.innerHTML = '<div><div><p><u2-rating></u2-rating></p></div></div>';
    root.append(wrap);
    await load(() => registryOf(root).get('u2-rating'), 'u2-rating defined');
});

test('an attribute that exports its definition is defined in the root\'s attribute registry', async () => {
    const root = host('<div u2-href="#x">x</div>');
    const own = attributesOf(root);
    truthy(own && own !== customAttributes, 'attachShadow() gives the root the attribute registry of this version');
    await load(() => own.get('u2-href'), 'u2-href defined in it');
});

test('a root without an attribute registry gets the document\'s, as elements fall back to customElements', () => {
    const root = fixture('<div></div>').attachShadow({ mode: 'open' });
    enhance(root)();
    equal(attributesOf(root), customAttributes);
});
