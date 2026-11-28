import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../grid.css', import.meta.url).href);
const columns = el => getComputedStyle(el).gridTemplateColumns.split(' ').length;

test('as many columns of --u2-Items-width as fit', () => {
    const el = fixture('<div class=u2-grid style="width:500px; --u2-Items-width:100px; --u2-Gap:0px"><p>a</p><p>b</p></div>');
    equal(columns(el), 5);
});

test('narrower than one item: one column, not an overflow', () => {
    const el = fixture('<div class=u2-grid style="width:80px; --u2-Items-width:100px"><p>a</p></div>');
    equal(columns(el), 1);
    truthy(el.scrollWidth <= 80);
});

test('a table as a grid of its cells', () => {
    const table = fixture('<table class=u2-grid style="width:400px; --u2-Items-width:100px"><tbody><tr><td>a</td></tr><tr><td>b</td></tr></tbody></table>');
    equal(getComputedStyle(table).display, 'grid');
    const [a, b] = table.querySelectorAll('tr');
    near(a.getBoundingClientRect().top, b.getBoundingClientRect().top, 'rows side by side', 1);
});
