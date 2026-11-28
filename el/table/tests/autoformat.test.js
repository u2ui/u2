import { test, truthy, equal, fixture } from '../../../u2/tests/harness.js';
import { autoFormatTable } from '../ext/autoFormatTable.js';

/** A table with one column per array: [header, ...values]; formatted, returns its body cells per column. */
function format(...columns) {
    const table = fixture('<table><thead><tr></tr></thead><tbody></tbody></table>');
    for (const [head] of columns) table.tHead.rows[0].append(Object.assign(document.createElement('th'), { textContent: head }));
    for (let r = 1; r < columns[0].length; r++) { // as text: values are data, not markup
        const tr = table.tBodies[0].insertRow();
        for (const column of columns) tr.insertCell().textContent = column[r];
    }
    autoFormatTable(table);
    return columns.map((_, i) => [...table.tBodies[0].rows].map(row => row.cells[i]));
}
const texts = cells => cells.map(c => c.textContent);

test('numbers: right class, decimals normalized', () => {
    const [cells] = format(['n', '1', '2.5', '3.25']);
    truthy(cells.every(c => c.classList.contains('auto-numeric')));
    equal(texts(cells), ['1.00', '2.50', '3.25']);
});

test('currency and percentages are recognized', () => {
    const [money, percent] = format(['price', '€ 12', 'CHF 3.50'], ['share', '10%', '2.5%']);
    truthy(money.every(c => c.classList.contains('auto-currency')));
    truthy(percent.every(c => c.classList.contains('auto-percentage')));
});

test('booleans become symbols', () => {
    const [cells] = format(['ok', 'yes', 'no', 'Ja']);
    equal(texts(cells), ['🟢', '⚪', '🟢']);
});

test('emails and urls; a url becomes a link, its text stays text', () => {
    const [mail, url] = format(['mail', 'a@b.ch', 'x@y.org'], ['url', 'https://example.com/a', 'https://example.com/"><img src=x onerror=alert(1)>']);
    truthy(mail.every(c => c.classList.contains('auto-email')));
    const links = url.map(c => c.querySelector('a'));
    equal(links[0].href, 'https://example.com/a');
    equal(links[1].textContent, 'https://example.com/"><img src=x onerror=alert(1)>', 'no markup injected');
    truthy(!url[1].querySelector('img'));
});

test('a mixed column is left alone', () => {
    const [cells] = format(['mixed', '1', 'two', '3']);
    truthy(!cells.some(c => c.className));
    equal(texts(cells), ['1', 'two', '3']);
});

test('headers become sortable', () => {
    const table = fixture('<table><thead><tr><th>a</thead><tbody><tr><td>1</tbody></table>');
    autoFormatTable(table);
    truthy(table.querySelector('th').hasAttribute('data-sort-handler'));
});

test('long text and long headers', () => {
    const [cells] = format(['A header that is quite a bit longer', 'x', 'y'], ['b', 'a'.repeat(60), 'short']);
    const table = cells[0].closest('table');
    truthy(table.querySelector('th').classList.contains('auto-vertical'), 'a long header over short content is written vertically');
    truthy(table.rows[1].cells[1].classList.contains('auto-long-text'));
});

test.todo('sorting uses the value autoformat derived (data-sort vs data-value)', async () => {
    const [cells] = format(['date', '2024-03-01', '2023-12-24']);
    const table = cells[0].closest('table');
    equal(cells.map(c => c.getAttribute('data-value')).every(Boolean), true, 'the sort listener reads data-value');
});
