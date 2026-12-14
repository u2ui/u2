import { test, truthy, equal, fixture, tick, after } from '../../../u2/tests/harness.js';
import { SelectorObserver } from '../SelectorObserver.js';

/** An observer that records on/off as "+id" / "-id". */
function observe(selector, options) {
    const log = [];
    const observer = new SelectorObserver({ on: el => log.push('+' + el.id), off: el => log.push('-' + el.id) });
    observer.observe(selector, options);
    after(() => observer.disconnect());
    return log;
}
const flush = () => tick(); // mutation records are delivered as a microtask

test('on for the elements already there', () => {
    fixture('<i id=a class=so-1></i><i id=b class=so-1></i>');
    equal(observe('.so-1'), ['+a', '+b']);
});

test('on for added elements, also deep inside what is added', async () => {
    const root = fixture('');
    const log = observe('.so-2');
    root.innerHTML = '<i id=a class=so-2></i><div><p><i id=b class=so-2></i></p></div>';
    await flush();
    equal(log, ['+a', '+b']);
});

test('off for removed elements, also inside a removed subtree', async () => {
    const root = fixture('<i id=a class=so-3></i><div><i id=b class=so-3></i></div>').parentNode;
    const log = observe('.so-3');
    root.querySelector('div').remove();
    root.querySelector('#a').remove();
    await flush();
    equal(log, ['+a', '+b', '-b', '-a']);
});

test('attribute changes: on when it starts to match, off when it stops', async () => {
    const el = fixture('<i id=a></i>');
    const log = observe('.so-4');
    el.className = 'so-4';
    await flush();
    el.className = '';
    await flush();
    equal(log, ['+a', '-a']);
});

test('once per element: no second on while it matches', async () => {
    const el = fixture('<i id=a class=so-5></i>');
    const log = observe('.so-5');
    el.classList.add('other');
    el.title = 'x';
    await flush();
    equal(log, ['+a']);
});

test('moved within the document: off and on again, as an element\'s disconnected/connected', async () => {
    const root = fixture('<div id=from><i id=a class=so-6></i></div><div id=to></div>').parentNode;
    const log = observe('.so-6');
    root.querySelector('#to').append(root.querySelector('#a'));
    await flush();
    equal(log, ['+a', '-a', '+a']);
});

test('added and removed again in one batch: nothing', async () => {
    const root = fixture('');
    const log = observe('.so-7');
    const el = Object.assign(document.createElement('i'), { id: 'a', className: 'so-7' });
    root.append(el);
    el.remove();
    await flush();
    equal(log, []);
});

test('disconnect stops it', async () => {
    const root = fixture('');
    const log = [];
    const observer = new SelectorObserver({ on: el => log.push(el.id) });
    observer.observe('.so-8');
    observer.disconnect();
    root.innerHTML = '<i id=a class=so-8></i>';
    await flush();
    equal(log, []);
});

test('root: inside a shadow root, not outside it', async () => {
    const host = fixture('<div></div>');
    const shadow = host.attachShadow({ mode: 'open' });
    const log = observe('.so-9', { root: shadow });
    shadow.innerHTML = '<i id=in class=so-9></i>';
    fixture('<i id=out class=so-9></i>');
    await flush();
    equal(log, ['+in']);
});

test('a root left by its last observer works again for a new one', async () => {
    const shadow = fixture('<div></div>').attachShadow({ mode: 'open' });
    const first = new SelectorObserver({ on() {} });
    first.observe('.so-12', { root: shadow });
    first.disconnect();
    const log = observe('.so-12', { root: shadow });
    shadow.innerHTML = '<i id=again class=so-12></i>';
    await flush();
    equal(log, ['+again']);
});

test('deep: an attribute change on an ancestor rechecks the subtree', async () => {
    const root = fixture('<div id=p><i id=a></i></div>');
    const log = observe('.so-10 > i', { deep: true });
    root.className = 'so-10';
    await flush();
    equal(log, ['+a']);
});

test('two observers on the same selector each get their calls', async () => {
    const root = fixture('');
    const a = observe('.so-11'), b = observe('.so-11');
    root.innerHTML = '<i id=x class=so-11></i>';
    await flush();
    equal([a, b], [['+x'], ['+x']]);
});
