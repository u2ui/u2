import { test, truthy, equal, near, fixture, until, key, user, after } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import { add, contextMenu } from '../contextmenu.js';

const menu = contextMenu.el;
const shown = () => menu.matches(':popover-open');
const labels = () => [...menu.querySelectorAll(':scope > li:not([hidden]) > button .-label')].map(l => l.textContent);
function rightClick(el, init = {}) {
    const r = el.getBoundingClientRect();
    const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 5, clientY: r.top + 5, ...init });
    el.dispatchEvent(e);
    return e;
}

const calls = [];
add([
    { label: 'Copy row', selector: '.cm-row', action: e => calls.push(['copy', e.target.id]) },
    { label: 'Delete row', selector: '.cm-row', icon: '🗑', action: e => calls.push(['delete', e.target.id]) },
    '-',
    { label: 'Export', selector: '.cm-row', children: [
        { label: 'as CSV', selector: '.cm-row', action: e => calls.push(['csv', e.target.id]) },
        { label: 'as JSON', selector: '.cm-row', action: () => calls.push(['json']) },
    ] },
    { label: 'Only on cells', selector: '.cm-cell', action: e => calls.push(['cell', e.target.id]) },
    { label: 'Scoped shortcut', selector: '.cm-row', shortcut: 'Control+Shift+K', action: e => calls.push(['shortcut', e.target.id]) },
]);

test('a right click on a matching element: the menu at the pointer, instead of the native one', () => {
    const row = fixture('<div class=cm-row id=r1>row</div>');
    const e = rightClick(row);
    truthy(e.defaultPrevented, 'native menu prevented');
    truthy(shown());
    equal(labels(), ['Copy row', 'Delete row', 'Export', 'Scoped shortcut'], 'only the items for this element');
    const r = row.getBoundingClientRect();
    near(parseFloat(menu.style.left), Math.round(r.left + 5) + 2, 'left of the pointer', 1);
    near(parseFloat(menu.style.top), Math.round(r.top + 5) + 2, 'below the pointer', 1);
});

test('an item runs its action with the matched element, then the menu closes', () => {
    const row = fixture('<div class=cm-row id=r2><span>inner</span></div>');
    calls.length = 0;
    rightClick(row.querySelector('span'));
    [...menu.querySelectorAll('.-item')].find(b => b.textContent.includes('Delete row')).click();
    equal(calls, [['delete', 'r2']], 'the element of the selector, not the clicked span');
    truthy(!shown());
});

test('no item for the element: the native menu', () => {
    const plain = fixture('<p>nothing here</p>');
    truthy(!rightClick(plain).defaultPrevented);
    truthy(!shown());
});

test('shift+right click: always the native menu', () => {
    const row = fixture('<div class=cm-row>row</div>');
    truthy(!rightClick(row, { shiftKey: true }).defaultPrevented);
});

test('submenus open on hover, run their action', () => {
    const row = fixture('<div class=cm-row id=r3>row</div>');
    calls.length = 0;
    rightClick(row);
    const exportItem = [...menu.children].find(li => li.textContent.includes('Export'));
    truthy(exportItem.querySelector('.-arrow svg'), 'an arrow for the submenu');
    exportItem.dispatchEvent(new MouseEvent('mouseenter'));
    equal(exportItem.getAttribute('aria-expanded'), 'true');
    exportItem.querySelector(':scope > menu .-item').click();
    equal(calls, [['csv', 'r3']]);
});

test('keyboard: the first item is focused, arrows move', () => {
    const row = fixture('<div class=cm-row>row</div>');
    rightClick(row);
    const root = menu.getRootNode();
    equal(root.activeElement.textContent.includes('Copy row'), true);
    key(root.activeElement, 'ArrowDown');
    truthy(root.activeElement.textContent.includes('Delete row'));
    menu.hidePopover();
});

test('labels and icons are shown as given', () => {
    const row = fixture('<div class=cm-row>row</div>');
    rightClick(row);
    const del = [...menu.querySelectorAll('.-item')].find(b => b.textContent.includes('Delete row'));
    equal(del.querySelector('.-icon').textContent, '🗑');
    menu.hidePopover();
});

test('a scoped shortcut runs for the focused element inside its selector, with that element', () => {
    const row = fixture('<div class=cm-row id=r4 tabindex=0><input></div>');
    calls.length = 0;
    const input = row.querySelector('input');
    const keydown = k => input.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    const press = keys => { keys.forEach(keydown); [...keys].reverse().forEach(k => input.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true }))); };
    return until(() => (press(['Control', 'Shift', 'K']), calls.length), 'shortcut module loaded and fired').then(() => {
        equal(calls[0], ['shortcut', 'r4']);
        const outside = fixture('<input>');
        calls.length = 0;
        ['Control', 'Shift', 'K'].forEach(k => outside.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })));
        equal(calls, [], 'not outside its selector');
    });
});

test('accessible, with a submenu open', () => {
    const row = fixture('<div class=cm-row>row</div>');
    rightClick(row);
    [...menu.children].find(li => li.textContent.includes('Export')).dispatchEvent(new MouseEvent('mouseenter'));
    accessible(menu);
    menu.hidePopover();
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'a real right click opens it, a click on an item runs it', async () => {
    const row = fixture('<div class=cm-row id=real style="padding:20px">row</div>');
    calls.length = 0;
    await user.click(row, { button: 2 });
    await until(() => shown(), 'opened by the contextmenu event');
    const del = [...menu.querySelectorAll('.-item')].find(b => b.textContent.includes('Delete row'));
    await user.click(del);
    equal(calls, [['delete', 'real']]);
    truthy(!shown(), 'closed after');
});

test.skip(!user.available, 'Escape closes it', async () => {
    const row = fixture('<div class=cm-row style="padding:20px">row</div>');
    await user.click(row, { button: 2 });
    await until(() => shown());
    await user.press('Escape');
    truthy(!shown());
});

/* the object form, onparse, keys into and out of submenus
   children of a group do not take its selector: they match everywhere, so these items are added per test and taken out again */
function objects() {
    const n = contextMenu.children.length;
    add({ 'Cm objects': {
        'Cm object item': () => calls.push(['object']),
        'Cm object group': { 'Cm nested one': () => calls.push(['nested']) },
    } });
    after(() => contextMenu.children.splice(n).forEach(item => item.el.remove()));
}

test('add() with an object: functions are items, objects are submenus', () => {
    objects();
    const el = fixture('<p class=cm-obj>x</p>');
    calls.length = 0;
    rightClick(el);
    const sub = [...menu.children].find(li => li.textContent.includes('Cm objects')).querySelector(':scope > menu');
    const labels = [...sub.children].map(li => li.querySelector(':scope > button .-label')?.textContent);
    equal(labels, ['Cm object item', 'Cm object group']);
    const group = sub.children[1];
    group.querySelector(':scope > button').click();
    equal(group.getAttribute('aria-expanded'), 'true', 'a click on a group opens it, the menu stays');
    truthy(shown());
    group.querySelector(':scope > menu .-item').click();
    equal(calls, [['nested']]);
});

test('onparse: an item adapts to the element it is opened for', () => {
    let seen = null;
    add([{ label: 'Cm parsed', selector: '.cm-parse', onparse({ target }) { seen = target; this.el.querySelector('.-label').textContent = 'Cm parsed ' + target.id; }, action() {} }]);
    const el = fixture('<div class=cm-parse id=cm-p1>x</div>');
    rightClick(el);
    equal(seen, el);
    truthy([...menu.querySelectorAll('.-label')].some(l => l.textContent === 'Cm parsed cm-p1'));
    menu.hidePopover();
});

test('ArrowRight goes into a submenu, ArrowLeft back out', () => {
    objects();
    rightClick(fixture('<p class=cm-obj>x</p>'));
    const root = menu.getRootNode();
    const group = [...menu.children].find(li => li.textContent.includes('Cm objects'));
    group.querySelector(':scope > button').focus();
    key(root.activeElement, 'ArrowRight');
    truthy(root.activeElement.textContent.includes('Cm object item'), `into it (${root.activeElement.textContent.trim()})`);
    key(root.activeElement, 'ArrowLeft');
    truthy(root.activeElement.textContent.includes('Cm objects'), 'back on the group');
    menu.hidePopover();
});

test('the menu stays inside the window at its right and bottom edge', () => {
    const corner = fixture(`<div class=cm-row style="position:fixed; right:0; bottom:0; width:10px; height:10px"></div>`);
    rightClick(corner);
    truthy(shown());
    const r = menu.getBoundingClientRect();
    truthy(r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, `inside (${r.right}x${r.bottom})`);
    menu.hidePopover();
});
