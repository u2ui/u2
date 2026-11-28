import { test, truthy, equal, fixture, until, tick } from '../../../u2/tests/harness.js';
import { getTableColumns } from '../table.js';

const text = cells => cells.map(c => c.textContent.trim());
const body = table => [...table.tBodies[0].rows].map(r => text([...r.cells]).join('|'));

test('columns: cells of a column, taking colspan and rowspan into account', () => {
    const table = fixture(`<table>
        <thead><tr><th>A</th><th colspan=2>B+C</th></tr></thead>
        <tbody>
            <tr><td rowspan=2>a1</td><td>b1</td><td>c1</td></tr>
            <tr><td>b2</td><td>c2</td></tr>
            <tr><td colspan=2>a3+b3</td><td>c3</td></tr>
        </tbody></table>`);
    const columns = getTableColumns(table);
    equal(columns.length, 3);
    equal(text(columns.item(0).cells), ['A', 'a1', 'a3+b3']);
    equal(text(columns.item(1).cells), ['B+C', 'b1', 'b2'], 'a spanning cell belongs to its first column');
    equal(text(columns.item(2).cells), ['c1', 'c2', 'c3']);
    equal(columns.indexOf(table.querySelector('td:not([rowspan])')), 1, 'b1 is in column 1, after the rowspan');
    equal(columns.indexOf(document.body), -1);
    equal(getTableColumns(table), columns, 'one instance per table');
    equal([...columns].map(c => c.index), [0, 1, 2], 'iterable');
});

test('columns: cells by group and the col element', () => {
    const table = fixture(`<table><colgroup><col class=x><col span=2 class=y></colgroup>
        <thead><tr><th>h1<th>h2<th>h3</thead><tbody><tr><td>1<td>2<td>3</tbody><tfoot><tr><td>f1<td>f2<td>f3</tfoot></table>`);
    const columns = getTableColumns(table);
    equal(text(columns.item(1).cellsByGroup(table.tBodies[0])), ['2']);
    equal(text(columns.item(1).cells), ['h2', '2', 'f2'], 'head, body and foot');
    equal(columns.item(0).colElement.className, 'x');
    equal(columns.item(2).colElement.className, 'y', 'span=2 covers two columns');
});

test('u2-table: the column head is the data-title of each cell (for narrow layouts)', () => {
    const el = fixture('<u2-table><table><thead><tr><th>Name<th>Age</thead><tbody><tr><td>Ann<td>30</tbody></table></u2-table>');
    equal([...el.querySelectorAll('tbody td')].map(td => td.dataset.title), ['Name', 'Age']);
});

test('u2-table: the classes of a <col> go to its cells', () => {
    const el = fixture('<u2-table><table><colgroup><col class="num right"></colgroup><tbody><tr><td>1</tbody></table></u2-table>');
    truthy(el.querySelector('td').matches('.num.right'));
});

test('u2-table: sorting by a header with a sort handler, numbers as numbers, then reversed', () => {
    const el = fixture(`<u2-table><table><thead><tr><th><button data-sort-handler>n</button><th>t</thead>
        <tbody><tr><td>10<td>b</tr><tr><td>9<td>c</tr><tr><td data-value=100>hundred<td>a</tr></tbody></table></u2-table>`);
    const th = el.querySelector('th'), button = th.querySelector('button');
    button.click();
    equal(body(el.querySelector('table')), ['9|c', '10|b', 'hundred|a'], 'ascending, data-value counts');
    equal(th.ariaSort, 'ascending');
    button.click();
    equal(body(el.querySelector('table')), ['hundred|a', '10|b', '9|c']);
    equal(th.ariaSort, 'descending');
});

test('u2-table: text is sorted by the locale', () => {
    const el = fixture(`<u2-table><table><thead><tr><th><button data-sort-handler>x</button></thead>
        <tbody><tr><td>Zebra</tr><tr><td>apfel</tr><tr><td>Äpfel</tr></tbody></table></u2-table>`);
    el.querySelector('button').click();
    equal(body(el.querySelector('table')), ['apfel', 'Äpfel', 'Zebra']);
});

test('u2-table check-column: a checkbox per row and one for all', async () => {
    const el = fixture('<u2-table check-column><table><thead><tr><th>x</thead><tbody><tr><td>1</tr><tr><td>2</tr></tbody></table></u2-table>');
    const all = el.querySelector('.summary-checkbox');
    const rows = [...el.querySelectorAll('.row-checkbox')];
    equal(rows.length, 2);
    const input = target => target.dispatchEvent(new Event('input', { bubbles: true }));
    rows[0].checked = true; input(rows[0]);
    truthy(all.indeterminate && !all.checked, 'some: indeterminate');
    rows[1].checked = true; input(rows[1]);
    truthy(all.checked && !all.indeterminate, 'all');
    all.checked = false; input(all);
    truthy(rows.every(r => !r.checked), 'the head unchecks every row');
    await tick();
    equal(el.querySelectorAll('.row-checkbox').length, 2, 'not added again on a later check');
});

test('u2-table foot: data-sum, data-avg, data-count over the body column (first foot row)', async () => {
    const el = fixture(`<u2-table><table><tbody><tr><td>1<td>a<td>4</tr><tr><td>2<td><td>4</tr><tr><td><input value=3><td>c<td>7</tr></tbody>
        <tfoot><tr><td data-sum></td><td data-count></td><td data-avg></td></tr></tfoot></table></u2-table>`);
    const [sum, count, avg] = el.querySelectorAll('tfoot td');
    equal(sum.textContent, '6', 'an empty cell takes the value of its input');
    equal(count.textContent, '2', 'cells with a value');
    equal(avg.textContent, '5');
});

test('u2-table foot: follows changes of the body', async () => {
    const el = fixture('<u2-table><table><tbody><tr><td>1</tr></tbody><tfoot><tr><td data-sum></tfoot></table></u2-table>');
    await tick();
    el.querySelector('tbody').insertAdjacentHTML('beforeend', '<tr><td>41</tr>');
    await until(() => el.querySelector('[data-sum]').textContent === '42');
});

test.todo('u2-table foot: a change in the same task as the creation is not lost', async () => {
    const el = fixture('<u2-table><table><tbody><tr><td>1</tr></tbody><tfoot><tr><td data-sum></tfoot></table></u2-table>');
    el.querySelector('tbody').insertAdjacentHTML('beforeend', '<tr><td>41</tr>'); // the "own changes" flag swallows it
    await until(() => el.querySelector('[data-sum]').textContent === '42');
});

test('u2-table: a table added later is picked up', async () => {
    const el = fixture('<u2-table></u2-table>');
    el.innerHTML = '<table><thead><tr><th>T</thead><tbody><tr><td>x</tbody></table>';
    await until(() => el.querySelector('td').dataset.title === 'T');
});

test('multiselect: shift-click checks the range, column or rectangle', () => {
    const table = fixture(`<u2-table><table aria-multiselectable=true><tbody>
        ${[1, 2, 3, 4].map(() => '<tr><td><input type=checkbox><td><input type=checkbox></tr>').join('')}</tbody></table></u2-table>`).querySelector('table');
    const box = (r, c) => table.rows[r].cells[c].firstElementChild;
    const click = (el, shiftKey = false) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey })); // toggles it, as a real click
    const state = () => [...table.rows].map(r => [...r.cells].map(c => c.firstElementChild.checked ? 1 : 0).join('')).join(' ');
    click(box(0, 0));
    click(box(2, 1), true);
    equal(state(), '11 11 11 00', 'rectangle (scope any)');
    table.dataset.selectScope = 'column';
    click(box(3, 0));
    click(box(1, 1), true);
    equal(state(), '11 11 11 11', 'only the column of the clicked box, rows 1-3');
    table.dataset.selectScope = 'row';
    for (const r of table.rows) for (const c of r.cells) c.firstElementChild.checked = false;
    click(box(1, 0));
    click(box(2, 0), true);
    equal(state(), '00 11 11 00', 'whole rows');
});
