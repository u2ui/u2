import { test, truthy, equal, fixture, watchConsole, user } from '../../../u2/tests/harness.js';
import { customAttributes } from '../../../js/customAttribute/customAttribute.js';
import movable from '../movable.js';
customAttributes.define('u2-movable', movable); // the file only exports its definition

/** Press at the center of `start`, move by dx/dy, release. */
function drag(start, dx, dy) {
    const r = start.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const at = (type, target, cx, cy) => target.dispatchEvent(new MouseEvent(type, { bubbles: true, composed: true, cancelable: true, button: 0, clientX: cx, clientY: cy }));
    at('mousedown', start, x, y);
    at('mousemove', document, x + dx / 2, y + dy / 2);
    at('mousemove', document, x + dx, y + dy);
    at('mouseup', document, x + dx, y + dy);
}
const translate = el => { const m = new DOMMatrix(getComputedStyle(el).transform); return [m.m41, m.m42]; };
const box = (style = '') => fixture(`<div u2-movable style="width:80px;height:40px;${style}">move</div>`);

test('dragging moves the element by translate', () => {
    watchConsole('log');
    const el = box();
    drag(el, 50, 30);
    equal(translate(el), [50, 30]);
});

test('a second drag continues from where it is', () => {
    watchConsole('log');
    const el = box();
    drag(el, 20, 0);
    drag(el, 20, 10);
    equal(translate(el), [40, 10]);
});

test('below the threshold nothing moves', () => {
    watchConsole('log');
    const el = box();
    drag(el, 4, 4);
    equal(translate(el), [0, 0]);
});

test('--u2-movable-x:false keeps it on its column', () => {
    watchConsole('log');
    const el = box('--u2-movable-x:false');
    drag(el, 50, 30);
    equal(translate(el), [0, 30]);
});

test('--u2-movable-method:position moves it with left/top', () => {
    watchConsole('log');
    const el = box('--u2-movable-method:position');
    drag(el, 50, 30);
    equal([el.style.left, el.style.top, el.style.position], ['50px', '30px', 'relative']);
    equal(el.style.transform, '');
});

test('with a handle, only the handle starts a drag', () => {
    watchConsole('log');
    const el = fixture('<div u2-movable style="width:200px"><b u2-movable-handler>handle</b><p>body</p></div>');
    drag(el.querySelector('p'), 50, 0);
    equal(translate(el), [0, 0], 'not from the body');
    drag(el.querySelector('b'), 50, 0);
    equal(translate(el), [50, 0], 'from the handle');
});

test('a nested movable moves on its own', () => {
    watchConsole('log');
    const outer = fixture('<div u2-movable style="width:200px;padding:20px"><div u2-movable style="width:50px">inner</div></div>');
    const inner = outer.firstElementChild;
    drag(inner, 30, 0);
    equal(translate(inner), [30, 0]);
    equal(translate(outer), [0, 0]);
});

test('other mouse buttons do nothing', () => {
    watchConsole('log');
    const el = box();
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 2, clientX: r.left + 5, clientY: r.top + 5 }));
    document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: r.left + 80, clientY: r.top + 5 }));
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    truthy(translate(el)[0] === 0);
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'a real mouse drag moves it', async () => {
    watchConsole('log');
    const el = box();
    const r = el.getBoundingClientRect();
    await user.drag(el, [r.left + r.width / 2 + 60, r.top + r.height / 2 + 25]);
    const [x, y] = translate(el);
    truthy(Math.abs(x - 60) <= 1 && Math.abs(y - 25) <= 1, `moved by 60/25 (${x}/${y})`);
});
