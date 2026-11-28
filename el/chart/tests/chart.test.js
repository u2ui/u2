import { test, truthy, equal, fixture, until, after, watchConsole } from '../../../u2/tests/harness.js';
import '../chart.js';

const ENGINE = 'engine="../tests/probe-engine"';
/** The data the engine got for this chart, once it rendered. */
const rendered = el => until(() => globalThis.u2ChartProbe?.findLast(c => el.shadowRoot.contains(c.container)), 'rendered');
after(() => globalThis.u2ChartProbe = []);
const table = `<table><thead><tr><th></th><th>2023</th><th>2024</th></tr></thead>
    <tbody><tr><th>Apples</th><td>3</td><td>5</td></tr><tr><th>Pears</th><td>1</td><td>2.5</td></tr></tbody></table>`;

test('a table: row headers, column headers and the numbers', async () => {
    const { data } = await rendered(fixture(`<u2-chart ${ENGINE}>${table}</u2-chart>`));
    equal(data, { rows: ['Apples', 'Pears'], cols: ['2023', '2024'], data: [[3, 5], [1, 2.5]] });
});

test('a table without thead and without row headers', async () => {
    const { data } = await rendered(fixture(`<u2-chart ${ENGINE}><table><tbody><tr><td>1</td><td>2</td></tr><tr><td>3</td><td>4</td></tr></tbody></table></u2-chart>`));
    equal(data, { rows: ['Row 1', 'Row 2'], cols: ['Col 1', 'Col 2'], data: [[1, 2], [3, 4]] });
});

test('a definition list: one series', async () => {
    const { data } = await rendered(fixture(`<u2-chart ${ENGINE}><dl><dt>a</dt><dd>1</dd><dt>b</dt><dd>2</dd></dl></u2-chart>`));
    equal(data, { rows: ['a', 'b'], cols: [''], data: [[1], [2]] });
});

test('for: the table may be elsewhere, and come later', async () => {
    const el = fixture(`<u2-chart ${ENGINE} for=chart-data></u2-chart>`);
    fixture(table.replace('<table>', '<table id=chart-data>'));
    const { data } = await rendered(el);
    equal(data.rows, ['Apples', 'Pears']);
});

test('flip-axis: rows and columns swapped', async () => {
    const { data } = await rendered(fixture(`<u2-chart ${ENGINE} flip-axis>${table}</u2-chart>`));
    equal(data, { rows: ['2023', '2024'], cols: ['Apples', 'Pears'], data: [[3, 1], [5, 2.5]] });
});

test('type, axis-labels and grid become engine options', async () => {
    const { config } = await rendered(fixture(`<u2-chart ${ENGINE} type=bar axis-labels=false grid=false>${table}</u2-chart>`));
    equal(config.type, 'bar');
    equal([config.options.scales.x.ticks.display, config.options.scales.y.grid.display, config.options.scales.x.border.display], [false, false, false]);
    equal(config.options.scales.y.beginAtZero, true);
});

test('line is the default type, a pie has no scales', async () => {
    equal((await rendered(fixture(`<u2-chart ${ENGINE}>${table}</u2-chart>`))).config.type, 'line');
    equal((await rendered(fixture(`<u2-chart ${ENGINE} type=pie>${table}</u2-chart>`))).config.options.scales, undefined);
});

test('colors from the theme hue, one per series', async () => {
    const { config } = await rendered(fixture(`<u2-chart ${ENGINE} style="--hsl-h:100; --hsl-s:40%; --hsl-l:30%">${table}</u2-chart>`));
    equal([config.getColor(0), config.getColor(1)], ['hsl(100, 40%, 30%)', 'hsl(130, 40%, 30%)']);
});

test('an attribute change renders anew and destroys the old chart, once per frame', async () => {
    const el = fixture(`<u2-chart ${ENGINE}>${table}</u2-chart>`);
    const first = await rendered(el);
    el.setAttribute('type', 'bar');
    el.setAttribute('grid', 'false');
    await until(() => globalThis.u2ChartProbe.length === 2, 'rendered again');
    truthy(first.destroyed, 'the old one is gone');
    await new Promise(r => setTimeout(r, 50));
    equal(globalThis.u2ChartProbe.length, 2, 'both changes in one build');
});

test('disconnected: the chart is destroyed', async () => {
    const el = fixture(`<u2-chart ${ENGINE}>${table}</u2-chart>`);
    const call = await rendered(el);
    el.remove();
    truthy(call.destroyed);
});

test('no data: reported, nothing rendered', async () => {
    const calls = watchConsole('error');
    fixture(`<u2-chart ${ENGINE}></u2-chart>`);
    await until(() => calls.some(c => c.text.includes('No data')));
});
