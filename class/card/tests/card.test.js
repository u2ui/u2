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

test('dialog and popover children are not padded by the card', () => {
    const card = fixture('<div class=u2-card style="--gap:37px"><div>a</div><dialog>d</dialog><div popover>p</div></div>');
    equal(getComputedStyle(card.firstElementChild).padding, '37px');
    truthy(getComputedStyle(card.querySelector('dialog')).padding !== '37px', 'dialog does not get card padding');
    truthy(getComputedStyle(card.querySelector('[popover]')).padding !== '37px', 'popover does not get card padding');
});

test('child padding/margin reset has zero specificity and yields to author rules', () => {
    const root = fixture('<div><style>.flush { padding: 0; margin-top: 7px; }</style><div class=u2-card style="--gap:20px"><div class=flush>a</div></div></div>');
    const el = root.querySelector('.flush');
    equal(getComputedStyle(el).padding, '0px', 'class padding wins over :where()');
    equal(getComputedStyle(el).marginTop, '7px', 'class margin wins over :where()');
});
