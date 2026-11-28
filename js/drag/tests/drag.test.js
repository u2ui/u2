import { test, truthy, equal, near, fixture, frame } from '../../../u2/tests/harness.js';
import * as dnd from '../drag.js';
import { indicateDrop } from '../indicateDrop.js';

const fire = (target, type) => target.dispatchEvent(new DragEvent(type, { bubbles: true, composed: true, cancelable: true, dataTransfer: new DataTransfer() }));

test('dragged: the draggable element of the current drag', async () => {
    const el = fixture('<div draggable=true><span>handle</span></div>');
    fire(el.firstElementChild, 'dragstart'); // started on a child
    equal(dnd.dragged, el);
    truthy(el.classList.contains(':dragging-image'), 'styled for the drag image first');
    await frame();
    truthy(el.classList.contains(':dragging') && !el.classList.contains(':dragging-image'), 'then as dragging');
    fire(el, 'dragend');
    truthy(!el.classList.contains(':dragging'));
    equal(dnd.dragged, null, 'over: a later drag from outside (a file) is not this element again');
});

test('dragged inside a shadow root is the real element, not the host', () => {
    const host = fixture('<div></div>');
    host.attachShadow({ mode: 'open' }).innerHTML = '<p draggable=true>inner</p>';
    const inner = host.shadowRoot.firstElementChild;
    fire(inner, 'dragstart');
    equal(dnd.dragged, inner);
    fire(inner, 'dragend');
});

test('a drag of something that is not draggable (text, a file) leaves dragged empty', () => {
    const el = fixture('<p>text</p>');
    fire(el, 'dragstart');
    equal(dnd.dragged, undefined);
});

const indicator = () => document.getElementById('drop-indicator');
const box = el => el.getBoundingClientRect();

test('indicateDrop(): a line before or after the element, a frame into it', () => {
    const el = fixture('<div style="height:40px; margin-top:20px; padding:5px">x</div>');
    const r = box(el);
    indicateDrop('before', el);
    truthy(indicator().matches(':popover-open'), 'shown');
    near(parseFloat(indicator().style.top), r.top - 1, 'line at the top edge');
    near(parseFloat(indicator().style.width), r.width);
    indicateDrop('after', el);
    near(parseFloat(indicator().style.top), r.bottom - 1, 'line at the bottom edge');
    indicateDrop('into', el);
    truthy(indicator().hasAttribute('data-into'), 'a frame');
    near(parseFloat(indicator().style.height), r.height);
    indicateDrop(null);
    truthy(!indicator().matches(':popover-open'), 'hidden');
});

test('indicateDrop(): box "content" measures inside the padding', () => {
    const el = fixture('<div style="height:40px; padding:5px 10px">x</div>');
    const r = box(el);
    indicateDrop('into', el, { box: 'content' });
    near(parseFloat(indicator().style.left), r.left + 10);
    near(parseFloat(indicator().style.width), r.width - 20);
    near(parseFloat(indicator().style.height), r.height - 10);
    indicateDrop(null);
});
