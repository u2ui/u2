import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../badge.css', import.meta.url).href);
const style = html => getComputedStyle(fixture(html));

test('a pill: centered content, rounded, at least as wide as high', () => {
    const el = fixture('<span class=u2-badge>3</span>');
    const s = getComputedStyle(el);
    equal([s.display, s.alignContent, s.textAlign], ['inline-block', 'center', 'center']);
    truthy(el.offsetWidth >= el.offsetHeight - 1, 'a single digit is a circle');
});

test('empty: a small dot', () => {
    const dot = fixture('<span class=u2-badge></span>');
    truthy(dot.offsetWidth < 15 && dot.offsetWidth === dot.offsetHeight, `${dot.offsetWidth}x${dot.offsetHeight}`);
});

test('colors from the tokens, with system colors as fallback', () => {
    const s = style('<span class=u2-badge>x</span>');
    truthy(s.backgroundColor !== s.color, 'readable');
    equal(style('<span class=u2-badge style="--color:rgb(255, 0, 0)">x</span>').backgroundColor, 'rgb(255, 0, 0)');
    equal(style('<span class=u2-badge style="--color:rgb(255, 255, 0)">x</span>').color, 'oklch(0 0 0)');
    equal(style('<span class=u2-badge style="--color:#207acc">x</span>').color, 'oklch(1 0 0)');
});

test('a longer text grows it, the line height stays tight', () => {
    const [one, many] = fixture('<span class=u2-badge>1</span><span class=u2-badge>1234</span>').parentNode.children;
    truthy(many.offsetWidth > one.offsetWidth, 'wider');
    equal(many.offsetHeight, one.offsetHeight, 'not higher');
    equal(getComputedStyle(one).lineHeight, (parseFloat(getComputedStyle(one).fontSize) * 1.1).toFixed(1).replace(/\.0$/, '') + 'px');
});

test('it scales with the font size (em)', () => {
    const [small, big] = fixture('<span class=u2-badge style="font-size:10px">1</span><span class=u2-badge style="font-size:30px">1</span>').parentNode.children;
    near(big.offsetHeight / small.offsetHeight, 3, 'three times', .3);
});
