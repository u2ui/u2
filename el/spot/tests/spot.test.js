import { test, truthy, equal, near, fixture, until, user, after } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
import U2Spot from '../spot.js';
customElements.define('u2-spot', U2Spot);
await importCss(new URL('../spot.css', import.meta.url).href);

// :hover cannot be caused by a script, :focus can
const markup = (attrs = '') => `<nav style="position:relative"><u2-spot target=":scope > button" active=":focus" ${attrs}></u2-spot>
    <button>one</button><button style="margin-left:50px">two</button><button class=current>three</button></nav>`;

test('hidden until an element is active, then on that element', async () => {
    const nav = fixture(markup());
    const spot = nav.querySelector('u2-spot');
    equal(spot.style.opacity, '0', 'nothing active');
    const two = nav.children[2];
    two.focus();
    equal(spot.style.opacity, '1');
    equal(spot.currentTarget, two);
});

test('follows the active element', () => {
    const nav = fixture(markup());
    const spot = nav.querySelector('u2-spot');
    nav.children[1].focus();
    nav.children[3].focus();
    equal(spot.currentTarget, nav.children[3]);
});

test('fallback: rests on the fallback element when nothing is active', async () => {
    const nav = fixture(markup('fallback=".current"'));
    const spot = nav.querySelector('u2-spot');
    equal(spot.currentTarget, nav.querySelector('.current'), 'from the start');
    nav.children[1].focus();
    equal(spot.currentTarget, nav.children[1]);
    nav.children[1].blur();
    equal(spot.currentTarget, nav.querySelector('.current'), 'back');
});

test('without fallback it fades out when nothing is active', async () => {
    const nav = fixture(markup());
    const spot = nav.querySelector('u2-spot');
    nav.children[1].focus();
    nav.children[1].blur();
    equal(spot.style.opacity, '0');
    await until(() => spot.currentTarget === null, 'forgotten after fading', 1000);
});

test('takes the border radius of its target', () => {
    const nav = fixture(markup().replace('<button>one</button>', '<button style="border-radius:7px">one</button>'));
    nav.children[1].focus();
    equal(nav.querySelector('u2-spot').style.getPropertyValue('--target-border-radius'), '7px');
});

test('moved away: its listeners go with it', () => {
    const nav = fixture(markup());
    const spot = nav.querySelector('u2-spot');
    spot.remove();
    nav.children[1].focus();
    equal(spot.currentTarget, null);
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'the default: follows the element under the pointer (:hover)', async () => {
    const nav = fixture('<nav style="position:relative"><u2-spot target=":scope > button"></u2-spot><button>one</button><button style="margin-left:50px">two</button></nav>');
    const spot = nav.querySelector('u2-spot');
    await user.hover(nav.children[2]);
    await until(() => spot.currentTarget === nav.children[2], 'on the hovered one');
    await user.hover(nav.children[1]);
    await until(() => spot.currentTarget === nav.children[1], 'moved along');
    await user.hover(document.querySelector('#summary'));
    await until(() => spot.style.opacity === '0', 'gone when the pointer leaves');
});

test('without css anchor positioning: placed by a transform onto its target', async () => {
    const supports = CSS.supports;
    CSS.supports = (prop, ...rest) => prop === 'position-anchor' ? false : supports.call(CSS, prop, ...rest);
    after(() => CSS.supports = supports);
    const nav = fixture(markup());
    const spot = nav.querySelector('u2-spot'), two = nav.children[2];
    two.focus();
    const m = new DOMMatrix(spot.style.transform);
    near(m.m41, two.offsetLeft, 'x', 1);
    near(parseFloat(spot.style.width), two.getBoundingClientRect().width, 'as wide as the target');
});

test('an event on the container itself, not on a target, changes nothing', () => {
    const nav = fixture(markup());
    const spot = nav.querySelector('u2-spot');
    nav.children[1].focus();
    nav.dispatchEvent(new Event('mouseover', { bubbles: true }));
    equal(spot.currentTarget, nav.children[1]);
});
