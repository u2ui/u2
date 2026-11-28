import { test, truthy, equal, fixture, until, user } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import { importCss } from '../../../u2/utils.js';
import '../tooltip.js';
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
