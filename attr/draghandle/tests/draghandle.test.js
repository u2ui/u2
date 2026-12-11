import { test, truthy, equal, fixture, until, user } from '../../../u2/tests/harness.js';
import { customAttributes } from '../../../js/customAttribute/customAttribute.js';
import draghandle from '../draghandle.js';
customAttributes.define('u2-draghandle', draghandle); // the file only exports its definition
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../draghandle.css', import.meta.url) }));

const move = target => target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, composed: true }));

test('the container is draggable only while the pointer is on its handle', () => {
    const item = fixture('<div draggable=false><span u2-draghandle>⠿</span><p>content</p></div>');
    move(item.querySelector('[u2-draghandle]'));
    equal(item.getAttribute('draggable'), 'true', 'on the handle');
    move(item.querySelector('p'));
    equal(item.getAttribute('draggable'), 'false', 'on the content');
});

test('from one handle to the next: only the second container is draggable', () => {
    const root = fixture('<div draggable=false id=a><i u2-draghandle></i></div><div draggable=false id=b><i u2-draghandle></i></div>').parentNode;
    const [a, b] = root.children;
    move(a.firstElementChild);
    move(b.firstElementChild);
    equal([a.getAttribute('draggable'), b.getAttribute('draggable')], ['false', 'true']);
    move(document.body);
});

test('a handle inside a shadow root', () => {
    const item = fixture('<div draggable=false></div>');
    const host = item.appendChild(document.createElement('div'));
    host.attachShadow({ mode: 'open' }).innerHTML = '<div draggable=false><b u2-draghandle>h</b></div>';
    const inner = host.shadowRoot.firstElementChild;
    move(inner.firstElementChild);
    equal(inner.getAttribute('draggable'), 'true', 'the container in the shadow root');
    move(document.body);
    equal(inner.getAttribute('draggable'), 'false');
});

test('a move that reports a pressed button without a press still arms the container', () => {
    const item = fixture('<div draggable=false><i u2-draghandle>h</i><p>content</p></div>');
    item.querySelector('i').dispatchEvent(new PointerEvent('pointermove', { bubbles: true, composed: true, buttons: 1 }));
    equal(item.getAttribute('draggable'), 'true');
    move(document.body);
});

test('while pressed, leaving the handle keeps the container draggable', () => {
    const item = fixture('<div draggable=false><i u2-draghandle>h</i><p>content</p></div>');
    const handle = item.querySelector('i');
    handle.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, buttons: 1 }));
    equal(item.getAttribute('draggable'), 'true', 'armed by the press itself');
    move(item.querySelector('p'));
    equal(item.getAttribute('draggable'), 'true', 'still, the pointer is pressed');
    document.dispatchEvent(new PointerEvent('pointerup'));
    move(item.querySelector('p'));
    equal(item.getAttribute('draggable'), 'false', 'released');
});

test('a handle has the grab cursor', () => {
    equal(getComputedStyle(fixture('<div draggable=false><i u2-draghandle>h</i></div>').firstElementChild).cursor, 'grab');
});

/* real input (trusted events, by the runner) */
test.skip(!user.drops, 'only the handle starts a real drag, also a fast one off a small handle', async () => {
    const box = fixture('<div><div draggable=false id=item><b u2-draghandle style="display:inline-block;width:20px">⠿</b><span>text to select</span></div><div id=target style="height:50px"></div></div>');
    const item = box.querySelector('#item'), target = box.querySelector('#target');
    let started = 0;
    item.addEventListener('dragstart', () => started++);
    target.addEventListener('dragover', e => e.preventDefault());
    await user.drag(item.querySelector('span'), target);
    equal(started, 0, 'from the text: no drag (it selects)');
    await user.drag(item.querySelector('b'), target);
    equal(started, 1, 'from the handle: a drag');
});
