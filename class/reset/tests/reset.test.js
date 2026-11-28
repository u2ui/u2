import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../reset.css', import.meta.url).href);

test('back to the base font size and the token colors', () => {
    const el = fixture('<div style="font-size:30px; --color-text:rgb(1, 2, 3); --color-bg:rgb(4, 5, 6)"><div class=u2-reset><h2>h</h2></div></div>').firstElementChild;
    const s = getComputedStyle(el);
    equal([s.fontSize, s.color, s.backgroundColor], [getComputedStyle(document.documentElement).fontSize, 'rgb(1, 2, 3)', 'rgb(4, 5, 6)']);
    equal(getComputedStyle(el.querySelector('h2')).marginTop, getComputedStyle(el.querySelector('h2')).fontSize, 'headings: 1em margins');
});

test('inside a styled component the reset is the page text again', () => {
    const outer = fixture('<div style="font-size:8px; color:red; background:yellow"><section class=u2-reset style="--color-text:rgb(0, 0, 0); --color-bg:rgb(255, 255, 255)"><p>p</p></section></div>');
    const p = outer.querySelector('p');
    equal(getComputedStyle(p).color, 'rgb(0, 0, 0)', 'children inherit it');
    equal(getComputedStyle(p).fontSize, getComputedStyle(document.documentElement).fontSize);
});
