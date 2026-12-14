import { test, truthy, equal, fixture, watchConsole, user } from '../../../u2/tests/harness.js';
import { customAttributes } from '../../../js/customAttribute/customAttribute.js';
import focusgroup from '../focusgroup.js';
customAttributes.define('u2-focusgroup', focusgroup); // the file only exports its definition

// keys are dispatched as keydown events on the focused element; the focus moves for real

/** The focused element, also inside shadow roots. */
function focused() {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    return el;
}
/** Focus the element, press the key on it; whether the key was taken (default prevented). */
function press(el, code, init = {}) {
    el.focus();
    return !el.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, composed: true, cancelable: true, ...init }));
}
const group = html => fixture(html).parentNode;
const $ = (root, id) => root.querySelector('#' + id);
const tabIndexes = (...els) => els.map(el => el.getAttribute('tabindex')).join();

test('moving', () => {
    const f = group(`<div u2-focusgroup><button id=a>a</button><button id=b>b</button><button id=c disabled>c</button><button id=d>d</button></div>`);
    truthy(press($(f, 'a'), 'ArrowRight') && focused() === $(f, 'b'), 'right: to the next, the key is taken');
    truthy(press($(f, 'b'), 'ArrowDown') && focused() === $(f, 'd'), 'down as well, a disabled item is skipped');
    truthy(press($(f, 'b'), 'ArrowLeft') && focused() === $(f, 'a'), 'left: to the previous');
    truthy(!press($(f, 'd'), 'ArrowRight') && focused() === $(f, 'd'), 'at the end: stays, the key is not taken');
    truthy(!press($(f, 'a'), 'ArrowUp') && focused() === $(f, 'a'), 'at the start: stays');
});

test('hidden and inert items are skipped', () => {
    const f = group(`<div u2-focusgroup><button id=a>a</button><button id=b hidden>b</button><span inert><button id=c>c</button></span><button id=d>d</button></div>`);
    truthy(press($(f, 'a'), 'ArrowRight') && focused() === $(f, 'd'));
});

test('modifier keys, keys taken before and other keys do nothing', () => {
    const f = group(`<div u2-focusgroup><button id=a>a</button><button id=b>b</button></div>`);
    for (const key of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
        truthy(!press($(f, 'a'), 'ArrowRight', { [key]: true }) && focused() === $(f, 'a'), `with ${key}: nothing`);
    }
    $(f, 'a').focus();
    const e = new KeyboardEvent('keydown', { code: 'ArrowRight', bubbles: true, cancelable: true });
    e.preventDefault();
    $(f, 'a').dispatchEvent(e);
    truthy(focused() === $(f, 'a'), 'a key taken before: nothing');
    truthy(!press($(f, 'a'), 'Home') && focused() === $(f, 'a'), 'another key: nothing');
});

test('wrap', () => {
    const f = group(`<div u2-focusgroup=wrap><button id=a>a</button><button id=b>b</button><button id=c>c</button></div>`);
    truthy(press($(f, 'c'), 'ArrowRight') && focused() === $(f, 'a'), 'past the last to the first');
    truthy(press($(f, 'a'), 'ArrowLeft') && focused() === $(f, 'c'), 'before the first to the last');
    const one = group(`<div u2-focusgroup=wrap><button id=a>a</button></div>`);
    truthy(!press($(one, 'a'), 'ArrowRight'), 'a single item: the key is not taken');
});

test('axes', () => {
    const h = group(`<div u2-focusgroup=horizontal><button id=a>a</button><button id=b>b</button></div>`);
    truthy(press($(h, 'a'), 'ArrowRight') && focused() === $(h, 'b'), 'horizontal: left and right');
    truthy(!press($(h, 'a'), 'ArrowDown') && focused() === $(h, 'a'), 'horizontal: not up and down');
    const v = group(`<div u2-focusgroup=vertical><button id=a>a</button><button id=b>b</button></div>`);
    truthy(press($(v, 'a'), 'ArrowDown') && focused() === $(v, 'b'), 'vertical: up and down');
    truthy(!press($(v, 'a'), 'ArrowRight') && focused() === $(v, 'a'), 'vertical: not left and right');
    const both = group(`<div u2-focusgroup="horizontal vertical"><button id=a>a</button><button id=b>b</button></div>`);
    truthy(press($(both, 'a'), 'ArrowDown') && press($(both, 'b'), 'ArrowLeft'), 'both named: both');
});

test('fields keep the keys they need', () => {
    const f = group(`<div u2-focusgroup>
        <button id=first>first</button><input id=text><input id=box type=checkbox>
        <select id=select><option>1<option>2</select><textarea id=area></textarea>
        <input id=number type=number><input id=range type=range><input id=date type=date><button id=last>last</button></div>`);
    truthy(!press($(f, 'text'), 'ArrowRight') && press($(f, 'text'), 'ArrowDown'), 'text: left/right stay, up/down move');
    truthy(press($(f, 'box'), 'ArrowRight') && press($(f, 'box'), 'ArrowDown'), 'checkbox: all move');
    truthy(press($(f, 'select'), 'ArrowRight') && !press($(f, 'select'), 'ArrowDown'), 'select: left/right move, up/down stay');
    truthy(!press($(f, 'area'), 'ArrowRight') && !press($(f, 'area'), 'ArrowDown'), 'textarea: all stay');
    for (const id of ['number', 'range', 'date']) {
        truthy(!press($(f, id), 'ArrowRight') && !press($(f, id), 'ArrowDown') && focused() === $(f, id), `${id}: all stay`);
    }
});

test('nested groups', () => {
    const f = group(`<div u2-focusgroup=horizontal>
        <button id=a>a</button>
        <div u2-focusgroup=vertical><button id=i1>i1</button><button id=i2>i2</button></div>
        <button id=own u2-focusgroup>own</button>
        <button id=b>b</button></div>`);
    truthy(press($(f, 'a'), 'ArrowRight') && focused() === $(f, 'b'), 'the outer group skips the inner one and an item that is a group itself');
    truthy(press($(f, 'i1'), 'ArrowDown') && focused() === $(f, 'i2'), 'the inner group moves within itself');
    truthy(!press($(f, 'i1'), 'ArrowRight') && focused() === $(f, 'i1'), 'the inner group does not take the outer axis');
});

test('shadow dom: a group inside, slotted items, a component inside a group', () => {
    const f = group(`<div id=host></div><div id=slotting><button id=s1>s1</button><button id=s2>s2</button></div>
        <div u2-focusgroup><button id=a>a</button><span id=component></span><button id=b>b</button></div>`);
    const root = $(f, 'host').attachShadow({ mode: 'open' });
    root.innerHTML = `<div u2-focusgroup><button id=x1>x1</button><button id=x2>x2</button></div>`;
    truthy(press($(root, 'x1'), 'ArrowRight') && focused() === $(root, 'x2'), 'a group inside a shadow root');
    $(f, 'slotting').attachShadow({ mode: 'open' }).innerHTML = `<div u2-focusgroup><slot></slot></div>`;
    truthy(press($(f, 's1'), 'ArrowRight') && focused() === $(f, 's2'), 'slotted items');
    const component = $(f, 'component').attachShadow({ mode: 'open' });
    component.innerHTML = `<button id=y>y</button>`;
    const warnings = watchConsole('warn');
    const taken = press($(component, 'y'), 'ArrowRight');
    truthy(!taken && focused() === $(component, 'y') && !warnings.length, 'a button in a component inside a group: not an item, no warning');
});

test('memory: the item focused last is the only tab stop', () => {
    const f = group(`<div u2-focusgroup><button id=a>a</button><button id=b>b</button><div u2-focusgroup><button id=i>i</button></div></div>`);
    const [a, b, i] = ['a', 'b', 'i'].map(id => $(f, id));
    equal(tabIndexes(a, b), ',', 'nothing set before a focus');
    press(a, 'ArrowRight');
    equal(tabIndexes(a, b), '-1,0', 'by arrow key');
    a.focus();
    equal(tabIndexes(a, b), '0,-1', 'by script or click');
    i.focus();
    equal(tabIndexes(a, b, i), '0,-1,0', 'an item of a nested group is its own group\'s tab stop, the outer one stays');
});

test('memory inside a shadow root, and nomemory', () => {
    const host = fixture('<div></div>');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<div u2-focusgroup><button id=a>a</button><button id=b>b</button></div>`;
    $(root, 'b').focus();
    equal(tabIndexes($(root, 'a'), $(root, 'b')), '-1,0', 'inside a shadow root');
    const off = group(`<div u2-focusgroup=nomemory><button id=a>a</button><button id=b>b</button></div>`);
    press($(off, 'a'), 'ArrowRight');
    truthy(focused() === $(off, 'b') && tabIndexes($(off, 'a'), $(off, 'b')) === ',', 'nomemory: moves, but sets no tabindex');
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'real keys: arrows move, Tab leaves the group at its remembered item', async () => {
    const f = group(`<button id=before>before</button><div u2-focusgroup><button id=a>a</button><button id=b>b</button><button id=c>c</button></div><button id=after>after</button>`);
    $(f, 'a').focus();
    await user.press('ArrowRight');
    await user.press('ArrowRight');
    equal(focused(), $(f, 'c'));
    await user.press('Tab');
    equal(focused(), $(f, 'after'), 'one tab stop for the group');
    await user.press('Tab', { shift: true });
    equal(focused(), $(f, 'c'), 'back in: the item focused last');
});
