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

test('-Flex: rows wrap their cells when narrow', () => {
    const el = fixture('<div class="u2-table -Flex" style="width:300px"><div><div><span style="display:block">a cell</span><span>b</span><span>c</span></div></div></div>');
    const row = el.firstElementChild.firstElementChild;
    equal([getComputedStyle(el).display, getComputedStyle(row).display, getComputedStyle(row).flexWrap], ['block', 'flex', 'wrap']);
    const [a, , c] = row.children;
    truthy(c.getBoundingClientRect().top > a.getBoundingClientRect().top, 'the third goes to the next line (11em each)');
});

test('-Fields: the controls fill their cell, the first column has its width', () => {
    const el = fixture('<div class="u2-table -Fields -Flex" style="width:600px; --col-1-width:100px"><div><label><span>Name</span><span><input></span></label></div></div>');
    const [label, cell] = el.querySelector('label').children;
    near(cell.querySelector('input').getBoundingClientRect().width, cell.getBoundingClientRect().width - parseFloat(getComputedStyle(cell).paddingLeft) * 2, 'input full width', 1);
    equal(getComputedStyle(label).flexBasis, '100px');
});

test('-NoSideGaps: no padding at the outer sides', () => {
    const el = fixture('<div class="u2-table -NoSideGaps"><div><div><span>a</span><span>b</span></div></div></div>');
    const [a, b] = el.querySelectorAll('span');
    equal([getComputedStyle(a).paddingLeft, getComputedStyle(b).paddingRight], ['0px', '0px']);
    truthy(parseFloat(getComputedStyle(a).paddingRight) > 0, 'between them still');
});

test('-Sticky: head and foot stay in view, with an opaque background', () => {
    const table = fixture('<table class="u2-table -Sticky" style="--color-bg:rgb(1, 2, 3)"><thead><tr><th>h</thead><tbody><tr><td>b</tbody><tfoot><tr><td>f</tfoot></table>');
    equal([getComputedStyle(table.tHead).position, getComputedStyle(table.tHead).top, getComputedStyle(table.tFoot).bottom], ['sticky', '0px', '0px']);
    equal(getComputedStyle(table.tHead).backgroundColor, 'rgb(1, 2, 3)');
});

test('hidden is hidden, the table displays notwithstanding (until-found stays findable)', () => {
    const el = fixture('<div class=u2-table><div><div hidden><span>x</span></div><div hidden=until-found><span>y</span></div></div></div>');
    const [hidden, findable] = el.firstElementChild.children;
    equal(getComputedStyle(hidden).display, 'none');
    truthy(getComputedStyle(findable).display !== 'none' || getComputedStyle(findable).contentVisibility === 'hidden', 'until-found is not display:none');
});
