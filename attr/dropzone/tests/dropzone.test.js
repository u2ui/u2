import { test, truthy, equal, fixture, until, watchConsole } from '../../../u2/tests/harness.js';
import '../dropzone.js';

/** A drag as the browser fires it: dragstart on the source, dragover/drop at a point, dragend. */
function dragging(source) {
    const dataTransfer = new DataTransfer();
    const fire = (target, type, init = {}) => {
        const e = new DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer, ...init });
        target.dispatchEvent(e);
        return e;
    };
    fire(source, 'dragstart');
    const at = (el, where) => { // a point in the upper or lower half of el
        const r = el.getBoundingClientRect();
        return { clientX: r.left + r.width / 2, clientY: where === 'before' ? r.top + 2 : r.bottom - 2 };
    };
    return {
        over: (zone, el, where) => fire(zone, 'dragover', el ? at(el, where) : {}),
        drop: (zone, el, where) => fire(zone, 'drop', el ? at(el, where) : {}),
        end: (dropped = true) => { dataTransfer.dropEffect = dropped ? 'move' : 'none'; fire(source, 'dragend'); },
    };
}
const texts = zone => [...zone.children].map(c => c.textContent).join('');
const list = (attr = '', items = 'abc') => fixture(`<div u2-dropzone${attr}>${[...items].map(t => `<div draggable=true style="height:30px">${t}</div>`).join('')}</div>`);

test('drag start marks every zone valid or invalid for the dragged element', () => {
    const root = fixture(`
        <div u2-dropzone id=own><div draggable=true>a</div></div>
        <div u2-dropzone=".task" id=tasks></div>
        <div u2-dropzone="*" id=any></div>`).parentNode;
    const d = dragging(root.querySelector('[draggable]'));
    truthy(root.querySelector('#own').matches('.\\:drop-valid'), 'own children may come back');
    truthy(root.querySelector('#tasks').matches('.\\:drop-invalid'), 'not a .task');
    truthy(root.querySelector('#any').matches('.\\:drop-valid'), '* takes everything');
    d.end();
    truthy(!root.querySelector('.\\:drop-valid, .\\:drop-invalid'), 'cleaned up after the drag');
});

test('dragover allows a drop only where the element may go', () => {
    const root = fixture(`<div u2-dropzone><div draggable=true>a</div></div><div u2-dropzone=".task"></div>`).parentNode;
    const [own, other] = root.children;
    const d = dragging(own.firstElementChild);
    truthy(d.over(own).defaultPrevented, 'own zone: allowed');
    truthy(!d.over(other).defaultPrevented, 'other zone: not allowed');
    d.end(false);
});

test('a drop moves the element to the position under the pointer and reports it', async () => {
    const zone = list();
    const [a, b, c] = zone.children;
    const events = [];
    zone.addEventListener('u2-dropzone-drop', e => events.push(Object.keys(e.detail)[0]));
    const d = dragging(a);
    d.over(zone, c, 'after');
    d.drop(zone, c, 'after');
    await until(() => texts(zone) === 'bca', `moved to the end (is ${texts(zone)})`);
    d.end();
    equal(events.sort(), ['add', 'remove'], 'removed from and added to the zone');
});

test('a drop into the upper half of an element goes before it', async () => {
    const zone = list();
    const [a, b, c] = zone.children;
    const d = dragging(c);
    d.over(zone, b, 'before');
    d.drop(zone, b, 'before');
    await until(() => texts(zone) === 'acb', `before b (is ${texts(zone)})`);
    d.end();
});

test('from one zone to another', async () => {
    const root = fixture(`<div u2-dropzone="*" id=from><div draggable=true class=task>a</div></div><div u2-dropzone=".task" id=to><div style="height:30px">x</div></div>`).parentNode;
    const [from, to] = root.children;
    const removed = [], added = [];
    from.addEventListener('u2-dropzone-drop', e => e.detail.remove && removed.push(e.detail.remove));
    to.addEventListener('u2-dropzone-drop', e => e.detail.add && added.push(e.detail.add));
    const item = from.firstElementChild;
    const d = dragging(item);
    d.over(to, to.firstElementChild, 'after');
    d.drop(to, to.firstElementChild, 'after');
    await until(() => to.lastElementChild === item, 'moved over');
    d.end();
    equal(removed, [item]);
    equal(added, [item]);
});

test('an invalid drop changes nothing', async () => {
    const root = fixture(`<div u2-dropzone><div draggable=true>a</div></div><div u2-dropzone=".task"></div>`).parentNode;
    const [own, other] = root.children;
    const item = own.firstElementChild;
    const d = dragging(item);
    d.over(other);
    d.drop(other);
    await new Promise(r => setTimeout(r, 50));
    equal(item.parentNode, own);
    d.end(false);
});

test('--u2-dropzone-strategy: move places the element while dragging, cancel puts it back', async () => {
    const zone = list(' style="--u2-dropzone-strategy:move"');
    const [a, b, c] = zone.children;
    const d = dragging(a);
    d.over(zone, c, 'after');
    await until(() => texts(zone) === 'bca', 'moved during the drag');
    d.end(false); // escape
    await until(() => texts(zone) === 'abc', 'back where it was');
});

test('--u2-dropzone-strategy: ghost shows a copy where it would land, the drop puts the element there', async () => {
    const zone = list(' style="--u2-dropzone-strategy:ghost"');
    const [a, b, c] = zone.children;
    const d = dragging(a);
    const ghost = await until(() => zone.querySelector('.drag-clone'), 'a ghost copy');
    d.over(zone, c, 'after');
    await until(() => zone.lastElementChild === ghost, 'the ghost moves along');
    d.drop(zone, c, 'after');
    await until(() => texts(zone) === 'bca' && !zone.querySelector('.drag-clone'), `dropped, ghost gone (is ${texts(zone)})`);
    d.end();
});

test('--u2-dropzone-strategy: ghost, cancelled: only the copy goes', async () => {
    const zone = list(' style="--u2-dropzone-strategy:ghost"');
    const d = dragging(zone.children[0]);
    await until(() => zone.querySelector('.drag-clone'));
    d.over(zone, zone.children[3], 'after');
    d.end(false);
    await until(() => !zone.querySelector('.drag-clone'));
    equal(texts(zone), 'abc');
});

test('the drop indicator is shown while dragging over and hidden after', async () => {
    const zone = list();
    const d = dragging(zone.children[0]);
    d.over(zone, zone.children[2], 'after');
    const indicator = await until(() => document.getElementById('drop-indicator'), 'indicator created');
    truthy(indicator.matches(':popover-open'), 'shown');
    d.drop(zone, zone.children[2], 'after');
    d.end();
    await until(() => !indicator.matches(':popover-open'), 'hidden');
});

test('a dropzone selector may not break the page', () => {
    const zone = fixture('<div u2-dropzone="::invalid((("><div draggable=true>a</div></div>');
    const errors = watchConsole('error');
    dragging(zone.firstElementChild).end(false);
    truthy(errors.length, 'reported');
});
