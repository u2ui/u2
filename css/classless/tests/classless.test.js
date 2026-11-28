import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../variables.css', import.meta.url).href);
await importCss(new URL('../classless.css', import.meta.url).href);
const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

test('the tokens are defined: color, background, text', () => {
    truthy(['--color', '--color-bg', '--color-text', '--color-light', '--color-dark', '--gap', '--radius'].every(t => token(t)), 'all set');
});

test('text and background differ (readable)', () => {
    const el = fixture('<p style="color:var(--color-text); background:var(--color-bg)">x</p>');
    const s = getComputedStyle(el);
    truthy(s.color !== s.backgroundColor);
});

test.todo('--line-height is valid without a styler (needs --line-height-absolute and -relative)', () => {
    const el = fixture('<p style="line-height:var(--line-height, 99px)">x</p>'); // an invalid token takes the fallback
    truthy(getComputedStyle(el).lineHeight !== '99px', `valid (${token('--line-height') || 'invalid'})`);
});
