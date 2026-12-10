import { test, truthy, equal, fixture, until, user } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import { importCss } from '../../../u2/utils.js';
import U2Tooltip from '../tooltip.js';
customElements.define('u2-tooltip', U2Tooltip);
await importCss(new URL('../tooltip.css', import.meta.url).href);

const hover = (el, type = 'mouseenter') => el.dispatchEvent(new MouseEvent(type, { bubbles: false, composed: true }));
const shown = tip => tip.matches(':popover-open');

test('inside its parent: labels it, a tooltip popover', () => {
    const button = fixture('<button>b<u2-tooltip>help</u2-tooltip></button>');
    const tip = button.querySelector('u2-tooltip');
    equal(tip.role, 'tooltip');
    truthy(tip.id, 'gets an id');
    equal(button.getAttribute('aria-labelledby'), tip.id);
});

test('hover and focus show it, leaving hides it', async () => {
    const button = fixture('<button>b<u2-tooltip>help</u2-tooltip></button>');
    const tip = button.querySelector('u2-tooltip');
    hover(button);
    truthy(shown(tip), 'on hover');
    await until(() => tip.hasAttribute('open'), 'open for the transition');
    hover(button, 'mouseleave');
    truthy(!tip.hasAttribute('open'), 'closing');
    await until(() => !shown(tip), 'hidden after the transition', 1000);
    button.focus();
    truthy(shown(tip), 'on focus');
});

test('a tooltip elsewhere, linked by aria-describedby', () => {
    const root = fixture('<button aria-describedby=tip-far>b</button><u2-tooltip id=tip-far>far</u2-tooltip>').parentNode;
    hover(root.firstElementChild);
    truthy(shown(root.querySelector('u2-tooltip')));
});

test('placed next to its element, the side reported for the arrow', async () => {
    const button = fixture('<button style="margin:100px">b<u2-tooltip position=top>help</u2-tooltip></button>');
    const tip = button.querySelector('u2-tooltip');
    button.scrollIntoView({ block: 'center', behavior: 'instant' }); // room on every side, else the placer switches sides
    hover(button);
    await until(() => tip.getAttribute(':position-y'), 'placed');
    equal(tip.getAttribute(':position-y'), 'before', 'above');
    await until(() => tip.getBoundingClientRect().bottom <= button.getBoundingClientRect().top, 'above the button');
});

test('u2-tooltip-show is cancelable', () => {
    const button = fixture('<button>b<u2-tooltip>help</u2-tooltip></button>');
    button.addEventListener('u2-tooltip-show', e => e.preventDefault());
    hover(button);
    truthy(!shown(button.querySelector('u2-tooltip')));
});

test('removed: its label goes too', () => {
    const button = fixture('<button>b<u2-tooltip>help</u2-tooltip></button>');
    button.querySelector('u2-tooltip').remove();
    truthy(!button.hasAttribute('aria-labelledby'));
});

test.todo('an existing aria-labelledby is kept', () => {
    const button = fixture('<button aria-labelledby=other>b<u2-tooltip>help</u2-tooltip></button>');
    truthy(button.getAttribute('aria-labelledby').split(' ').includes('other'));
});

test('accessible, shown', () => {
    const button = fixture('<button>b<u2-tooltip>help</u2-tooltip></button>');
    hover(button);
    accessible(button);
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'a real pointer: shown over its element, hidden when it leaves', async () => {
    const button = fixture('<button style="margin:60px">b<u2-tooltip>help</u2-tooltip></button>');
    const tip = button.querySelector('u2-tooltip');
    await user.hover(button);
    truthy(shown(tip), 'shown');
    await user.hover(document.querySelector('#summary'));
    await until(() => !shown(tip), 'hidden', 1500);
});

test.skip(!user.available, 'keyboard: shown while its element has the focus', async () => {
    const root = fixture('<button>before</button><button>b<u2-tooltip>help</u2-tooltip></button>').parentNode;
    root.firstElementChild.focus();
    await user.press('Tab');
    truthy(shown(root.querySelector('u2-tooltip')));
});


/* placement and shadow roots */
async function placed(position, style = 'margin:150px 300px') {
    const button = fixture(`<button style="${style}">button<u2-tooltip position=${position}>help</u2-tooltip></button>`);
    const tip = button.querySelector('u2-tooltip');
    button.scrollIntoView({ block: 'center', behavior: 'instant' }); // room on every side, else the placer switches sides
    hover(button);
    await until(() => tip.getAttribute(':position-y'), 'placed');
    await new Promise(r => requestAnimationFrame(r));
    return [tip.getBoundingClientRect(), button.getBoundingClientRect(), tip];
}

test('position: top, bottom, left, right', async () => {
    let [t, b] = await placed('top');
    truthy(t.bottom <= b.top + 1, 'above');
    [t, b] = await placed('bottom');
    truthy(t.top >= b.bottom - 1, 'below');
    [t, b] = await placed('left');
    truthy(t.right <= b.left + 1, 'left of it');
    [t, b] = await placed('right');
    truthy(t.left >= b.right - 1, 'right of it');
});

test('position=auto: right of its element if there is room, else below', async () => {
    let [t, b, tip] = await placed('auto');
    equal(tip.getAttribute(':position-x'), 'after', 'free on the right: beside it');
    const root = fixture('<div style="display:flex; margin:150px 0"><button>b<u2-tooltip position=auto>help</u2-tooltip></button><button style="margin-left:5px">neighbour</button></div>').parentNode;
    const button = root.querySelector('button');
    button.scrollIntoView({ block: 'center', behavior: 'instant' });
    hover(button);
    const other = root.querySelector('u2-tooltip');
    await until(() => other.getAttribute(':position-y'));
    equal(other.getAttribute(':position-y'), 'after', 'a button right of it: below');
});

test.skip(!user.available, 'a tooltip inside a shadow root shows for its element there', async () => {
    const host = fixture('<div></div>');
    host.attachShadow({ mode: 'open' }).innerHTML = '<button aria-describedby=sh-tip style="margin:40px">in shadow</button><u2-tooltip id=sh-tip>shadow help</u2-tooltip>';
    const tip = host.shadowRoot.querySelector('u2-tooltip');
    await user.hover(host);
    await user.hover(host.shadowRoot.querySelector('button'));
    await until(() => shown(tip), 'shown');
});

test('u2-show on the tooltip is cancelable as well', () => {
    const button = fixture('<button>b<u2-tooltip>help</u2-tooltip></button>');
    const tip = button.querySelector('u2-tooltip');
    tip.addEventListener('u2-show', e => e.preventDefault());
    hover(button);
    truthy(!shown(tip));
});

test('position=auto at the right edge of the window: below', async () => {
    const button = fixture('<button style="position:fixed; right:0; top:200px">b<u2-tooltip position=auto>help</u2-tooltip></button>');
    const tip = button.querySelector('u2-tooltip');
    hover(button);
    await until(() => tip.getAttribute(':position-y'), 'placed');
    equal(tip.getAttribute(':position-y'), 'after', 'no room on the right: below');
});

test('found by its id where ariaDescribedByElements is missing (the fallback), only if it is a u2-tooltip', () => {
    const root = fixture('<button aria-describedby=tt-fb>b</button><u2-tooltip id=tt-fb>help</u2-tooltip><button aria-describedby=tt-not>c</button><p id=tt-not>no</p>').parentNode;
    const [button, other] = root.querySelectorAll('button');
    const tip = root.querySelector('u2-tooltip');
    for (const el of [button, other]) Object.defineProperties(el, { ariaLabelledByElements: { value: undefined }, ariaDescribedByElements: { value: undefined } });
    hover(button);
    truthy(shown(tip), 'by the attribute');
    tip.hidePopover();
    hover(other);
    truthy(!shown(tip), 'a <p> is not a tooltip');
});
