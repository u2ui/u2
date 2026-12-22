import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../variables.css', import.meta.url).href);
await importCss(new URL('../classless.css', import.meta.url).href);
const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

test('the tokens are defined: color, background, text', () => {
    truthy(['--color', '--color-bg', '--color-text', '--color-0', '--color-10', '--gap', '--radius'].every(t => token(t)), 'all set');
});

test('text and background differ (readable)', () => {
    const el = fixture('<p style="color:var(--color-text); background:var(--color-bg)">x</p>');
    const s = getComputedStyle(el);
    truthy(s.color !== s.backgroundColor);
});

test('--line-height is valid without a styler', () => {
    const el = fixture('<p style="line-height:var(--line-height, 99px)">x</p>'); // an invalid token takes the fallback
    truthy(getComputedStyle(el).lineHeight !== '99px', `valid (${token('--line-height') || 'invalid'})`);
});

// the red channel of black to white on a gray --color: how light a step is
const steps = (style) => {
    const skin = fixture(`<div u2-skin style="--color:#777; ${style}">${'<i></i>'.repeat(11)}</div>`);
    return [...skin.children].map((el, i) => {
        el.style.color = `color(from var(--color-${i}) srgb r g b)`;
        return parseFloat(getComputedStyle(el).color.match(/srgb ([\d.e-]+)/)[1]);
    });
};
const gray = 0x77 / 255;

test('--color-0 to --color-10 go from the page over --color to the text', () => {
    for (const mode of ['light', 'dark']) {
        const all = steps(`color-scheme:${mode}`), sign = mode === 'light' ? 1 : -1;
        truthy(all.every((v, i) => !i || (all[i - 1] - v) * sign > 0), `${mode}: ${all.map(v => v.toFixed(2))}`);
        near(all[5], gray, .01);
    }
});

test('--color-contrast moves the steps toward white and black, 5 stays', () => {
    const low = steps('color-scheme:light; --color-contrast:1'), high = steps('color-scheme:light; --color-contrast:3');
    truthy([0, 1, 2, 3, 4].every(i => high[i] > low[i]), 'light steps get lighter');
    truthy([6, 7, 8, 9, 10].every(i => high[i] < low[i]), 'dark steps get darker');
    near(high[5], low[5], .001);
});
