import { test, truthy, equal, fixture, until, after, watchConsole } from '../../../u2/tests/harness.js';
import U2Chart from '../chart.js';
customElements.define('u2-chart', U2Chart);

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

/* the engines: each draws a chart (an svg or a canvas) with its library from a CDN; skipped offline */
const ENGINES = {
    'chart.js': 'https://cdn.jsdelivr.net/npm/chart.js@4.6.2/+esm', chartist: 'https://cdn.jsdelivr.net/npm/chartist@1.5.0/dist/index.js',
    echarts: 'https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.esm.min.js', frappe: 'https://cdn.jsdelivr.net/npm/frappe-charts@1.6.2/dist/frappe-charts.min.esm.js',
    billboard: 'https://esm.sh/billboard.js@3.17.2', apexcharts: 'https://esm.sh/apexcharts@3.49.1',
    plotly: 'https://esm.sh/plotly.js-dist-min@3.3.0', nvd3: 'https://cdn.jsdelivr.net/npm/nvd3@1.8.6/build/nv.d3.min.js',
};
// a module is imported here already (the engine then gets it from the module map), so a CDN hiccup skips instead of failing
const script = src => new Promise((resolve, reject) => document.head.append(Object.assign(document.createElement('script'), { src, onload: resolve, onerror: reject })));
const load = url => url.endsWith('.min.js') && !url.includes('esm')
    ? script('https://cdnjs.cloudflare.com/ajax/libs/d3/3.5.17/d3.min.js').then(() => script(url)).then(() => true) // nvd3: d3 v3 first, as the engine does
    : import(url).then(() => true);
const reachable = Object.fromEntries(await Promise.all(Object.entries(ENGINES).map(async ([name, url]) =>
    [name, await Promise.race([load(url), new Promise(r => setTimeout(r, 15000, false))]).catch(() => false)])));

for (const [engine] of Object.entries(ENGINES)) {
    test.skip(!reachable[engine], `engine ${engine}: draws the table as bar, line, pie and doughnut`, async () => {
        const errors = watchConsole('error');
        for (const type of ['bar', 'line', 'pie', 'doughnut']) {
            const el = fixture(`<u2-chart engine="${engine}" type=${type} style="display:block; width:400px; height:300px">${table}</u2-chart>`);
            await until(() => el.shadowRoot.querySelector('svg, canvas') || errors.length, () => `${type} drawn (${el.shadowRoot.innerHTML.slice(0, 200)})`, 20000);
            equal(errors.map(e => e.text), [], `${type}: no error`);
            truthy(el.shadowRoot.querySelector('svg, canvas').getBoundingClientRect().width > 100, `${type}: with a size`);
            el.remove(); // destroy()
        }
    });
}

test.skip(!reachable.nvd3, 'engine nvd3 loads d3 v3 and nvd3 itself when they are not there', async () => {
    const saved = { d3: window.d3, nv: window.nv };
    delete window.d3; delete window.nv;
    after(() => Object.assign(window, saved));
    const el = fixture(`<u2-chart engine=nvd3 type=bar style="display:block; width:400px; height:300px">${table}</u2-chart>`);
    await until(() => el.shadowRoot.querySelector('svg .nv-bar, svg rect'), 'drawn', 7000);
    truthy(window.d3?.version.startsWith('3.') && window.nv, 'both loaded');
});
