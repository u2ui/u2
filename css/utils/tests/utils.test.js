import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../utils.css', import.meta.url).href);

test('.visually-hidden: invisible, but in the accessibility tree (not display:none)', () => {
    const el = fixture('<span class=visually-hidden>for screen readers</span>');
    const s = getComputedStyle(el);
    truthy(s.display !== 'none' && s.visibility !== 'hidden', 'still rendered');
    truthy(el.getBoundingClientRect().width <= 1 && el.getBoundingClientRect().height <= 1, 'takes no space');
});
