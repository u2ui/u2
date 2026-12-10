import { test, truthy, equal, fixture, until, watchConsole } from '../../../u2/tests/harness.js';
import { accessible, todoName } from '../../../u2/tests/a11y.js';
import U2Ico from '../ico.js';
customElements.define('u2-ico', U2Ico);

const here = new URL('./', import.meta.url).href;
const logos = new URL('../../../u2/tools/logo/', import.meta.url).href;
const loaded = el => until(() => el.getAttribute('state') === 'loaded', () => `loaded (state ${el.getAttribute('state')})`);
/** Symbols in this document, found by --u2-ico-dir:'#…' */
const symbols = () => fixture(`<div hidden>
    <svg id=ico-star viewBox="0 0 10 10"><path id=inner d="M0 0h10v10z"/></svg>
    <svg id=ico-arrow_left viewBox="0 0 10 10"><path d="M0 0h5v5z"/></svg>
    <svg id=ico-ArrowLeft width=12 height=8><path d="M0 0h5v5z"/></svg></div>`);

test('the text is the icon name and its label', () => {
    const el = fixture('<u2-ico>home</u2-ico>');
    equal(el.getAttribute('icon'), 'home');
    equal(el.ariaLabel, 'home');
});

test('without --u2-ico-dir nothing is loaded, the text stays (an icon font may render it)', () => {
    const el = fixture('<u2-ico icon=star>★</u2-ico>');
    equal(el.textContent, '★');
    equal(el.getAttribute('state'), null);
});

test('an svg inside is kept as it is', () => {
    const el = fixture(`<u2-ico icon=star style="--u2-ico-dir:'#ico-{icon}'"><svg id=own></svg></u2-ico>`);
    truthy(el.querySelector('#own'));
});

test('--u2-ico-dir: the svg replaces the text, cleaned and hidden from assistive technology', async () => {
    symbols();
    const el = fixture(`<u2-ico icon=star style="--u2-ico-dir:'#ico-{icon}'">*</u2-ico>`);
    let event = false;
    el.addEventListener('u2-ico-loaded', () => event = true);
    await loaded(el);
    const svg = el.firstElementChild;
    equal(svg.localName, 'svg');
    equal(svg.ariaHidden, 'true');
    truthy(!el.querySelector('[id]'), 'no duplicate ids');
    truthy(event, 'u2-ico-loaded');
});

test('naming conventions of the directory: {icon_name}, {IconName}', async () => {
    symbols();
    const snake = fixture(`<u2-ico icon=arrow-left style="--u2-ico-dir:'#ico-{icon_name}'"></u2-ico>`);
    const pascal = fixture(`<u2-ico icon=arrow-left style="--u2-ico-dir:'#ico-{IconName}'"></u2-ico>`);
    await loaded(snake);
    await loaded(pascal);
    equal(pascal.firstElementChild.getAttribute('viewBox'), '0 0 12 8', 'a viewBox from width/height when it has none');
});

test('a directory of files, with or without a placeholder', async () => {
    const plain = fixture(`<u2-ico icon=u1 style="--u2-ico-dir:'${logos}'"></u2-ico>`);
    const template = fixture(`<u2-ico icon=u1 style="--u2-ico-dir:'${logos}{icon}.svg'"></u2-ico>`);
    await loaded(plain);
    await loaded(template);
    truthy(plain.querySelector('path'));
    truthy(!plain.firstElementChild.hasAttribute('xmlns'), 'xmlns, version and class removed');
});

test('a symbol inside an external file (file.svg#id)', async () => {
    const el = fixture(`<u2-ico icon=search style="--u2-ico-dir:'${here}util-multi.svg#{icon}'"></u2-ico>`);
    await loaded(el);
    truthy(el.querySelector('path'));
});

test('a missing icon: state fail, the text stays', async () => {
    const calls = watchConsole('error');
    const el = fixture(`<u2-ico icon=nope style="--u2-ico-dir:'${here}missing-{icon}.svg'">?</u2-ico>`);
    await until(() => el.getAttribute('state') === 'fail');
    equal(el.textContent, '?');
    truthy(calls.length, 'reported');
});

test('another icon attribute loads the other icon', async () => {
    symbols();
    const el = fixture(`<u2-ico icon=star style="--u2-ico-dir:'#ico-{icon_name}'"></u2-ico>`);
    await loaded(el);
    el.setAttribute('icon', 'arrow-left');
    await until(() => el.querySelector('path')?.getAttribute('d') === 'M0 0h5v5z', 'the new icon');
});

todoName('accessible: a loaded svg is hidden, the text it replaces stays its name', async () => {
    symbols();
    const el = fixture(`<button><u2-ico icon=star style="--u2-ico-dir:'#ico-{icon}'">star</u2-ico></button>`);
    await loaded(el.firstElementChild);
    accessible(el);
});

test('debug.js: collects the loaded icons of a directory into one sprite', async () => {
    const calls = watchConsole('log');
    await import('../debug.js');
    const el = fixture(`<u2-ico icon=u1 style="--u2-ico-dir:'${logos}{icon}.svg'"></u2-ico>`);
    await loaded(el);
    const dir = `'${logos}{icon}.svg'`;
    await until(() => u2IcoDebug.getAllIconSources().includes(dir), () => `registered (${u2IcoDebug.getAllIconSources()})`);
    const sprite = new DOMParser().parseFromString(u2IcoDebug.generateCombinedSvg(dir, 'x-'), 'image/svg+xml');
    truthy(sprite.querySelector('svg > svg#x-u1 path'), 'the icon as a nested svg with its (prefixed) id');
    const warns = watchConsole('warn');
    equal(u2IcoDebug.generateCombinedSvg('nowhere'), '');
    truthy(warns.length, 'an unknown directory warns');
    u2IcoDebug.outputAllCombinedSvgs();
    truthy(calls.some(c => c.text.includes('<svg')), 'printed for copying');
});

test('debug.js skips sprites, icons without a name and icons that did not load', async () => {
    await import('../debug.js');
    const before = new Map([...u2IcoDebug.getIconRegistry()].map(([dir, icons]) => [dir, icons.size]));
    symbols();
    const sprite = fixture(`<u2-ico icon=star style="--u2-ico-dir:'${here}util-multi.svg#{icon}'"></u2-ico>`);
    const unnamed = fixture(`<u2-ico style="--u2-ico-dir:'${logos}{icon}.svg'"></u2-ico>`);
    for (const el of [sprite, unnamed]) el.dispatchEvent(new CustomEvent('u2-ico-loaded', { bubbles: true, composed: true }));
    const empty = fixture(`<u2-ico icon=nothing style="--u2-ico-dir:'${logos}{icon}.svg'">x</u2-ico>`);
    empty.dispatchEvent(new CustomEvent('u2-ico-loaded', { bubbles: true, composed: true })); // no svg inside
    const after_ = new Map([...u2IcoDebug.getIconRegistry()].map(([dir, icons]) => [dir, icons.size]));
    truthy(![...after_.keys()].some(dir => dir.includes('.svg#')), 'no sprite directory registered');
    truthy(!u2IcoDebug.getIconRegistry().get(`'${logos}{icon}.svg'`)?.has('nothing'), 'not without an svg');
    equal(after_.get(`'${logos}{icon}.svg'`) ?? 0, before.get(`'${logos}{icon}.svg'`) ?? 0, 'nothing new for the directory');
});

test('debug.js loaded while the page still parses: prints the sprites once the document is ready', async () => {
    Object.defineProperty(document, 'readyState', { configurable: true, get: () => 'loading' });
    try { await import('../debug.js?while-loading'); } finally { delete document.readyState; }
    const calls = watchConsole('log');
    document.dispatchEvent(new Event('DOMContentLoaded'));
    await until(() => calls.some(c => /Combined SVG Sprite|No icons have been loaded/.test(c.text)), 'printed a second after DOMContentLoaded', 3000);
    calls.length = 0;
    u2IcoDebug.outputAllCombinedSvgs(); // the fresh copy: nothing registered yet
    truthy(calls.some(c => c.text.includes('No icons have been loaded yet')), 'says so when there is nothing');
});
