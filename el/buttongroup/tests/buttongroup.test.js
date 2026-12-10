import { test, truthy, equal, fixture, until } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import { importCss } from '../../../u2/utils.js';
import U2Buttongroup from '../buttongroup.js';
customElements.define('u2-buttongroup', U2Buttongroup);
import U2Menubutton from '../../menubutton/menubutton.js';
customElements.define('u2-menubutton', U2Menubutton);
await importCss(new URL('../buttongroup.css', import.meta.url).href);

const buttons = n => Array.from({ length: n }, (_, i) => `<button style="width:80px;flex:none">b${i}</button>`).join('');
const visible = el => [...el.children].filter(c => c.localName === 'button').map(b => b.textContent);
const inMenu = el => [...el.querySelectorAll('u2-menubutton menu button')].map(b => b.textContent);

test('a group with a horizontal focus group', async () => {
    const el = fixture(`<u2-buttongroup>${buttons(2)}</u2-buttongroup>`);
    equal(el.role, 'group');
    equal(el.getAttribute('u2-focusgroup'), 'horizontal');
});

test('all fit: no menu', async () => {
    const el = fixture(`<div style="width:600px"><u2-buttongroup style="display:flex">${buttons(3)}</u2-buttongroup></div>`).firstElementChild;
    await new Promise(r => setTimeout(r, 50));
    equal(visible(el), ['b0', 'b1', 'b2']);
    truthy(!el.querySelector('u2-menubutton'));
});

test('too narrow: the last ones move into a menu, in their order', async () => {
    const el = fixture(`<div style="width:300px"><u2-buttongroup style="display:flex;overflow:hidden">${buttons(6)}</u2-buttongroup></div>`).firstElementChild;
    await until(() => el.querySelector('u2-menubutton'), 'a menu');
    truthy(visible(el).length < 6 && visible(el).length > 0, `some stay (${visible(el)})`);
    equal([...visible(el), ...inMenu(el)], ['b0', 'b1', 'b2', 'b3', 'b4', 'b5']);
});

test('wider again: they come back out of the menu', async () => {
    const box = fixture(`<div style="width:300px"><u2-buttongroup style="display:flex;overflow:hidden">${buttons(5)}</u2-buttongroup></div>`);
    const el = box.firstElementChild;
    await until(() => el.querySelector('u2-menubutton'));
    box.style.width = '1000px';
    await until(() => visible(el).length === 5, () => `all visible (${visible(el)})`);
    truthy(!el.querySelector('u2-menubutton'), 'no menu');
});

test('accessible, also with the overflow menu', async () => {
    const el = fixture(`<div style="width:300px"><u2-buttongroup style="display:flex;overflow:hidden">${buttons(6)}</u2-buttongroup></div>`).firstElementChild;
    await until(() => el.querySelector('u2-menubutton')?.menu);
    accessible(el);
});
