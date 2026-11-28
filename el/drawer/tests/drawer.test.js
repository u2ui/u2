import { test, truthy, equal, fixture, until, user } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import '../drawer.js';

const touchable = 'Touch' in window && (() => { try { new Touch({ identifier: 1, target: document.body }); return true; } catch { return false; } })();
function swipe(el, dx, dy) {
    const touch = (x, y) => new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
    el.dispatchEvent(new TouchEvent('touchstart', { touches: [touch(100, 100)], bubbles: true }));
    el.dispatchEvent(new TouchEvent('touchmove', { touches: [touch(100 + dx, 100 + dy)], bubbles: true }));
    el.dispatchEvent(new TouchEvent('touchend', { bubbles: true }));
}

test('a popover, placed right by default', () => {
    const el = fixture('<u2-drawer>menu</u2-drawer>');
    equal(el.popover, 'auto');
    equal(el.placement, 'right');
    el.showPopover();
    truthy(el.matches(':popover-open'));
});

test('a popover value that is set stays', () => {
    equal(fixture('<u2-drawer popover=manual>x</u2-drawer>').popover, 'manual');
});

test.skip(!touchable, 'a swipe in the closing direction closes it, a short one does not', () => {
    const el = fixture('<u2-drawer placement=left>menu</u2-drawer>');
    el.showPopover();
    swipe(el, -50, 0);
    truthy(el.matches(':popover-open'), 'too short');
    swipe(el, -150, 0);
    truthy(!el.matches(':popover-open'), 'closed');
});

test.skip(!touchable, 'a swipe in the other direction does not close it', () => {
    const el = fixture('<u2-drawer placement=right>menu</u2-drawer>');
    el.showPopover();
    swipe(el, -200, 0);
    truthy(el.matches(':popover-open'));
});

test.todo('contained: opens inside its container, marked while open (beforetoggle removes [popover], so showPopover() fails)', () => {
    const el = fixture('<div style="position:relative;height:200px"><u2-drawer contained>menu</u2-drawer></div>').firstElementChild;
    truthy(el.shadowRoot, 'renders in a shadow root');
    el.showPopover();
    truthy(el.classList.contains('xOpen'), 'open');
});

test.todo('contained: moving it in the document does not break it', () => {
    const box = fixture('<div><u2-drawer contained>menu</u2-drawer></div>');
    const el = box.firstElementChild;
    el.remove();
    box.append(el); // attaches a second shadow root
});

test('accessible, open', () => {
    const el = fixture('<u2-drawer><nav aria-label=Menu><a href="#a">a</a></nav></u2-drawer>');
    el.showPopover();
    accessible(el);
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'Escape and a click outside close it', async () => {
    const el = fixture('<u2-drawer><button>in</button></u2-drawer>');
    el.showPopover();
    await user.press('Escape');
    truthy(!el.matches(':popover-open'), 'Escape');
    el.showPopover();
    await user.click(document.querySelector('#summary'));
    truthy(!el.matches(':popover-open'), 'click outside');
});
