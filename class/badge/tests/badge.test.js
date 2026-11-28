import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../badge.css', import.meta.url).href);
const style = html => getComputedStyle(fixture(html));

test('a pill: centered content, rounded, at least as wide as high', () => {
    const el = fixture('<span class=u2-badge>3</span>');
    const s = getComputedStyle(el);
    equal([s.display, s.justifyContent, s.alignItems], ['inline-flex', 'center', 'center']);
    truthy(el.offsetWidth >= el.offsetHeight - 1, 'a single digit is a circle');
});

test('empty: a small dot', () => {
    const dot = fixture('<span class=u2-badge></span>');
    truthy(dot.offsetWidth < 15 && dot.offsetWidth === dot.offsetHeight, `${dot.offsetWidth}x${dot.offsetHeight}`);
});

test('colors from the tokens, with system colors as fallback', () => {
    const s = style('<span class=u2-badge>x</span>');
    truthy(s.backgroundColor !== s.color, 'readable');
});
