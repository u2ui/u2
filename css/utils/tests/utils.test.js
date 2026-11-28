import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../utils.css', import.meta.url).href);

test('.visually-hidden: invisible, but in the accessibility tree (not display:none)', () => {
    const el = fixture('<span class=visually-hidden>for screen readers</span>');
    const s = getComputedStyle(el);
    truthy(s.display !== 'none' && s.visibility !== 'hidden', 'still rendered');
    truthy(el.getBoundingClientRect().width <= 1 && el.getBoundingClientRect().height <= 1, 'takes no space');
});

test('.visually-hidden is still read: it has its text and stays focusable', () => {
    const el = fixture('<a href="#x" class=visually-hidden>Skip to content</a>');
    equal(el.textContent, 'Skip to content');
    el.focus();
    equal(document.activeElement, el);
});

test('.u2-p: padding, no outer margins of the first and last child', () => {
    const el = fixture('<div class=u2-p><p>a</p><p>b</p></div>');
    equal(getComputedStyle(el).paddingTop, '16px');
    equal([getComputedStyle(el.firstElementChild).marginTop, getComputedStyle(el.lastElementChild).marginBottom], ['0px', '0px']);
});

test('.u2-hitBig: a larger hit area than the element', () => {
    const el = fixture('<button class=u2-hitBig style="margin:40px; width:20px; height:20px; padding:0">x</button>');
    const r = el.getBoundingClientRect();
    equal(document.elementFromPoint(r.left - 4, r.top - 4), el, 'a click just beside it hits it');
});
