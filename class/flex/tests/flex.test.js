import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../flex.css', import.meta.url).href);

test('wrapping flex with a gap, children without margin', () => {
    const el = fixture('<div class=u2-flex><p>a</p><p>b</p></div>');
    const s = getComputedStyle(el);
    equal([s.display, s.flexWrap, s.columnGap, s.rowGap], ['flex', 'wrap', '16px', '16px']);
    equal(getComputedStyle(el.firstElementChild).marginTop, '0px');
});

test('--u2-Gap, -Between, -Col', () => {
    const el = fixture('<div class="u2-flex -Between -Col" style="--u2-Gap:5px"><p>a</p></div>');
    const s = getComputedStyle(el);
    equal([s.columnGap, s.justifyContent, s.flexDirection], ['5px', 'space-between', 'column']);
});

test('the gaps: one for both, or each on its own', () => {
    const s = getComputedStyle(fixture('<div class=u2-flex style="--u2-Gap:4px; --u2-Col-gap:9px"><p>a</p></div>'));
    equal([s.columnGap, s.rowGap], ['9px', '4px']);
});

test('items wrap onto the next line', () => {
    const el = fixture('<div class=u2-flex style="width:200px"><p style="width:150px">a</p><p style="width:150px">b</p></div>');
    const [a, b] = el.children;
    near(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom, 16, 'below, one gap apart', 1);
});
