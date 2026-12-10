import { test, truthy, equal, fixture, until, key, tick, user } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import U2Menubutton from '../menubutton.js';
customElements.define('u2-menubutton', U2Menubutton);

const ready = async html => { const el = fixture(html); await until(() => el.menu, 'set up'); return el; };
const open = el => el.menu.matches(':popover-open');
const markup = '<u2-menubutton><button>Menu</button><menu><li><button>One</button><li><button>Two</button></menu></u2-menubutton>';

test('the menu is a popover with a focus group, the button says so', async () => {
    const el = await ready(markup);
    equal(el.menu.popover, 'auto');
    truthy(el.menu.hasAttribute('u2-focusgroup'));
    equal([el.button.type, el.button.ariaHasPopup], ['button', 'menu']);
});

test('without a button one is added', async () => {
    const el = await ready('<u2-menubutton><menu><li>x</menu></u2-menubutton>');
    equal(el.firstElementChild, el.button);
    equal(el.button.textContent, '⋮');
});

test('a click toggles the menu, aria-expanded follows', async () => {
    const el = await ready(markup);
    el.button.click();
    truthy(open(el));
    await until(() => el.button.ariaExpanded === 'true');
    el.button.click();
    truthy(!open(el));
    await until(() => el.button.ariaExpanded === 'false');
});

test('ArrowDown on the button opens it and focuses the first item', async () => {
    const el = await ready(markup);
    el.button.focus();
    key(el.button, 'ArrowDown');
    truthy(open(el));
    equal(document.activeElement.textContent, 'One');
});

test('the menu is at least as wide as the button', async () => {
    const el = await ready(markup.replace('<button>Menu</button>', '<button style="width:300px">Menu</button>'));
    el.open();
    equal(el.menu.style.minWidth, '300px');
});

test('focus leaving the element closes the menu', async () => {
    const root = fixture(markup + '<button id=outside>out</button>').parentNode;
    const el = root.firstElementChild;
    await until(() => el.menu);
    el.button.focus();
    el.button.click();
    root.querySelector('#outside').focus();
    await until(() => !open(el));
});

test('openby=hover opens on mouseenter, closes on mouseleave', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby=hover>'));
    el.dispatchEvent(new MouseEvent('mouseenter'));
    await until(() => open(el), 'opened after a short delay');
    el.dispatchEvent(new MouseEvent('mouseleave'));
    truthy(!open(el));
});

test('openby=focus opens when it gets the focus', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby=focus>'));
    el.button.focus();
    truthy(open(el));
});

test('a menu added later is set up on the next connect', async () => {
    const box = fixture('<div><u2-menubutton><button>m</button></u2-menubutton></div>');
    const el = box.firstElementChild;
    await tick(10);
    el.insertAdjacentHTML('beforeend', '<menu><li>x</menu>');
    el.remove();
    box.append(el);
    await until(() => el.menu, 'set up now');
});

test('accessible, closed and open', async () => {
    const el = await ready(markup);
    accessible(el);
    el.button.click();
    accessible(el);
});

test('accessible: the added button has a name', async () => {
    accessible(await ready('<u2-menubutton><menu><li><button>x</button></menu></u2-menubutton>'));
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'a real click opens, Escape and a click outside close (popover light dismiss)', async () => {
    const el = await ready(markup);
    await user.click(el.button);
    truthy(open(el), 'opened');
    await user.press('Escape');
    truthy(!open(el), 'Escape');
    await user.click(el.button);
    await user.click(document.querySelector('#summary'));
    truthy(!open(el), 'click outside');
});

test.skip(!user.available, 'openby=hover with a real pointer', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby=hover>'));
    await user.hover(el.button);
    await until(() => open(el), 'opened on hover');
    await user.hover(document.querySelector('#summary'));
    await until(() => !open(el), 'closed when the pointer leaves');
});

test.skip(!user.available, 'keyboard: ArrowDown opens, arrows move in the menu, Enter clicks', async () => {
    const el = await ready(markup);
    let clicked = '';
    el.menu.addEventListener('click', e => clicked = e.target.textContent);
    el.button.focus();
    await user.press('ArrowDown');
    await user.press('ArrowDown');
    equal(document.activeElement.textContent, 'Two');
    await user.press('Enter');
    equal(clicked, 'Two');
});
