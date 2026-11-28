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
