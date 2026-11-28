import { test, truthy, equal, fixture, until, key, user } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import '../selectable.js';

const list = async (attrs = '', items = 4) => {
    const el = fixture(`<div u2-selectable ${attrs}>${'<div>item</div>'.repeat(items)}</div>`);
    await until(() => el.role === 'listbox', 'set up');
    return [el, [...el.children]];
};
const selected = items => items.map(i => i.ariaSelected === 'true' ? 1 : 0).join('');
const click = (el, init = {}) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, ...init }));

test('a listbox of options, the first one is the tab stop', async () => {
    const [el, items] = await list();
    truthy(items.every(i => i.role === 'option' && i.ariaSelected === 'false'));
    equal(items.map(i => i.tabIndex), [0, -1, -1, -1]);
});

test('roles that are set stay', async () => {
    const el = fixture('<ul u2-selectable role=tablist><li role=tab>a</li><li role=tab>b</li></ul>');
    await until(() => el.querySelector('[aria-selected]'));
    equal(el.role, 'tablist');
    equal(el.children[0].role, 'tab');
});

test('the selector in the attribute picks the items', async () => {
    const el = fixture('<div u2-selectable=".item"><span class=item>a</span><span>no</span><span class=item>b</span></div>');
    await until(() => el.role);
    equal([...el.children].map(c => c.role ?? ''), ['option', '', 'option']);
});

test('single: a click selects only that item and focuses it', async () => {
    const [, items] = await list();
    click(items[1]);
    equal(selected(items), '0100');
    click(items[3]);
    equal(selected(items), '0001');
    equal(document.activeElement, items[3]);
    equal(items.map(i => i.tabIndex), [-1, -1, -1, 0], 'roving tab stop');
});

test('single: arrows, Home and End move and select', async () => {
    const [, items] = await list();
    items[0].focus();
    key(items[0], 'ArrowDown');
    equal(selected(items), '0100');
    key(items[1], 'End');
    equal(selected(items), '0001');
    key(items[3], 'ArrowDown');
    equal(selected(items), '0001', 'stays at the end');
    key(items[3], 'Home');
    equal(selected(items), '1000');
    equal(document.activeElement, items[0]);
});

test('multi: a click toggles, shift-click selects a range', async () => {
    const [, items] = await list('aria-multiselectable=true', 5);
    click(items[1]);
    click(items[2]);
    equal(selected(items), '01100');
    click(items[2]);
    equal(selected(items), '01000', 'toggled off');
    click(items[4], { shiftKey: true });
    equal(selected(items), '00111', 'from the anchor to here');
});

test('multi: shift+arrows extend, ctrl+a selects all, space toggles', async () => {
    const [, items] = await list('aria-multiselectable=true');
    click(items[0]);
    key(items[0], 'ArrowDown', { shiftKey: true });
    key(items[1], 'ArrowDown', { shiftKey: true });
    equal(selected(items), '1110');
    key(items[2], ' ');
    equal(selected(items), '1100');
    key(items[2], 'a', { ctrlKey: true });
    equal(selected(items), '1111');
    key(items[2], 'Enter');
    equal(selected(items), '0010', 'Enter selects only the current one');
});

test('keys outside an item do nothing, alt-arrows are left alone', async () => {
    const [el, items] = await list();
    const e = key(items[0], 'ArrowDown', { altKey: true });
    truthy(!e.defaultPrevented);
    equal(selected(items), '0000');
});

test('a hidden item is skipped', async () => {
    const [el, items] = await list();
    items[1].ariaHidden = 'true';
    items[0].focus();
    key(items[0], 'ArrowDown');
    equal(selected(items), '0010');
});

test('removing the attribute stops it', async () => {
    const [el, items] = await list();
    el.removeAttribute('u2-selectable');
    await new Promise(r => setTimeout(r));
    click(items[2]);
    equal(selected(items), '0000');
});

test('accessible, single and multi', async () => {
    const [single] = await list('aria-label=one');
    const [multi, items] = await list('aria-multiselectable=true aria-label=many');
    click(items[1]);
    accessible(single);
    accessible(multi);
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'real: click, shift-click and ctrl-click in a multi list', async () => {
    const [, items] = await list('aria-multiselectable=true', 5);
    await user.click(items[0]);
    await user.click(items[2], { shift: true });
    equal(selected(items), '11100');
    await user.click(items[4], { ctrl: true });
    equal(selected(items), '11101');
});
