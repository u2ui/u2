import { test, truthy, equal, fixture, until, frame } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import { importCss } from '../../../u2/utils.js';
import U2Pagination from '../pagination.js';
customElements.define('u2-pagination', U2Pagination);
await importCss(new URL('../pagination.css', import.meta.url).href);

/** The items as text: page numbers, … for a cut, < and > for the arrows (- when disabled). */
const items = el => [...el.querySelectorAll('li')].map(li => {
    const a = li.querySelector('a');
    if (!a) return li.textContent;
    if (a.rel) return (a.rel === 'prev' ? '<' : '>') + (a.ariaDisabled ? '-' : '');
    return a.ariaCurrent ? `[${a.textContent}]` : a.textContent;
}).join(' ');
const pagination = async (attrs, width = 1000) => {
    const el = fixture(`<u2-pagination ${attrs} style="width:${width}px" href="#p{page}" lang=en></u2-pagination>`);
    await frame(); await frame();
    return el;
};

test('all pages when they fit, arrows around, the current one marked', async () => {
    const el = await pagination('total=5 current=2');
    equal(items(el), '< 1 [2] 3 4 5 >');
    const current = el.querySelector('[aria-current]');
    equal([current.ariaCurrent, current.getAttribute('href')], ['page', '#p2']);
});

test('at the ends an arrow is disabled, not removed', async () => {
    equal(items(await pagination('total=3 current=1')), '<- [1] 2 3 >');
    const el = await pagination('total=3 current=3');
    equal(items(el), '< 1 2 [3] >-');
    const off = el.querySelector('a[rel=next]');
    truthy(!off.hasAttribute('href') && off.role === 'link', 'still announced as a link');
});

test('narrow: first, last and a window around the current page, cuts in between', async () => {
    const el = await pagination('total=50 current=25', 400);
    const shown = items(el);
    truthy(/^< 1 … .*\[25\].* … 50 >$/.test(shown), shown);
    truthy(shown.split(' ').length <= 400 / 30, 'no more than fit');
});

test('near the start or end only one cut', async () => {
    const start = items(await pagination('total=50 current=2', 400));
    truthy(/^< 1 \[2\] 3 (.* )?… 50 >$/.test(start), start);
    const end = items(await pagination('total=50 current=49', 400));
    truthy(/^< 1 …( .*)? 48 \[49\] 50 >$/.test(end), end);
});

test('renders anew when its width allows another number', async () => {
    const el = await pagination('total=50 current=25', 400);
    const before = el.querySelectorAll('li').length;
    el.style.width = '1500px';
    await until(() => el.querySelectorAll('li').length > before, 'more pages shown');
});

test('labels in the language of the element', async () => {
    const el = fixture('<div lang=de><u2-pagination total=3 current=2 href="#p{page}"></u2-pagination></div>').firstElementChild;
    await frame();
    equal(el.querySelector('nav').ariaLabel, 'Seitennavigation');
    equal(el.querySelector('a[rel=prev]').ariaLabel, 'Vorherige Seite');
    equal(el.querySelector('a[aria-current]').ariaLabel, 'Seite 2');
});

test('u2-pagination-change: cancelable, with the page and the previous one', async () => {
    const el = await pagination('total=5 current=2');
    const got = [];
    el.addEventListener('u2-pagination-change', e => { got.push([e.detail.page, e.detail.previous]); e.preventDefault(); });
    const link = el.querySelector('a[data-page="4"]');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    equal(got, [[4, 2]]);
    truthy(click.defaultPrevented, 'prevented: no navigation');
});

test('current follows the attribute, out of range is clamped', async () => {
    const el = await pagination('total=5 current=2');
    el.setAttribute('current', '9');
    equal(el.current, 5);
    equal(el.querySelector('[aria-current]').textContent, '5');
});

test('without current: the page whose url is this one', async () => {
    const page = location.search;
    const el = fixture(`<u2-pagination total=3 href="${location.pathname}${page}&p={page}" lang=en></u2-pagination>`);
    equal(el.current, 1, 'none matches: 1');
    history.replaceState(null, '', location.pathname + page + '&p=2');
    try { equal(el.current, 2); } finally { history.replaceState(null, '', location.pathname + page); }
});

test('{page} also url-encoded', async () => {
    const el = fixture('<u2-pagination total=3 current=1 href="?x=%7Bpage%7D" lang=en></u2-pagination>');
    await frame();
    equal(el.querySelector('a[data-page="2"]').getAttribute('href'), '?x=2');
});

test('the focus stays on the same link while it renders anew', async () => {
    const el = await pagination('total=5 current=2');
    const next = el.querySelector('a[rel=next]');
    next.focus();
    el.setAttribute('current', '3');
    equal(document.activeElement, el.querySelector('a[rel=next]'));
});

test('buttons: the focus stays on the arrow, at the end on the current page', async () => {
    const el = fixture('<u2-pagination total=5 current=3 style="width:1000px" lang=en></u2-pagination>');
    await frame(); await frame();
    el.querySelector('li:last-child > button').focus();
    el.setAttribute('current', '4');
    equal(document.activeElement, el.querySelector('li:last-child > button'));
    el.setAttribute('current', '5');
    equal(document.activeElement, el.querySelector('[aria-current]'));
});

test('accessible, wide and narrow (with cuts)', async () => {
    accessible(await pagination('total=5 current=1'));
    accessible(await pagination('total=50 current=25', 400));
});

test('defaults: no href (buttons), total 1', async () => {
    const el = fixture('<u2-pagination lang=en></u2-pagination>');
    await frame();
    equal([el.href, el.total, el.current], [null, 1, 1]);
    equal(el.querySelector('[aria-current]').tagName, 'BUTTON');
});

test('a click beside the links announces nothing', async () => {
    const el = await pagination('total=5 current=2');
    let fired = 0;
    el.addEventListener('u2-pagination-change', () => fired++);
    el.querySelector('nav').click();
    equal(fired, 0);
});

test('fewer pages: surplus items go, a focused number keeps the focus', async () => {
    const el = await pagination('total=9 current=4');
    el.querySelector('a[data-page="3"]').focus();
    el.setAttribute('total', '3');
    equal(items(el), '< 1 2 [3] >-');
    equal(document.activeElement, el.querySelector('a[data-page="3"]:not([rel])'));
    el.setAttribute('total', '2');
    equal(document.activeElement, el.querySelector('[aria-current]'), 'its page is gone: the current one');
});

test('an unknown language: English; no is Norwegian Bokmål', async () => {
    const root = fixture('<div lang=xx><u2-pagination total=2></u2-pagination></div><div lang=no><u2-pagination total=2></u2-pagination></div>').parentNode;
    await frame();
    const [xx, no] = root.querySelectorAll('nav');
    equal(xx.ariaLabel, 'Pagination');
    truthy(no.ariaLabel && no.ariaLabel !== 'Pagination', no.ariaLabel);
});

test('without href: buttons, the arrows at the ends disabled', async () => {
    const el = fixture('<u2-pagination total=3 current=1 style="width:1000px" lang=en></u2-pagination>');
    await frame(); await frame();
    equal([...el.querySelectorAll('li > *')].map(b => b.tagName), ['BUTTON', 'BUTTON', 'BUTTON', 'BUTTON', 'BUTTON']);
    truthy(el.querySelector('li:first-child > button').disabled && !el.querySelector('li:last-child > button').disabled, 'prev off, next on');
    equal(el.current, 1);
    const got = [];
    el.addEventListener('u2-pagination-change', e => got.push(e.detail.page));
    el.querySelector('button[data-page="3"]').click();
    equal(got, [3]);
    el.setAttribute('href', '#p{page}');
    equal(el.querySelector('[aria-current]').tagName, 'A');
});

test('fits without overflow: the items as wide as the last page, whichever show', async () => {
    for (const width of [301, 333, 397, 452, 517, 603]) {
        const el = fixture(`<u2-pagination total=2503 current=40 style="width:${width}px; font-size:15.3px" lang=en></u2-pagination>`);
        await frame(); await frame();
        const ul = el.querySelector('ul').getBoundingClientRect().width;
        truthy(ul <= el.getBoundingClientRect().width, `width ${width}: list ${ul} wider than the element`);
    }
});
