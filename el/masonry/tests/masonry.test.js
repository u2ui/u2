import { test, truthy, equal, near, fixture, until } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
import '../masonry.js';
await importCss(new URL('../masonry.css', import.meta.url).href);

const heights = [100, 50, 80, 30, 60];
const markup = (width, style = '') => `<u2-masonry style="width:${width}px; --u2-Items-width:100px; --u2-Gap:10px; ${style}">${
    heights.map((h, i) => `<div style="height:${h}px">${i}</div>`).join('')}</u2-masonry>`;
const boxes = el => [...el.children].map(c => { const r = c.getBoundingClientRect(), p = el.getBoundingClientRect(); return { x: r.left - p.left, y: r.top - p.top, w: r.width }; });

test('as many columns as fit, each item into the shortest column', async () => {
    const el = fixture(markup(320)); // (320 + 10) / (100 + 10) = 3 columns
    await until(() => el.children[4].style.top, 'laid out');
    const b = boxes(el);
    near(b[0].w, (320 - 20) / 3, 'column width', 1);
    equal(b.slice(0, 3).map(x => Math.round(x.y)), [0, 0, 0], 'first row');
    equal(Math.round(b[3].x), Math.round(b[1].x), 'the 4th goes under the shortest (50px)');
    near(b[3].y, 60, 'below it plus the gap', 1);
    equal(Math.round(b[4].x), Math.round(b[3].x === b[1].x ? b[2].x : b[1].x), 'the 5th into the next shortest');
});

test('the container gets the height of the longest column', async () => {
    const el = fixture(markup(320));
    await until(() => el.style.height);
    const tallest = Math.max(...[...el.children].map(c => c.offsetTop + c.offsetHeight));
    near(parseFloat(el.style.height), tallest, 'height', 1);
});

test('narrower: fewer columns', async () => {
    const el = fixture(markup(320));
    await until(() => el.style.height);
    el.style.width = '150px';
    await until(() => Math.round(boxes(el)[1].x) === 0, 'one column');
});

test('hidden items are skipped', async () => {
    const el = fixture(markup(320));
    el.children[1].style.display = 'none';
    el.style.width = '321px'; // relayout
    await until(() => Math.round(boxes(el)[3].y) === 0 && Math.round(boxes(el)[3].x) > 0, 'the 4th moves up into the free column');
});

test('without the script (or before it) a css grid shows the items', () => {
    equal(getComputedStyle(fixture('<u2-masonry></u2-masonry>')).display, 'grid');
});
