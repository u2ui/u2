import { test, truthy, equal, fixture, until, key, tick, watchConsole, user } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import U2Tree from '../tree.js';
customElements.define('u2-tree', U2Tree);

const markup = `<u2-tree>Root
    <u2-tree>A<u2-tree>A1</u2-tree><u2-tree>A2</u2-tree></u2-tree>
    <u2-tree>B</u2-tree>
    <u2-tree>Carrot</u2-tree>
</u2-tree>`;
const label = item => [...item.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
const focused = tree => { let el = document.activeElement; return el?.localName === 'u2-tree' ? label(el) : null; };
const press = (tree, k) => key(document.activeElement, k);
const nodes = tree => Object.fromEntries([tree, ...tree.querySelectorAll('u2-tree')].map(n => [label(n), n]));

test('roles and levels: a tree of treeitems', () => {
    const tree = fixture(markup);
    const n = nodes(tree);
    equal(tree.role, 'tree');
    equal([n.A.role, n.A1.role], ['treeitem', 'treeitem']);
    equal([tree.ariaLevel, n.A.ariaLevel, n.A1.ariaLevel], ['1', '2', '3']);
});

const forest = `<u2-tree aria-label="Files">
    <!-- whitespace and comments do not label the root -->
    <u2-tree aria-expanded=true>A<u2-tree>A1</u2-tree></u2-tree>
    <u2-tree>B</u2-tree>
</u2-tree>`;

test('unlabelled root: upgrade existing markup and add a text label', async () => {
    const tree = fixture(forest.replaceAll('u2-tree', 'u2-test-tree'));
    customElements.define('u2-test-tree', class extends U2Tree {});
    const [first, last] = tree.items();
    equal([first.row.tabIndex, last.row.tabIndex], [0, -1]);
    equal(first.ariaLevel, '1');
    tree.prepend('Files');
    await tick();
    equal([tree.row.tabIndex, first.row.tabIndex], [0, -1]);
    equal(first.ariaLevel, '2');
});

test('unlabelled root: visible top-level items start at level one', () => {
    const tree = fixture(forest), {A, A1, B} = nodes(tree);
    equal([tree.role, tree.ariaLevel, tree.ariaExpanded], ['tree', null, null]);
    equal([A.ariaLevel, A1.ariaLevel, B.ariaLevel], ['1', '2', '1']);
    equal([tree, A, A1, B].map(n => n.row.tabIndex), [-1, 0, -1, -1]);
    equal(tree.row.offsetHeight, 0);
    tree.toggleExpand(false);
    truthy(A.row.offsetHeight && B.row.offsetHeight);
    const indent = n => n.shadowRoot.querySelector('.arrow').getBoundingClientRect().left;
    equal(indent(A), indent(B));
    truthy(indent(A1) > indent(A));
    accessible(tree);
});

test('unlabelled root: arrows, Home and typeahead skip the container', () => {
    const tree = fixture(forest), {A, B} = nodes(tree);
    tree.setFocus();
    equal(focused(tree), 'A');
    press(tree, 'ArrowUp');
    equal(focused(tree), 'A');
    press(tree, 'ArrowDown');
    equal(focused(tree), 'A1');
    B.setFocus();
    press(tree, 'ArrowLeft');
    equal(focused(tree), 'B');
    press(tree, 'a');
    equal(focused(tree), 'A');
    B.setFocus();
    press(tree, 'Home');
    equal(focused(tree), 'A');
});

test('unlabelled root: adding and removing an icon updates nested levels and the tab stop', async () => {
    const tree = fixture(forest), {A, A1} = nodes(tree);
    tree.insertAdjacentHTML('afterbegin', '<span slot=icon>📁</span>');
    await tick();
    truthy(tree.row.offsetHeight);
    equal([A.ariaLevel, A1.ariaLevel], ['2', '3']);
    equal([tree.row.tabIndex, A.row.tabIndex], [0, -1]);
    tree.firstElementChild.remove();
    await tick();
    equal([tree.row.offsetHeight, A.ariaLevel, A1.ariaLevel], [0, '1', '2']);
    equal([tree.row.tabIndex, A.row.tabIndex], [-1, 0]);
});

test('unlabelled root: empty, lazy, then empty again', async () => {
    const tree = fixture('<u2-tree></u2-tree>');
    tree.insertAdjacentHTML('beforeend', '<u2-tree aria-expanded=false>Lazy</u2-tree>');
    await tick();
    const lazy = tree.firstElementChild;
    equal(lazy.row.tabIndex, 0);
    tree.addEventListener('u2-tree-expand', e => e.load(item => item.insertAdjacentHTML('beforeend', '<u2-tree>File</u2-tree>')));
    lazy.click();
    await tick();
    equal(lazy.firstElementChild.ariaLevel, '2');
    lazy.remove();
    await tick();
    equal(tree.row.tabIndex, -1);
    truthy(!tree.activeElement);
    tree.insertAdjacentHTML('beforeend', '<u2-tree>New</u2-tree>');
    await tick();
    equal(tree.firstElementChild.row.tabIndex, 0);
});

test('styling ::part(row) padding does not flatten level indentation', () => {
    const style = document.createElement('style');
    style.textContent = 'u2-tree::part(row) { padding: 4px 8px; }';
    document.head.append(style);
    try {
        const tree = fixture(markup);
        const n = nodes(tree);
        tree.click();
        n.A.click();
        const arrowX = el => el.shadowRoot.querySelector('.arrow').getBoundingClientRect().left;
        truthy(arrowX(n.A) > arrowX(n.Root), 'level 2 stays indented past level 1');
        truthy(arrowX(n.A1) > arrowX(n.A), 'level 3 stays indented past level 2');
    } finally {
        style.remove();
    }
});

test('items with children are expandable and start collapsed, leaves are not', () => {
    const n = nodes(fixture(markup));
    equal(n.A.ariaExpanded, 'false');
    equal(n.B.ariaExpanded, null);
    equal(n.A.items().length, 2);
});

test('a click toggles and selects', () => {
    const tree = fixture(markup);
    const n = nodes(tree);
    let selected = 0;
    tree.addEventListener('u2-tree-select', () => selected++);
    n.A.click();
    equal(n.A.ariaExpanded, 'true');
    equal(n.A.ariaSelected, 'true');
    n.B.click();
    equal([n.A.ariaSelected, n.B.ariaSelected], ['false', 'true'], 'one selection');
    equal(selected, 2);
});

test('keyboard: up/down through the visible items, right/left expand, collapse and go to the parent', () => {
    const tree = fixture(markup);
    const n = nodes(tree);
    tree.click(); // root expanded and focused
    equal(focused(tree), 'Root');
    press(tree, 'ArrowDown'); equal(focused(tree), 'A');
    press(tree, 'ArrowDown'); equal(focused(tree), 'B', 'A is collapsed: its children are skipped');
    press(tree, 'ArrowUp'); equal(focused(tree), 'A');
    press(tree, 'ArrowRight'); equal(n.A.ariaExpanded, 'true', 'right expands');
    press(tree, 'ArrowRight'); equal(focused(tree), 'A1', 'right again goes into it');
    press(tree, 'ArrowDown'); press(tree, 'ArrowDown'); equal(focused(tree), 'B', 'past the last child to the next item');
    press(tree, 'ArrowUp'); equal(focused(tree), 'A2', 'up into an expanded item: its last child');
    press(tree, 'ArrowLeft'); equal(focused(tree), 'A', 'left on a leaf: the parent');
    press(tree, 'ArrowLeft'); equal(n.A.ariaExpanded, 'false', 'left collapses');
    press(tree, 'Home'); equal(focused(tree), 'Root');
});

test('keyboard: up from below a nested expanded branch goes to its deepest visible item', () => {
    const tree = fixture(`<u2-tree>Root
        <u2-tree aria-expanded=true>A<u2-tree aria-expanded=true>A1<u2-tree>A1a</u2-tree></u2-tree></u2-tree>
        <u2-tree>B</u2-tree>
    </u2-tree>`);
    tree.click();
    nodes(tree).B.focus();
    press(tree, 'ArrowUp'); equal(focused(tree), 'A1a');
});

test('keyboard: Enter and Space select, typing a letter jumps', () => {
    const tree = fixture(markup);
    const n = nodes(tree);
    tree.click();
    press(tree, 'c');
    equal(focused(tree), 'Carrot');
    press(tree, 'Enter');
    equal(n.Carrot.ariaSelected, 'true');
});

test('keyboard: navigation stays inside the tree', () => {
    const tree = fixture(markup + '<u2-tree>Other</u2-tree>');
    tree.click();
    const last = nodes(tree).Carrot;
    equal(last.nextFocusable(), null);
    equal(tree.nextElementSibling.prevFocusable(), null);
    last.setFocus();
    press(tree, 'o');
    equal(focused(tree), 'Carrot');
    press(tree, 'a');
    equal(focused(tree), 'A');
});

test('typeahead wraps only once when the starting item is hidden', () => {
    const tree = fixture(markup), {A1} = nodes(tree);
    let visits = 0;
    // Stop a second pass so a regression cannot hang the browser.
    tree.nextFocusable = () => ++visits > 1 ? A1 : null;
    key(A1, 'z');
    equal(visits, 1);
});

test('one tab stop: the item focused last', () => {
    const tree = fixture(markup);
    const n = nodes(tree);
    tree.click();
    press(tree, 'ArrowDown');
    const rows = [tree, n.A, n.B].map(i => i.row.tabIndex);
    equal(rows, [-1, 0, -1]);
});

test('removal: next, previous, then parent, without changing selection to another item', async () => {
    const tree = fixture(markup), n = nodes(tree);
    tree.click();
    n.B.click();
    n.B.remove();
    await tick();
    equal(focused(tree), 'Carrot');
    equal(tree._selected, null);
    equal(n.B.ariaSelected, 'false');
    n.Carrot.remove();
    await tick();
    equal(focused(tree), 'A');
    n.A.remove();
    await tick();
    equal(focused(tree), 'Root');
});

test('removal: preserve moves and leave external focus alone', async () => {
    const tree = fixture(markup), n = nodes(tree);
    tree.click();
    n.A.click();
    n.B.click();
    n.A.append(n.B);
    await tick();
    equal(focused(tree), 'B');
    truthy(tree._selected === n.B);
    const input = fixture('<input>');
    input.focus();
    n.A.remove();
    await tick();
    truthy(document.activeElement === input);
    truthy(tree.activeElement === n.Carrot);
    equal(n.Carrot.row.tabIndex, 0);
    equal(tree._selected, null);
});

test('removal: a blurred tree stays unfocused', async () => {
    const tree = fixture(markup), n = nodes(tree);
    tree.click();
    n.B.click();
    n.B.row.blur();
    await tick(20);
    n.B.remove();
    await tick();
    equal(focused(tree), null);
    equal(n.Carrot.row.tabIndex, 0);
});

test('lazy: aria-live items load their children on expand', async () => {
    const warnings = watchConsole('warn');
    const tree = fixture('<u2-tree>Root<u2-tree aria-expanded=false aria-live=off>Lazy</u2-tree></u2-tree>');
    const lazy = tree.querySelector('u2-tree');
    equal(lazy.ariaExpanded, 'false', 'no children yet, still expandable');
    tree.addEventListener('u2-tree-expand', e => e.load?.(async item => {
        await tick(20);
        item.insertAdjacentHTML('beforeend', '<u2-tree>loaded</u2-tree>');
    }));
    lazy.toggleExpand(true);
    equal(lazy.ariaBusy, 'true', 'busy while loading');
    await until(() => lazy.items().length === 1 && lazy.ariaBusy === null, 'loaded');
    equal(lazy.ariaLive, null, 'loaded once');
    truthy(warnings.some(w => w.text.includes('deprecated')));
});

test('lazy: load once, an empty result becomes a leaf', async () => {
    const tree = fixture('<u2-tree aria-expanded=false>Lazy</u2-tree>');
    let calls = 0;
    tree.addEventListener('u2-tree-expand', e => e.load?.(item => {
        calls++;
        item.insertAdjacentHTML('beforeend', '<u2-tree aria-expanded=false>Empty</u2-tree>');
    }));
    tree.click();
    await tick();
    tree.click();
    tree.click();
    equal(calls, 1);
    const child = tree.items()[0];
    child.addEventListener('u2-tree-expand', e => {
        e.stopPropagation();
        e.load(() => {});
    });
    child.click();
    await tick();
    equal(child.ariaExpanded, null);
    child.remove();
    await tick();
    equal(tree.ariaExpanded, null);
});

test('reload: refresh on each expand, even after an empty result', async () => {
    const tree = fixture(markup);
    let calls = 0;
    tree.addEventListener('u2-tree-expand', e => e.reload(async item => {
        calls++;
        await tick();
        for (const child of item.items()) child.remove();
    }));
    tree.click();
    tree.click();
    tree.click();
    await until(() => !tree.ariaBusy);
    equal(calls, 1);
    equal(tree.ariaExpanded, 'true');
    tree.click();
    tree.click();
    await until(() => !tree.ariaBusy);
    equal(calls, 2);
});

test('lazy: a failed load can be retried', async () => {
    const tree = fixture('<u2-tree>Root<u2-tree aria-expanded=false>Lazy</u2-tree></u2-tree>');
    const lazy = tree.querySelector('u2-tree');
    let tries = 0;
    tree.addEventListener('u2-tree-expand', e => e.load?.(() => ++tries === 1 ? Promise.reject('offline') : Promise.resolve()));
    watchConsole('warn');
    lazy.toggleExpand(true);
    await until(() => lazy.ariaBusy === null);
    lazy.toggleExpand(false);
    lazy.toggleExpand(true);
    await until(() => tries === 2, 'tried again');
});

test('children added later', async () => {
    const tree = fixture(markup);
    const b = nodes(tree).B;
    b.insertAdjacentHTML('beforeend', '<u2-tree>B1</u2-tree>');
    await until(() => b.ariaExpanded === 'false', 'B became expandable');
    equal(b.querySelector('u2-tree').ariaLevel, '3');
});

test('path() and root()', () => {
    const n = nodes(fixture(markup));
    equal(n.A1.path().map(label), ['Root', 'A', 'A1']);
    equal(n.A1.root(), n.Root);
});

test('draggable: moving an item into another one', async () => {
    const tree = fixture(markup.replace('<u2-tree>Root', '<u2-tree draggable=true>Root'));
    await U2TreeDnd(tree);
    const n = nodes(tree);
    n.Root.click();
    const dt = new DataTransfer();
    const fire = (el, type, y) => el.dispatchEvent(new DragEvent(type, { bubbles: true, composed: true, cancelable: true, dataTransfer: dt, clientY: y }));
    n.B.setAttribute('draggable', 'true');
    fire(n.B, 'dragstart');
    const row = n.Carrot.shadowRoot.querySelector('[part=row]').getBoundingClientRect();
    let asked = null;
    tree.addEventListener('u2-tree-dragover', e => asked = e.detail.region);
    fire(n.Carrot, 'dragover', row.top + row.height / 2);
    equal(asked, 'into', 'the middle of a row: into it');
    fire(n.Carrot, 'drop', row.top + row.height / 2);
    fire(n.B, 'dragend');
    equal(n.B.parentNode, n.Carrot);
    equal(n.Carrot.ariaExpanded, 'true', 'opened to show it');
});

async function U2TreeDnd(tree) { await customElements.get('u2-tree').dnd; }


/* tristate (ext/tristate.js): an item's checkbox stands for everything below it */

const TRISTATE = `<u2-tree tristate aria-expanded=true><label><input type=checkbox> a</label>
    <u2-tree aria-expanded=true><label><input type=checkbox> a1</label>
        <u2-tree><label><input type=checkbox> a1x</label></u2-tree>
        <u2-tree><label><input type=checkbox> a1y</label></u2-tree>
    </u2-tree>
    <u2-tree><label><input type=checkbox> a2</label></u2-tree>
    <u2-tree>no checkbox</u2-tree>
</u2-tree>`;
/** A tristate tree; its boxes by their label and their state as on / off / mixed. */
async function tristate(attr = true) {
    const tree = fixture(attr ? TRISTATE : TRISTATE.replace(' tristate', ''));
    await tree._tristate;
    const boxes = Object.fromEntries([...tree.querySelectorAll('label')].map(l => [l.textContent.trim(), l.firstElementChild]));
    const state = (...names) => names.map(n => boxes[n].indeterminate ? 'mixed' : boxes[n].checked ? 'on' : 'off');
    return { tree, boxes, state };
}
const addItem = async (parent, label, checked = false) => {
    parent.insertAdjacentHTML('beforeend', `<u2-tree><label><input type=checkbox ${checked ? 'checked' : ''}> ${label}</label></u2-tree>`);
    await tick();
};

test('tristate: checking an item checks everything below it', async () => {
    const t = await tristate();
    t.boxes.a.click();
    equal(t.state('a', 'a1', 'a1x', 'a1y', 'a2'), ['on', 'on', 'on', 'on', 'on'], 'checked');
    t.boxes.a.click();
    equal(t.state('a', 'a1', 'a1x', 'a1y', 'a2'), ['off', 'off', 'off', 'off', 'off'], 'unchecked');
});

test('tristate: some children checked, the ancestors are indeterminate up to the root', async () => {
    const t = await tristate();
    t.boxes.a1x.click();
    equal(t.state('a1x', 'a1', 'a'), ['on', 'mixed', 'mixed']);
});

test('tristate: all children checked, the item is checked', async () => {
    const t = await tristate();
    t.boxes.a1x.click();
    t.boxes.a1y.click();
    equal(t.state('a1', 'a'), ['on', 'mixed'], 'a1 complete');
    t.boxes.a2.click();
    equal(t.state('a'), ['on'], 'a complete');
    t.boxes.a1y.click();
    equal(t.state('a1', 'a'), ['mixed', 'mixed'], 'one off again');
});

test('tristate: a checked indeterminate item checks all below it', async () => {
    const t = await tristate();
    t.boxes.a1x.click();
    t.boxes.a.click();
    equal(t.state('a', 'a1', 'a1x', 'a1y', 'a2'), ['on', 'on', 'on', 'on', 'on']);
});

test('tristate: initial state, a checked item checks all below, partial ones are indeterminate', async () => {
    const tree = fixture(`<u2-tree tristate><label><input type=checkbox value=root> root</label>
        <u2-tree><label><input type=checkbox value=cms checked> cms</label><u2-tree><label><input type=checkbox value=cms/node> n</label></u2-tree></u2-tree>
        <u2-tree><label><input type=checkbox value=auth> auth</label>
            <u2-tree><label><input type=checkbox value=auth/otp checked> otp</label></u2-tree>
            <u2-tree><label><input type=checkbox value=auth/web> web</label></u2-tree></u2-tree></u2-tree>`);
    await tree._tristate;
    const s = v => { const b = tree.querySelector(`[value="${v}"]`); return b.indeterminate ? 'mixed' : b.checked ? 'on' : 'off'; };
    equal(['cms', 'cms/node'].map(s), ['on', 'on'], 'cms');
    equal(['auth', 'auth/otp', 'auth/web', 'root'].map(s), ['mixed', 'on', 'off', 'mixed'], 'auth');
});

test('tristate: items added later are checked under a checked item, else the items above follow', async () => {
    const t = await tristate();
    t.boxes.a.click();
    await addItem(t.boxes.a1.closest('u2-tree'), 'a1z');
    equal(t.state('a', 'a1'), ['on', 'on'], 'under a checked item');
    equal(t.boxes.a1.closest('u2-tree').lastElementChild.querySelector('input').checked, true, 'the new one');
    t.boxes.a.click();
    await addItem(t.boxes.a2.closest('u2-tree'), 'a2x', true);
    equal(t.state('a2', 'a'), ['on', 'mixed'], 'a checked one under an unchecked item');
});

test('tristate: items removed, the items above follow', async () => {
    const t = await tristate();
    t.boxes.a1x.click();
    equal(t.state('a1'), ['mixed']);
    t.boxes.a1y.closest('u2-tree').remove();
    await tick();
    equal(t.state('a1'), ['on'], 'the unchecked one gone');
});

test('tristate: a large tree stays fast (the work grows with the items, not faster)', async () => {
    const leaf = i => `<u2-tree><label><input type=checkbox> ${i}</label></u2-tree>`;
    const level = (n, inner) => Array.from({ length: n }, (_, i) => `<u2-tree><label><input type=checkbox ${i % 3 ? '' : 'checked'}> ${i}</label>${inner}</u2-tree>`).join('');
    // the growth, not the milliseconds (a busy machine slows both): 4 × the items should take about 4 × the time, not 16 ×
    const run = async n => {
        let at = performance.now();
        const tree = fixture(`<u2-tree tristate><label><input type=checkbox> root</label>${level(n, level(n, Array.from({ length: 5 }, (_, i) => leaf(i)).join('')))}</u2-tree>`);
        await tree._tristate;
        const load = performance.now() - at;
        const root = tree.querySelector('input');
        const deep = tree.querySelector(':scope > u2-tree > u2-tree > u2-tree input');
        let clicks = Infinity; // the best round: a single one may hit a garbage collection
        for (let i = 0; i < 5; i++) {
            at = performance.now();
            root.click();
            root.click();
            deep.click(); // up to the root
            clicks = Math.min(clicks, performance.now() - at);
        }
        tree.remove();
        return { load, clicks };
    };
    await run(10); // warm up
    const small = await run(20), large = await run(40); // 2400 and 9600 items: enough to measure
    truthy(large.load / small.load < 8, `load: ${small.load.toFixed(0)} ms for 2400 items, ${large.load.toFixed(0)} ms for 9600`);
    truthy(large.clicks / Math.max(small.clicks, 1) < 8, `3 clicks: ${small.clicks.toFixed(1)} ms, ${large.clicks.toFixed(1)} ms`);
});

test('tristate: without the attribute nothing cascades', async () => {
    const t = await tristate(false);
    t.boxes.a.click();
    equal(t.state('a', 'a1', 'a2'), ['on', 'off', 'off']);
});

test('accessible, expanded, with selection', () => {
    const tree = fixture(markup.replace('<u2-tree>Root', '<u2-tree aria-label=Files>Root'));
    tree.click();
    nodes(tree).A.click();
    accessible(tree);
});

/* real input (trusted events, by the runner) */
test.skip(!user.drops, 'a real drag of an item into another', async () => {
    const tree = fixture(markup.replace('<u2-tree>Root', '<u2-tree draggable=true>Root').replace('<u2-tree>B</u2-tree>', '<u2-tree draggable=true>B</u2-tree>'));
    await customElements.get('u2-tree').dnd;
    const n = nodes(tree);
    tree.click();
    await user.drag(n.B.row, n.Carrot.row);
    await until(() => n.B.parentNode === n.Carrot, 'B is in Carrot now');
});

test.skip(!user.available, 'real keys: arrows walk the tree, Enter selects', async () => {
    const tree = fixture(markup);
    const n = nodes(tree);
    await user.click(tree.row);
    await user.press('ArrowDown');
    await user.press('ArrowRight');
    await user.press('ArrowRight');
    equal(focused(tree), 'A1');
    await user.press('Enter');
    equal(n.A1.ariaSelected, 'true');
});

/* bindItem(): the tree follows an item.js item (item.js from a sibling checkout, only where it is served) */
const itemJs = new URL('../../../../nuxodin/item.js/item.js', import.meta.url);
const hasItemJs = await fetch(itemJs, { method: 'HEAD' }).then(r => r.ok, () => false);

test.skip(!hasItemJs, 'bindItem(): a node per item, added and removed with the items, render() per node', async () => {
    const { item } = await import(itemJs.href);
    const data = item({ fruits: { apple: 1, pear: 2 }, veg: { leek: 3 } });
    const tree = fixture('<u2-tree></u2-tree>');
    tree.bindItem(data, { render: (node, it) => node.title = it.path.join('.') });
    const keys = () => [...tree.querySelectorAll('u2-tree')].map(n => n.dataset.key);
    await until(() => keys().length === 5, () => `built (${keys()})`);
    equal(keys(), ['fruits', 'apple', 'pear', 'veg', 'leek']);
    equal(tree.querySelector('[data-key=pear]').title, 'fruits.pear');
    data.item('fruits').item('plum').value = 4;
    await until(() => keys().includes('plum'), 'added');
    data.item('veg').remove();
    await until(() => !keys().includes('veg') && !keys().includes('leek'), 'removed with its children');
});

test('draggable: before and after by the edge of the row, refused by the listener, onto itself nothing', async () => {
    const tree = fixture(markup.replace('<u2-tree>Root', '<u2-tree draggable=true>Root'));
    await U2TreeDnd(tree);
    const n = nodes(tree);
    n.Root.click();
    const dt = new DataTransfer();
    const fire = (el, type, y) => { const e = new DragEvent(type, { bubbles: true, composed: true, cancelable: true, dataTransfer: dt, clientY: y }); el.dispatchEvent(e); return e; };
    const row = el => el.shadowRoot.querySelector('[part=row]').getBoundingClientRect();
    truthy(!fire(n.Carrot, 'dragover', row(n.Carrot).top + 1).defaultPrevented, 'nothing dragged: not a drop target');
    n.B.setAttribute('draggable', 'true');
    fire(n.B, 'dragstart');
    let refuse = false;
    const asked = [];
    tree.addEventListener('u2-tree-dragover', e => { asked.push([e.detail.region, e.detail.next === e.target]); if (refuse) e.preventDefault(); });
    truthy(fire(n.Carrot, 'dragover', row(n.Carrot).top + 1).defaultPrevented, 'the top quarter: allowed');
    equal(asked.at(-1), ['before', true], 'before it');
    fire(n.Carrot, 'dragover', row(n.Carrot).bottom - 1);
    equal(asked.at(-1)[0], 'after');
    fire(n.Carrot, 'drop', row(n.Carrot).bottom - 1);
    equal(n.B.previousElementSibling, n.Carrot, 'moved after it');
    fire(n.B, 'dragstart');
    refuse = true;
    truthy(!fire(n.A, 'dragover', row(n.A).top + 1).defaultPrevented, 'refused: no drop');
    fire(n.A, 'drop', row(n.A).top + 1);
    equal(n.B.previousElementSibling, n.Carrot, 'not moved');
    truthy(!fire(n.B, 'dragover', row(n.B).top + 1).defaultPrevented, 'onto itself: nothing');
    fire(n.B, 'dragend');
});

test('draggable: hovering the middle of a collapsed item opens it after a while', async () => {
    const tree = fixture(markup.replace('<u2-tree>Root', '<u2-tree draggable=true>Root'));
    await U2TreeDnd(tree);
    const n = nodes(tree);
    n.Root.click();
    const dt = new DataTransfer();
    n.B.setAttribute('draggable', 'true');
    n.B.dispatchEvent(new DragEvent('dragstart', { bubbles: true, composed: true, dataTransfer: dt }));
    const r = n.A.shadowRoot.querySelector('[part=row]').getBoundingClientRect();
    equal(n.A.ariaExpanded, 'false');
    n.A.dispatchEvent(new DragEvent('dragover', { bubbles: true, composed: true, cancelable: true, dataTransfer: dt, clientY: r.top + r.height / 2 }));
    await until(() => n.A.ariaExpanded === 'true', 'opened', 1500);
    n.B.dispatchEvent(new DragEvent('dragend', { bubbles: true, composed: true }));
});
