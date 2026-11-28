import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../../../css/classless/variables.css', import.meta.url).href);
await importCss(new URL('../skin.css', import.meta.url).href);
const colors = el => { const s = getComputedStyle(el); return [s.color, s.backgroundColor]; };

test('a skin paints its background and text with the tokens', () => {
    const el = fixture('<div u2-skin style="--color-bg:rgb(1, 2, 3); --color-text:rgb(4, 5, 6)">x</div>');
    equal(colors(el), ['rgb(4, 5, 6)', 'rgb(1, 2, 3)']);
});

test('the derived tokens follow its own --color', () => {
    const root = fixture('<div u2-skin style="--color:#c00">a</div><div u2-skin style="--color:#00c">b</div>').parentNode;
    const [red, blue] = [...root.children].map(el => getComputedStyle(el).getPropertyValue('--color-dark'));
    truthy(red && blue && red !== blue, `--color-dark is derived per skin (${red} / ${blue})`);
});

test('invert: background and text of the surrounding skin swapped', () => {
    const outer = fixture('<div u2-skin style="--color-bg:rgb(255, 255, 255); --color-text:rgb(0, 0, 0)"><div u2-skin=invert>x</div></div>');
    equal(colors(outer.firstElementChild), ['rgb(255, 255, 255)', 'rgb(0, 0, 0)']);
});

test('theme: the surrounding color becomes the background', () => {
    const outer = fixture('<div u2-skin style="--color:rgb(200, 0, 0); --color-bg:rgb(255, 255, 255)"><div u2-skin=theme>x</div></div>');
    equal(colors(outer.firstElementChild)[1], 'rgb(200, 0, 0)');
});
