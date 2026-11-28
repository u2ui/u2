import { test, equal, fixture } from '../../../u2/tests/harness.js';
import '../draghandle.js';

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

test('a handle has the grab cursor', () => {
    equal(getComputedStyle(fixture('<div draggable=false><i u2-draghandle>h</i></div>').firstElementChild).cursor, 'grab');
});
