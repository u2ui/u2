import { test, truthy, equal, throws, fixture, tick } from '../../../u2/tests/harness.js';
import { customAttributes, CustomAttributeRegistry, registryFor, registryOf } from '../customAttribute.js';

const flush = () => tick(); // mutation records are delivered as a microtask
let n = 0;
/** A name of its own per test: a definition cannot be taken back, as with customElements. */
const unique = () => `x-attr${++n}`;
/** A definition that logs its lifecycle as "+id", "~id=value", "-id". */
function logged(log, more = {}) {
    return {
        connected: (el, value) => (log.push(`+${el.id}${value ? '=' + value : ''}`), () => log.push('-' + el.id)),
        changed: (el, value) => log.push(`~${el.id}=${value}`),
        ...more,
    };
}
function host(markup = '', registry = false) {
    const root = fixture('<div></div>').attachShadow({mode: 'open'});
    if (registry) new CustomAttributeRegistry().initialize(root);
    root.innerHTML = markup;
    return root;
}

test('the document has a registry, on a symbol every copy of u2 finds', () => {
    equal(document[Symbol.for('u2.customAttributes')], customAttributes);
});

test('a name needs a hyphen, not aria-, and is defined once: the first definition wins', () => {
    throws(() => customAttributes.define('plain', {}), DOMException);
    throws(() => customAttributes.define('aria-x', {}), DOMException);
    const name = unique(), first = {};
    customAttributes.define(name, first);
    throws(() => customAttributes.define(name, {}), DOMException);
    equal(customAttributes.get(name), first);
});

test('whenDefined() resolves once it is defined', async () => {
    const name = unique();
    let done = false;
    customAttributes.whenDefined(name).then(() => done = true);
    await tick();
    truthy(!done, 'not yet');
    customAttributes.define(name, {});
    await tick();
    truthy(done);
});

test('without changed, a new value cleans up and connects again', async () => {
    const name = unique(), log = [], p = fixture(`<p id=a ${name}=1></p>`);
    customAttributes.define(name, {connected: (el, value) => (log.push('+' + value), () => log.push('-' + value))});
    p.setAttribute(name, "2");
    await flush();
    equal(log, ['+1', '-1', '+2']);
});

test('connected for the elements already there, at once', () => {
    const name = unique(), log = [];
    fixture(`<i id=a ${name}=1></i><div><i id=b ${name}></i></div>`);
    customAttributes.define(name, logged(log));
    equal(log, ['+a=1', '+b']);
});

test('added, changed, removed: the attribute and the element', async () => {
    const name = unique(), log = [];
    customAttributes.define(name, logged(log));
    const root = fixture('<i id=a></i>').parentNode;
    const a = root.firstElementChild;
    a.setAttribute(name, 'x');
    await flush();
    a.setAttribute(name, 'y');
    await flush();
    a.removeAttribute(name);
    await flush();
    root.insertAdjacentHTML('beforeend', `<div><i id=b ${name}></i></div>`);
    await flush();
    root.lastElementChild.remove();
    await flush();
    equal(log, ['+a=x', '~a=y', '-a', '+b', '-b']);
});

test('moved within the document: no disconnect, no connect again', async () => {
    const name = unique(), log = [];
    customAttributes.define(name, logged(log));
    const root = fixture(`<i id=a ${name}></i><div></div>`).parentNode;
    await flush();
    root.lastElementChild.append(root.firstElementChild);
    await flush();
    equal(log, ['+a']);
});

test('an event goes to the closest element with the attribute, only to it', () => {
    const name = unique(), got = [];
    customAttributes.define(name, {events: {click: (e, el) => got.push(el.id)}});
    fixture(`<div id=outer ${name}><div id=inner ${name}><b>x</b></div></div>`).querySelector('b').click();
    equal(got, ['inner']);
});

test('capture: before the listeners of the element, events after them, per event', () => {
    const name = unique(), got = [];
    customAttributes.define(name, {capture: {click: () => got.push('capture')}, events: {click: () => got.push('bubble')}});
    const el = fixture(`<button ${name}>x</button>`);
    el.addEventListener('click', () => got.push('element'));
    el.click();
    equal(got, ['capture', 'element', 'bubble']);
});

test('a failing callback is reported, the others go on', async () => {
    const name = unique(), got = [], reported = [];
    const report = globalThis.reportError;
    globalThis.reportError = error => reported.push(error.message);
    try {
        customAttributes.define(name, {connected: el => { if (el.id === 'a') throw new Error('boom'); got.push(el.id); }});
        fixture(`<i id=a ${name}></i><i id=b ${name}></i>`);
        await flush();
    } finally { globalThis.reportError = report; }
    equal(got, ['b']);
    equal(reported, ['boom']);
});

test('a shadow root with a registry of its own: its definition, not the document\'s', async () => {
    const name = unique(), doc = [], own = [];
    customAttributes.define(name, {...logged(doc), events: {click: (e, el) => doc.push('click ' + el.id)}});
    const root = host(`<b id=a ${name}>x</b>`, true);
    const registry = root[Symbol.for('u2.customAttributes')];
    truthy(registry !== customAttributes);
    registry.define(name, {...logged(own), events: {click: (e, el) => own.push('click ' + el.id)}});
    equal(registryFor(root.firstElementChild, name), registry);
    root.firstElementChild.click();
    await flush();
    equal(own, ['+a', 'click a']);
    equal(doc, [], 'the document leaves it alone');
});

test('a shadow root without one falls back to the document: composed events, no lifecycle', () => {
    const name = unique(), log = [];
    customAttributes.define(name, {...logged(log), events: {click: (e, el) => log.push('click ' + el.id)}});
    const root = host(`<b id=a ${name}>x</b>`);
    equal(registryFor(root.firstElementChild, name), customAttributes);
    root.firstElementChild.click();
    equal(log, ['click a']);
});

test('the document\'s registry initialized for a shadow root too: its lifecycle, its events once', async () => {
    const name = unique(), log = [];
    customAttributes.define(name, {...logged(log), events: {click: (e, el) => log.push('click ' + el.id), change: (e, el) => log.push('change ' + el.id)}});
    const root = host(`<details id=a ${name}><summary>x</summary></details>`);
    customAttributes.initialize(root);
    const el = root.firstElementChild;
    el.click();
    el.dispatchEvent(new Event('change', {bubbles: true})); // not composed: only the shadow root sees it
    el.remove();
    await flush();
    equal(log, ['+a', 'click a', 'change a', '-a']);
});

test('one registry for several shadow roots, as a scoped custom element registry', () => {
    const name = unique(), got = [], registry = new CustomAttributeRegistry();
    registry.define(name, {connected: el => got.push(el.id)});
    const a = host(`<i id=a ${name}></i>`), b = host(`<i id=b ${name}></i>`);
    registry.initialize(a);
    registry.initialize(b);
    equal(got, ['a', 'b']);
});

test('a root takes one registry: initializing it again throws, as a second copy of u2 would find the first', () => {
    throws(() => new CustomAttributeRegistry().initialize(document), DOMException);
    const root = host('', true);
    throws(() => customAttributes.initialize(root), DOMException);
});

test('an attribute without a lifecycle costs no observer: its events only', async () => {
    const name = unique(), got = [];
    customAttributes.define(name, {events: {click: (e, el) => got.push(el.id)}});
    const el = fixture(`<b id=a ${name}>x</b>`);
    el.click();
    el.removeAttribute(name);
    el.click();
    equal(got, ['a']);
});

test('another copy of the module (another url, another version) uses the same registry: its define loses', async () => {
    const copy = await import('../customAttribute.js?another-copy');
    truthy(copy.CustomAttributeRegistry !== CustomAttributeRegistry, 'a module of its own');
    equal(copy.customAttributes, customAttributes);
    const name = unique(), got = [];
    customAttributes.define(name, {events: {click: () => got.push('first')}});
    if (!copy.customAttributes.get(name)) copy.customAttributes.define(name, {events: {click: () => got.push('second')}});
    fixture(`<b ${name}>x</b>`).click();
    equal(got, ['first']);
});

test('touch and wheel are passive: a handler cannot stop scrolling, also in a shadow root', () => {
    const name = unique();
    const host = fixture('<div></div>');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<p ${name}></p>`;
    const registry = new CustomAttributeRegistry();
    registry.initialize(root);
    let called = false;
    registry.define(name, { events: { wheel(e) { called = true; e.preventDefault(); } } });
    const event = new WheelEvent('wheel', { bubbles: true, composed: true, cancelable: true });
    root.querySelector('p').dispatchEvent(event);
    truthy(called, 'the handler ran');
    equal(event.defaultPrevented, false, 'preventDefault() ignored');
});

test('registryOf(): the registry of the nearest root that has one, which then watches a bare shadow root too', async () => {
    const name = unique();
    const outer = fixture('<div></div>').attachShadow({ mode: 'open' });
    const own = new CustomAttributeRegistry();
    own.initialize(outer);
    outer.innerHTML = '<div></div>';
    const inner = outer.firstChild.attachShadow({ mode: 'open' });
    inner.innerHTML = `<p ${name}></p>`;
    equal(registryOf(inner), own, 'the outer root\'s, not the document\'s');
    equal(registryOf(document.body), customAttributes, 'the document\'s outside');
    let connected = false;
    own.define(name, { connected: () => { connected = true; } });
    await flush();
    truthy(connected, 'the bare inner shadow root is watched now');
});

test('rootEvents: every event of the root, once, at the root responsible for its target', () => {
    const name = unique();
    const host = fixture(`<div ${name}></div>`);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<input>';
    customAttributes.initialize(shadow);
    const calls = [];
    customAttributes.define(name, { rootEvents: { input: (e, root) => calls.push(root) } });
    document.body.appendChild(document.createElement('input')).dispatchEvent(new Event('input', { bubbles: true }));
    shadow.querySelector('input').dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    equal(calls.length, 2, 'without the attribute on the path, once per event');
    equal(calls[0], document, 'in the document');
    equal(calls[1], shadow, 'in the shadow root, not again at the document');
    document.body.lastElementChild.remove();
});
