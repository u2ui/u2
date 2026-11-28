import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../table.css', import.meta.url).href);

test('any markup as a table: groups, rows, cells, full width', () => {
    const el = fixture('<div class=u2-table style="width:400px"><div><div><span>a</span><span>b</span></div><div><span>c</span><span>d</span></div></div></div>');
    const [a, b] = el.querySelectorAll('span');
    equal([getComputedStyle(el).display, getComputedStyle(a).display], ['table', 'table-cell']);
    near(a.getBoundingClientRect().top, b.getBoundingClientRect().top, 'cells of a row side by side', 1);
    near(el.querySelectorAll('span')[2].getBoundingClientRect().left, a.getBoundingClientRect().left, 'columns aligned', 1);
});

test('the gap is the padding of the cells', () => {
    const cell = fixture('<div class=u2-table style="--u2-Gap:10px"><div><div><span>a</span></div></div></div>').querySelector('span');
    equal(getComputedStyle(cell).paddingLeft, '5px');
});
