import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../card.css', import.meta.url).href);

test('a column: its parts padded, images to the edge', () => {
    const card = fixture('<div class=u2-card style="--gap:10px"><img style="height:20px"><div class=-body>body</div><div class=-foot>foot</div></div>');
    equal(getComputedStyle(card).flexDirection, 'column');
    equal(getComputedStyle(card.querySelector('.-body')).padding, '10px');
    equal(getComputedStyle(card.querySelector('img')).padding, '0px', 'an image is not padded');
});

test('the foot stays at the bottom of a taller card', () => {
    const card = fixture('<div class=u2-card style="height:300px"><div class=-body>body</div><div class=-foot>foot</div></div>');
    const foot = card.querySelector('.-foot');
    near(foot.getBoundingClientRect().bottom, card.getBoundingClientRect().bottom, 'at the bottom', 1);
});

test('the corners of the first and last part follow the card', () => {
    const card = fixture('<div class=u2-card style="border-radius:12px"><div>a</div><div>b</div></div>');
    equal(getComputedStyle(card.firstElementChild).borderTopLeftRadius, '12px');
    equal(getComputedStyle(card.lastElementChild).borderBottomRightRadius, '12px');
});
