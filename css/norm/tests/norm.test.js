import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../norm.css', import.meta.url).href);

test('h1 has the same size everywhere, also inside a section', () => {
    const box = fixture('<div><h1>a</h1><section><h1>b</h1></section></div>');
    const [a, b] = box.querySelectorAll('h1');
    equal(getComputedStyle(a).fontSize, getComputedStyle(b).fontSize);
});

test('a popover is hidden until shown', () => {
    const el = fixture('<div popover>p</div>');
    equal(getComputedStyle(el).display, 'none');
});
