import { test, truthy, equal, fixture, until, key, tick, watchConsole } from '../../../u2/tests/harness.js';
import '../tree.js';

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

test('keyboard: Enter and Space select, typing a letter jumps', () => {
    const tree = fixture(markup);
    const n = nodes(tree);
    tree.click();
    press(tree, 'c');
    equal(focused(tree), 'Carrot');
    press(tree, 'Enter');
    equal(n.Carrot.ariaSelected, 'true');
});

test('one tab stop: the item focused last', () => {
    const tree = fixture(markup);
    const n = nodes(tree);
    tree.click();
    press(tree, 'ArrowDown');
    const rows = [tree, n.A, n.B].map(i => i.row.tabIndex);
    equal(rows, [-1, 0, -1]);
});

test('lazy: aria-live items load their children on expand', async () => {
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
});

test('lazy: a failed load can be retried', async () => {
    const tree = fixture('<u2-tree>Root<u2-tree aria-expanded=false aria-live=off>Lazy</u2-tree></u2-tree>');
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

test.todo('lazy as in the README: <u2-tree aria-live> alone is expandable', () => {
    const lazy = fixture('<u2-tree>Root<u2-tree aria-live>Lazy</u2-tree></u2-tree>').querySelector('u2-tree');
    lazy.toggleExpand(true);
    equal(lazy.ariaExpanded, 'true');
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
