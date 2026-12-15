import { test, truthy, equal, fixture, after, user } from '../../../u2/tests/harness.js';
import { customAttributes } from '../../../js/customAttribute/customAttribute.js';
import href from '../href.js';

// the file only exports its definition: defined here, as auto.js and enhance() do, with its css
customAttributes.get('u2-href') || customAttributes.define('u2-href', href);
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../href.css', import.meta.url) }));

/** window.open recorded instead of opening anything. */
function stubOpen() {
    const calls = [], open = window.open;
    window.open = (...args) => { calls.push(args); return null; };
    after(() => window.open = open);
    return calls;
}
const click = (el, init = {}) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true, button: 0, ...init })); // composed, as real clicks are
const resetHash = () => history.replaceState(null, '', location.pathname + location.search);

test('a click anywhere on the element follows the url', () => {
    resetHash();
    const row = fixture('<div u2-href="#row-1"><span>cell</span></div>');
    click(row.querySelector('span'));
    equal(location.hash, '#row-1');
});

test('an empty u2-href takes the url of the first link inside', () => {
    resetHash();
    const card = fixture('<article u2-href><h3>title</h3><a href="#card-link">more</a></article>');
    click(card.querySelector('h3'));
    equal(location.hash, '#card-link');
});

test('interactive content inside keeps its own click', () => {
    resetHash();
    const row = fixture('<div u2-href="#nope"><button>b</button><input><label>l</label><a href="#own">a</a></div>');
    for (const el of row.querySelectorAll('button, input, label')) click(el);
    equal(location.hash, '');
});

test('not on other buttons, a prevented click, or when text is selected', () => {
    resetHash();
    const row = fixture('<div u2-href="#nope"><span>some text</span></div>');
    const span = row.querySelector('span');
    click(span, { button: 1 });
    span.addEventListener('click', e => e.preventDefault(), { once: true });
    click(span);
    getSelection().selectAllChildren(span);
    click(span);
    getSelection().removeAllRanges();
    equal(location.hash, '');
});

test('ctrl/meta-click and u2-href-target open a new window', () => {
    const calls = stubOpen();
    const row = fixture('<div u2-href="#new">x</div>');
    click(row, { ctrlKey: true });
    equal(calls[0]?.[1], '_blank');
    row.setAttribute('u2-href-target', 'other');
    click(row);
    equal(calls[1]?.slice(1), ['other', 'noopener,noreferrer']);
});

test('javascript: urls are never followed', () => {
    const calls = stubOpen();
    const row = fixture('<div u2-href="javascript:window.u2HrefHacked=1" u2-href-target=_blank>x</div>');
    click(row);
    equal(calls.length, 0);
    truthy(!window.u2HrefHacked);
});

test('only known protocols are followed, relative urls always', () => {
    const calls = stubOpen();
    const follows = url => {
        click(fixture(`<div u2-href="${url}" u2-href-target=_blank>x</div>`));
        return !!calls.pop();
    };
    for (const url of ['page', '../page', '/page', '?a=1', '#a', 'https://a.ch', 'mailto:a@a.ch', 'tel:+41']) truthy(follows(url), url);
    for (const url of ['data:text/html,x', 'JavaScript:0', 'some-app:x']) truthy(!follows(url), url);
});

test('inside a shadow root: found there, its interactive content keeps its click', () => {
    resetHash();
    const root = fixture('<div></div>').attachShadow({ mode: 'open' });
    root.innerHTML = '<div u2-href="#shadow"><span>x</span><button>b</button></div>';
    click(root.querySelector('button'));
    equal(location.hash, '', 'a button inside');
    click(root.querySelector('span'));
    equal(location.hash, '#shadow');
});

test('a shadow root with a registry of its own defining u2-href: this one stays out', async () => {
    resetHash();
    const { CustomAttributeRegistry } = await import('../../../js/customAttribute/customAttribute.js');
    const root = fixture('<div></div>').attachShadow({ mode: 'open' }), own = new CustomAttributeRegistry(), got = [];
    own.define('u2-href', { events: { click: (e, el) => got.push(el.id) } });
    own.initialize(root);
    root.innerHTML = '<div id=own u2-href="#nope">x</div>';
    click(root.firstChild);
    equal(got, ['own']);
    equal(location.hash, '');
});

test('the definition is exported: a shadow root defines it in its own registry', async () => {
    resetHash();
    const [{ CustomAttributeRegistry }, { default: href }] = await Promise.all([import('../../../js/customAttribute/customAttribute.js'), import('../href.js')]);
    const root = fixture('<div></div>').attachShadow({ mode: 'open' }), own = new CustomAttributeRegistry();
    own.define('u2-href', href);
    own.initialize(root);
    root.innerHTML = '<div u2-href="#own-registry">x</div>';
    click(root.firstChild);
    equal(location.hash, '#own-registry');
});

test('resolved against <base>; an invalid url is no link', () => {
    const calls = stubOpen();
    const base = document.head.appendChild(Object.assign(document.createElement('base'), { href: 'https://example.com/dir/' }));
    after(() => base.remove());
    click(fixture('<div u2-href="page" u2-href-target=_blank>x</div>'));
    equal(calls[0]?.[0], 'https://example.com/dir/page');
    click(fixture('<div u2-href="http://[bad" u2-href-target=_blank>x</div>'));
    equal(calls.length, 1);
});

test('the element shows a pointer', () => {
    equal(getComputedStyle(fixture('<div u2-href="#x">x</div>')).cursor, 'pointer');
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'a real click follows, selecting text by dragging does not', async () => {
    resetHash();
    const row = fixture('<div u2-href="#real-1" style="padding:10px"><span>some text to select here</span></div>');
    await user.drag(row.querySelector('span'), [row.getBoundingClientRect().left + 150, row.getBoundingClientRect().top + 15], { at: [.05, .5] });
    equal(location.hash, '', 'a selection is no click');
    getSelection().removeAllRanges();
    await user.click(row);
    equal(location.hash, '#real-1');
});
