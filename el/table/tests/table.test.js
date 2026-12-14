import { test, truthy, equal, fixture, until, tick, user } from '../../../u2/tests/harness.js';
import { accessible, todoName } from '../../../u2/tests/a11y.js';
import U2Table, { getTableColumns } from '../table.js';
customElements.define('u2-table', U2Table);
import { autoFormatTable } from '../ext/autoFormatTable.js';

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

test('u2-table foot: sum and average skip empty and text cells', async () => {
    const el = fixture(`<u2-table><table><tbody><tr><td>1<td>2</tr><tr><td>x<td></tr><tr><td>3<td>4</tr></tbody>
        <tfoot><tr><td data-sum></td><td data-avg></td></tr></tfoot></table></u2-table>`);
    const [sum, avg] = el.querySelectorAll('tfoot td');
    equal([sum.textContent, avg.textContent], ['4', '3']);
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


/* autoformat (ext/autoFormatTable.js) */

/** A table with one column per array: [header, ...values]; formatted, returns its body cells per column. */
function autoformat(...columns) {
    const table = fixture('<table><thead><tr></tr></thead><tbody></tbody></table>');
    for (const [head] of columns) table.tHead.rows[0].append(Object.assign(document.createElement('th'), { textContent: head }));
    for (let r = 1; r < columns[0].length; r++) { // as text: values are data, not markup
        const tr = table.tBodies[0].insertRow();
        for (const column of columns) tr.insertCell().textContent = column[r];
    }
    autoFormatTable(table);
    return columns.map((_, i) => [...table.tBodies[0].rows].map(row => row.cells[i]));
}
const textsOf = cells => cells.map(c => c.textContent);

test('autoformat: numbers: right class, decimals normalized', () => {
    const [cells] = autoformat(['n', '1', '2.5', '3.25']);
    truthy(cells.every(c => c.classList.contains('auto-numeric')));
    equal(textsOf(cells), ['1.00', '2.50', '3.25']);
});

test('autoformat: currency and percentages are recognized', () => {
    const [money, percent] = autoformat(['price', '€ 12', 'CHF 3.50'], ['share', '10%', '2.5%']);
    truthy(money.every(c => c.classList.contains('auto-currency')));
    truthy(percent.every(c => c.classList.contains('auto-percentage')));
});

test('autoformat: booleans become symbols', () => {
    const [cells] = autoformat(['ok', 'yes', 'no', 'Ja']);
    equal(textsOf(cells), ['🟢', '⚪', '🟢']);
});

test('autoformat: emails and urls; a url becomes a link, its text stays text', () => {
    const [mail, url] = autoformat(['mail', 'a@b.ch', 'x@y.org'], ['url', 'https://example.com/a', 'https://example.com/"><img src=x onerror=alert(1)>']);
    truthy(mail.every(c => c.classList.contains('auto-email')));
    const links = url.map(c => c.querySelector('a'));
    equal(links[0].href, 'https://example.com/a');
    equal(links[1].textContent, 'https://example.com/"><img src=x onerror=alert(1)>', 'no markup injected');
    truthy(!url[1].querySelector('img'));
});

test('autoformat: a mixed column is left alone', () => {
    const [cells] = autoformat(['mixed', '1', 'two', '3']);
    truthy(!cells.some(c => c.className));
    equal(textsOf(cells), ['1', 'two', '3']);
});

test('autoformat: headers become sortable', () => {
    const table = fixture('<table><thead><tr><th>a</thead><tbody><tr><td>1</tbody></table>');
    autoFormatTable(table);
    truthy(table.querySelector('th').hasAttribute('data-sort-handler'));
});

test('autoformat: long text and long headers', () => {
    const [cells] = autoformat(['A header that is quite a bit longer', 'x', 'y'], ['b', 'a'.repeat(60), 'short']);
    const table = cells[0].closest('table');
    truthy(table.querySelector('th').classList.contains('auto-vertical'), 'a long header over short content is written vertically');
    truthy(table.rows[1].cells[1].classList.contains('auto-long-text'));
});

test.todo('autoformat: sorting uses the value autoformat derived (data-sort vs data-value)', async () => {
    const [cells] = autoformat(['date', '2024-03-01', '2023-12-24']);
    const table = cells[0].closest('table');
    equal(cells.map(c => c.getAttribute('data-value')).every(Boolean), true, 'the sort listener reads data-value');
});

test('accessible: check-column, sortable headers, a foot', async () => {
    const el = fixture(`<u2-table check-column><table><thead><tr><th><button data-sort-handler>n</button></thead>
        <tbody><tr><td>1</tr><tr><td>2</tr></tbody></table></u2-table>`);
    el.querySelector('button').click();
    accessible(el, { ignore: ['name'] });
});

todoName('accessible: the checkboxes of check-column have a name (select row / select all)', () => {
    accessible(fixture('<u2-table check-column><table><thead><tr><th>x</thead><tbody><tr><td>1</tr></tbody></table></u2-table>'));
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'real: shift-click selects the range of checkboxes', async () => {
    const table = fixture(`<u2-table><table aria-multiselectable=true><tbody>${'<tr><td><input type=checkbox></tr>'.repeat(5)}</tbody></table></u2-table>`).querySelector('table');
    const boxes = [...table.querySelectorAll('input')];
    await user.click(boxes[0]);
    await user.click(boxes[3], { shift: true });
    equal(boxes.map(b => b.checked ? 1 : 0).join(''), '11110');
});

test('drag-column: a handle per body row, the body is a dropzone, a column for it', async () => {
    const el = fixture('<u2-table drag-column><table><colgroup><col></colgroup><thead><tr><th>h</thead><tbody><tr><td>1</tr><tr><td>2</tr></tbody></table></u2-table>');
    const table = el.querySelector('table');
    truthy(table.tBodies[0].hasAttribute('u2-dropzone'), 'the body takes its rows');
    equal([...table.tBodies[0].rows].map(r => r.cells[0].hasAttribute('u2-draghandle')), [true, true]);
    equal(table.tHead.rows[0].cells.length, 2, 'an empty head cell above the handles');
    equal(table.querySelectorAll('col').length, 2, 'a col for it');
    await tick();
    equal(table.querySelectorAll('[u2-draghandle]').length, 2, 'not added again');
});

test('the autoformat attribute formats the table', async () => {
    const el = fixture('<u2-table autoformat><table><thead><tr><th>n</thead><tbody><tr><td>1</tr><tr><td>2.5</tr></tbody></table></u2-table>');
    await until(() => el.querySelector('td.auto-numeric'), 'formatted');
    equal(el.querySelector('td').textContent, '1.0');
});
