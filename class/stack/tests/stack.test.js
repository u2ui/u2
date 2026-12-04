import { test, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../stack.css', import.meta.url).href);

test('vertical stack with default gap, no wrap, children without margin', () => {
    const el = fixture('<div class=u2-stack><p>a</p><p>b</p></div>');
    const s = getComputedStyle(el);
    equal([s.display, s.flexDirection, s.flexWrap, s.rowGap], ['flex', 'column', 'nowrap', '16px']);
    equal(getComputedStyle(el.firstElementChild).marginTop, '0px');
    const [a, b] = el.children;
    near(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom, 16, 'one gap apart', 1);
});

test('--gap inherits globally, --u2-Gap overrides locally without leaking', () => {
    const outer = fixture('<div style="--gap:10px"><div class=u2-stack style="--u2-Gap:4px"><div class=u2-stack><p>a</p></div></div></div>');
    const [mid, inner] = outer.querySelectorAll('.u2-stack');
    equal([getComputedStyle(mid).rowGap, getComputedStyle(inner).rowGap], ['4px', '10px']);
});
