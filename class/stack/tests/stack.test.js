import { test, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await Promise.all([
    importCss(new URL('../stack.css', import.meta.url).href),
    importCss(new URL('../../width/width.css', import.meta.url).href),
    importCss(new URL('../../flex/flex.css', import.meta.url).href),
    importCss(new URL('../../card/card.css', import.meta.url).href),
]);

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

test('combined with u2-width: child keeps auto centering (zero-specificity margin reset)', () => {
    const el = fixture('<div class=u2-stack style="width:600px"><div class=u2-width style="--width:200px">centered</div></div>');
    const child = el.firstElementChild;
    const parentRect = el.getBoundingClientRect();
    const childRect = child.getBoundingClientRect();
    near(childRect.left - parentRect.left, parentRect.right - childRect.right, 'horizontally centered', 1);
});

test('combined with u2-flex and u2-card: shared --gap, independent local --u2-Gap', () => {
    const root = fixture(`
        <div class=u2-stack style="--gap:12px">
            <div class=u2-flex style="--u2-Gap:6px"><span>a</span><span>b</span></div>
            <div class=u2-card><div>card body</div></div>
        </div>
    `);
    const flex = root.querySelector('.u2-flex');
    const cardBody = root.querySelector('.u2-card > div');
    equal([getComputedStyle(root).rowGap, getComputedStyle(flex).columnGap, getComputedStyle(cardBody).paddingTop], ['12px', '6px', '12px']);
});
