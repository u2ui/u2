import { test, truthy, equal, near, fixture, until, watchConsole, user } from '../../../u2/tests/harness.js';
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

/* real input (trusted events, by the runner) */
test.skip(!user.drops, 'a real drag and drop reorders', async () => {
    const zone = list();
    const [a, b, c] = zone.children;
    await user.drag(a, c, { steps: 15 });
    await until(() => texts(zone) !== 'abc', () => `moved (${texts(zone)})`);
    truthy(['bac', 'bca'].includes(texts(zone)), texts(zone));
});

test.skip(!user.drops, 'a real drag into another zone, and one that is not allowed', async () => {
    const root = fixture(`<div u2-dropzone="*" style="min-height:60px"><div draggable=true class=task style="height:30px">a</div></div>
        <div u2-dropzone=".task" style="min-height:60px;margin-top:20px"><div style="height:30px">x</div></div>
        <div u2-dropzone=".other" style="min-height:60px;margin-top:20px"></div>`).parentNode;
    const [from, to, closed] = root.children;
    const item = from.firstElementChild;
    await user.drag(item, to);
    await until(() => item.parentNode === to, 'moved over');
    await document.activeViewTransition?.finished;
    await user.drag(item, closed);
    await new Promise(r => setTimeout(r, 100));
    equal(item.parentNode, to, 'not into a zone that does not take it');
});

test.skip(!user.drops, 'the move strategy with a real drag: the element moves along and is dropped there', async () => {
    const zone = list(' style="--u2-dropzone-strategy:move"');
    const [a, , c] = zone.children;
    const r0 = a.getBoundingClientRect(), r1 = c.getBoundingClientRect();
    const steps = [{ move: [r0.left + 20, r0.top + 10] }, { down: 0 }, { pause: 50 }];
    for (let i = 1; i <= 6; i++) steps.push({ move: [r0.left + 20, r0.top + 10 + (r1.bottom - 15 - r0.top) * i / 6] }, { pause: 300 }); // each move: a view transition
    await user.perform([...steps, { up: 0 }]);
    await until(() => texts(zone) !== 'abc' && texts(zone)[0] !== 'a', () => `moved down (${texts(zone)})`); // where exactly depends on the transitions under way
});

(user.drops ? test.todo : (n, r) => test.skip(true, n, r))('the move strategy: a drop right after the last move is not lost to its view transition', async () => {
    const zone = list(' style="--u2-dropzone-strategy:move"');
    const [a, , c] = zone.children;
    await user.drag(a, c, { steps: 20, at: [.5, .2] }); // released within the transition of the last move: its overlay takes the drop
    await until(() => texts(zone) !== 'abc', () => `moved (${texts(zone)})`);
});

/* layouts: where it goes, and where the indicator shows */
const row = (style, n = 3) => fixture(`<div u2-dropzone style="${style}">${[...'abcdef'.slice(0, n)].map(t => `<div draggable=true style="width:60px;height:30px">${t}</div>`).join('')}</div>`);
function dragAt(zone, item, x, y) {
    const dataTransfer = new DataTransfer(), fire = (t, type, init = {}) => t.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer, ...init }));
    fire(item, 'dragstart');
    fire(zone, 'dragover', { clientX: x, clientY: y });
    return { drop: () => { fire(zone, 'drop', { clientX: x, clientY: y }); fire(item, 'dragend'); }, end: () => fire(item, 'dragend') };
}

test('a flex row: the position counts by x, the indicator stands upright between', async () => {
    const zone = row('display:flex; gap:10px');
    const [a, b, c] = zone.children, r = b.getBoundingClientRect();
    const d = dragAt(zone, a, r.right - 5, r.top + 10); // right half of b: after b
    const indicator = document.getElementById('drop-indicator');
    equal(indicator.className, 'horizontal', 'an upright line');
    near(parseFloat(indicator.style.left) + 1, (r.right + c.getBoundingClientRect().left) / 2, 'in the gap between b and c', 2);
    d.drop();
    await until(() => texts(zone) === 'bac', () => texts(zone));
});

test('a wrapping grid: by row first, then by x', async () => {
    const zone = row('display:grid; grid-template-columns:repeat(3, 60px); gap:0', 6);
    const [a, , , , e] = zone.children, r = e.getBoundingClientRect(); // e is in the second row
    const d = dragAt(zone, a, r.left + 5, r.top + 15); // left half of e
    d.drop();
    await until(() => texts(zone) === 'bcdaef', () => texts(zone));
});

test('a vertical list: the indicator lies between the items', async () => {
    const zone = list();
    const [a, b] = zone.children;
    dragAt(zone, a, b.getBoundingClientRect().left + 5, b.getBoundingClientRect().bottom - 3).end();
    const d = dragAt(zone, a, b.getBoundingClientRect().left + 5, b.getBoundingClientRect().bottom - 3);
    equal(document.getElementById('drop-indicator').className, 'vertical');
    d.end();
});

test('an empty zone: the indicator spans its inside', async () => {
    const root = fixture('<div u2-dropzone="*"><div draggable=true>a</div></div><div u2-dropzone="*" id=empty style="min-height:50px; padding:5px"></div>').parentNode;
    const empty = root.querySelector('#empty'), r = empty.getBoundingClientRect();
    const d = dragAt(empty, root.querySelector('[draggable]'), r.left + 10, r.top + 10);
    const s = document.getElementById('drop-indicator').style;
    near(parseFloat(s.top), r.top + 5, 'at the top, inside the padding', 1);
    near(parseFloat(s.width), r.width - 10, 'as wide as the content box', 1);
    d.drop();
    await until(() => empty.children.length === 1);
});
