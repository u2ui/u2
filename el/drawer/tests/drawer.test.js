import { test, truthy, equal, fixture, until, user } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import U2Drawer from '../drawer.js';
customElements.define('u2-drawer', U2Drawer);

/** Touch events as plain events with a touches list: desktop Firefox cannot construct Touch. */
const touchEvent = (el, type, x, y) => {
    const e = new Event(type, { bubbles: true });
    Object.defineProperty(e, 'touches', { value: x == null ? [] : [{ identifier: 1, clientX: x, clientY: y }] });
    el.dispatchEvent(e);
};
function swipe(el, dx, dy, { end = true } = {}) {
    touchEvent(el, 'touchstart', 100, 100);
    touchEvent(el, 'touchmove', 100 + dx, 100 + dy);
    if (end) touchEvent(el, 'touchend');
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

test('a swipe in the closing direction closes it, a short one does not', () => {
    const el = fixture('<u2-drawer placement=left>menu</u2-drawer>');
    el.showPopover();
    swipe(el, -50, 0);
    truthy(el.matches(':popover-open'), 'too short');
    swipe(el, -150, 0);
    truthy(!el.matches(':popover-open'), 'closed');
});

test('a swipe in the other direction does not close it', () => {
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

test('every placement closes in its own direction; while swiping it follows the finger', () => {
    for (const [placement, dx, dy, transform] of [['right', 150, 0, 'translateX(150px)'], ['left', -150, 0, 'translateX(-150px)'], ['top', 0, -150, 'translateY(-150px)'], ['bottom', 0, 150, 'translateY(150px)']]) {
        const el = fixture(`<u2-drawer placement=${placement}>menu</u2-drawer>`);
        el.showPopover();
        swipe(el, dx, dy, { end: false });
        equal(el.style.transform, transform, `${placement}: follows`);
        touchEvent(el, 'touchend');
        truthy(!el.matches(':popover-open'), `${placement}: closed`);
    }
});

test('a short swipe snaps back; a closed drawer and moves without a start are ignored', () => {
    const el = fixture('<u2-drawer placement=bottom>menu</u2-drawer>');
    touchEvent(el, 'touchmove', 100, 300);
    touchEvent(el, 'touchend');
    equal(el.style.transform, '', 'not dragging: nothing');
    swipe(el, 0, 200);
    equal(el.style.transform, '', 'closed: a swipe does nothing');
    el.showPopover();
    swipe(el, 0, 50);
    truthy(el.matches(':popover-open'));
    equal(el.style.transform, 'translateY(0px)', 'snapped back');
    equal(el.style.transition, '', 'its transition back');
});
