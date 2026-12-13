import { test, truthy, equal, fixture, until, key, tick, user } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import { importCss } from '../../../u2/utils.js';
import U2Menubutton from '../menubutton.js';
customElements.define('u2-menubutton', U2Menubutton);
await importCss(new URL('../menubutton.css', import.meta.url).href);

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

test('ArrowUp on the button opens it and focuses the last item', async () => {
    const el = await ready(markup);
    el.button.focus();
    key(el.button, 'ArrowUp');
    truthy(open(el));
    equal(document.activeElement.textContent, 'Two');
});

const box = el => el.getBoundingClientRect();

test('the menu is at least as wide as the button', async () => {
    const el = await ready(markup.replace('<button>Menu</button>', '<button style="width:300px">Menu</button>'));
    el.open();
    truthy(box(el.menu).width >= 300);
});

test('the menu sits below the button, flush with its end', async () => {
    const el = await ready(markup.replace('<button>Menu</button>', '<button style="margin-inline-start:200px">Menu</button>'));
    el.open();
    const b = box(el.button), m = box(el.menu);
    equal([Math.round(m.top), Math.round(m.right)], [Math.round(b.bottom), Math.round(b.right)]);
});

test('at the bottom edge the menu opens above, at the start edge it spans to the end', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton style="position:fixed; bottom:0; left:0">'));
    el.open();
    const b = box(el.button), m = box(el.menu);
    equal(Math.round(m.bottom), Math.round(b.top), 'above');
    equal(Math.round(m.left), Math.round(b.left), 'from its start');
    truthy(m.top >= 0 && m.left >= 0, 'in the viewport');
});

test('ArrowDown focuses into the menu without scrolling the page', async () => {
    const el = await ready(markup);
    const y = scrollY;
    el.button.focus();
    key(el.button, 'ArrowDown');
    equal(scrollY, y);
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

const pointer = (el, type, pointerType = 'mouse') => el.dispatchEvent(new PointerEvent(type, { pointerType }));

test('openby=hover opens on pointerenter, closes on pointerleave', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby=hover>'));
    pointer(el, 'pointerenter');
    await until(() => open(el), 'opened after a short delay');
    pointer(el, 'pointerleave');
    truthy(!open(el));
});

test('openby=hover: leaving with the focus inside keeps it open', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby=hover>'));
    pointer(el, 'pointerenter');
    await until(() => open(el));
    el.menu.querySelector('button').focus();
    pointer(el, 'pointerleave');
    truthy(open(el));
});

test('openby=hover: a pen hovers too', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby=hover>'));
    pointer(el, 'pointerenter', 'pen');
    await until(() => open(el), 'opened');
});

test('openby=hover: a finger does not hover, a tap toggles', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby=hover>'));
    pointer(el, 'pointerenter', 'touch');
    await tick(200);
    truthy(!open(el), 'not opened by touch');
    el.button.click();
    truthy(open(el), 'tap opens');
    el.button.click();
    truthy(!open(el), 'tap closes');
});

test('openby=hover: a click while hovered does not close it', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby=hover>'));
    pointer(el, 'pointerenter');
    await until(() => open(el));
    el.button.click();
    truthy(open(el));
});

test('openby takes words: "hovering" is not "hover"', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby=hovering>'));
    pointer(el, 'pointerenter');
    await tick(200);
    truthy(!open(el));
});

test('openby="hover focus" does both', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby="hover focus">'));
    el.button.focus();
    truthy(open(el), 'focus');
    el.close();
    pointer(el, 'pointerenter');
    await until(() => open(el), 'hover');
});

test('openby=focus opens when it gets the focus', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby=focus>'));
    el.button.focus();
    truthy(open(el));
});

test('openby=focus: a click while focused does not close it, after Escape it opens again', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby=focus>'));
    el.button.focus();
    el.button.click();
    truthy(open(el), 'stays open');
    el.close(); // as Escape does
    el.button.click();
    truthy(open(el), 'opens again');
});

test('open(), close() and toggle()', async () => {
    const el = await ready(markup);
    el.open();
    truthy(open(el), 'open');
    el.close();
    truthy(!open(el), 'close');
    el.toggle();
    truthy(open(el), 'toggle opens');
    el.toggle();
    truthy(!open(el), 'toggle closes');
});

test('open(), close() and toggle() before the setup do nothing', () => {
    const el = document.createElement('u2-menubutton');
    el.open(); el.close(); el.toggle();
    truthy(!el.menu);
});

test('the button is the invoker of the popover', async () => {
    const el = await ready(markup);
    equal(el.button.popoverTargetElement, el.menu);
});

test('focus moving inside the element keeps the menu open', async () => {
    const el = await ready(markup);
    el.button.focus();
    el.open();
    el.menu.querySelector('button').focus();
    await tick(50);
    truthy(open(el));
});

test('with its children there, it is set up at once', () => {
    const el = fixture(markup);
    truthy(el.menu, 'no waiting');
    equal(el.menu.popover, 'auto');
});

test('children parsed after the connect are set up right after', async () => {
    const el = document.createElement('u2-menubutton');
    fixture('<div></div>').append(el);
    truthy(!el.menu, 'nothing yet');
    el.innerHTML = '<button>m</button><menu><li><button>x</button></menu>'; // as the parser would add them
    await until(() => el.menu, 'set up after them');
});

test('a reconnect does not set it up again', async () => {
    const el = await ready(markup);
    const box = el.parentNode;
    el.remove();
    box.append(el);
    await tick(10);
    el.button.click();
    truthy(open(el), 'one click handler, the menu opens');
    el.button.click();
    truthy(!open(el), 'and closes');
    equal(el.querySelectorAll(':scope > button').length, 1);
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

test.skip(!user.available, 'a real click on the button closes the open menu (no close and reopen)', async () => {
    const el = await ready(markup);
    await user.click(el.button);
    truthy(open(el));
    await user.click(el.button);
    await tick(50);
    truthy(!open(el));
});

test.skip(!user.available, 'openby=focus: a real click focuses and opens, and the menu stays open', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby=focus>'));
    await user.click(el.button);
    await tick(50);
    truthy(open(el));
});

test.skip(!user.available, 'openby=hover: a click while hovered keeps the menu open', async () => {
    const el = await ready(markup.replace('<u2-menubutton>', '<u2-menubutton openby=hover>'));
    await user.hover(el.button);
    await until(() => open(el), 'opened by hovering');
    await user.click(el.button);
    await tick(50);
    truthy(open(el));
});
