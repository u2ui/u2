import { test, truthy, equal, fixture, until, after, tick } from '../../../u2/tests/harness.js';
import '../url-change-event.js';

// navigator replaces the body of its page: it runs in a frame with two small pages
const PAGES = new URL('pages/', import.meta.url);
async function frame(search = '') {
    const iframe = fixture('<iframe style="width:600px;height:300px"></iframe>');
    iframe.src = new URL('page-a.html' + search, PAGES);
    await until(() => iframe.contentDocument?.querySelector('#to-other') && iframe.contentWindow.history.state?.url, 'navigator ready', 4000);
    const win = iframe.contentWindow;
    win.u2Marker = 'same window'; // gone after a real page load
    return win;
}
const click = (win, id, init = {}) => {
    const e = new win.MouseEvent('click', { bubbles: true, cancelable: true, ...init });
    win.document.getElementById(id).dispatchEvent(e);
    return e;
};

test('an internal link: the page changes without a reload', async () => {
    const win = await frame();
    click(win, 'to-other');
    await until(() => win.document.querySelector('h1')?.textContent === 'Page b', 'page b shown', 4000);
    equal(win.document.title, 'page b');
    truthy(win.location.pathname.endsWith('page-b.html'), 'the url follows');
    equal(win.u2Marker, 'same window', 'no reload');
});

test('back: the previous page again', async () => {
    const win = await frame();
    click(win, 'to-other');
    await until(() => win.document.querySelector('h1')?.textContent === 'Page b', 'b', 4000);
    win.history.back();
    await until(() => win.document.querySelector('h1')?.textContent === 'Page a', 'back to a', 4000);
    equal(win.u2Marker, 'same window');
});

test('links it leaves alone: hash, other origin, target, modifier keys', async () => {
    const win = await frame();
    // whether navigator took it, read after it and before the browser follows the link: the test page must not leave or open tabs
    const taken = (id, init) => new Promise(resolve => {
        win.addEventListener('click', e => { resolve(e.defaultPrevented); e.preventDefault(); }, { once: true });
        click(win, id, init);
    });
    truthy(!await taken('hash'), 'a hash link');
    truthy(!await taken('external'), 'another origin');
    truthy(!await taken('blank'), 'target=_blank');
    truthy(!await taken('to-other', { ctrlKey: true }), 'ctrl-click');
});

test('in idle time the internal links are prefetched into the cache', async () => {
    await (await caches.open('router-cache-v1')).delete(new URL('page-b.html', PAGES).href); // not yet seen
    const win = await frame();
    win.dispatchEvent(new win.Event('scroll')); // activity, then idle
    const cache = await caches.open('router-cache-v1');
    await until(async () => (await cache.keys()).some(r => r.url.endsWith('page-b.html')), 'page b prefetched', 5000);
    const missing = (await cache.keys()).some(r => r.url.endsWith('missing.html'));
    truthy(!missing, 'a page that fails is not cached');
    const external = (await cache.keys()).some(r => !r.url.startsWith(location.origin));
    truthy(!external, 'nothing of other origins');
});

test('the cached page carries its time, so it expires', async () => {
    const cache = await caches.open('router-cache-v1');
    const res = await until(async () => (await cache.keys()).length && cache.match((await cache.keys())[0]), 'an entry', 5000);
    truthy(Number(res.headers.get('X-Cached-Time')) > Date.now() - 600000, 'with X-Cached-Time');
});

test('a page that cannot be loaded: an ordinary navigation', async () => {
    const win = await frame();
    const iframe = [...document.querySelectorAll('iframe')].find(f => f.contentWindow === win);
    click(win, 'missing');
    await until(() => iframe.contentWindow.u2Marker === undefined && iframe.contentDocument?.URL.endsWith('missing.html'), 'navigated for real', 4000);
});

test('u2-url-change: fired on pushState, with sameDocument for hash changes', async () => {
    const got = [];
    addEventListener('u2-url-change', e => got.push(e.detail.sameDocument), { once: false });
    const start = location.href;
    history.pushState(null, '', start + '#x');
    history.pushState(null, '', location.pathname + '?other');
    history.replaceState(null, '', start);
    equal(got.slice(0, 3), [true, false, false]);
});

const B = new URL('page-b.html', PAGES).href;
const heading = win => win.document.querySelector('h1')?.textContent;
/** An entry in the persistent cache, as navigator writes it. */
async function cached(html, time) {
    const cache = await caches.open('router-cache-v1');
    await cache.put(B, new Response(html, { headers: { 'Content-Type': 'text/html', 'X-Cached-Time': String(time) } }));
    after(() => cache.delete(B));
}

test('a cached page is shown from the cache, an expired one is loaded anew', async () => {
    await cached('<!doctype html><title>b</title><h1>Cached b</h1>', Date.now());
    let win = await frame();
    click(win, 'to-other');
    await until(() => heading(win) === 'Cached b', () => `from the cache (${heading(win)})`, 4000);
    await cached('<!doctype html><title>b</title><h1>Stale b</h1>', Date.now() - 4 * 3600e3);
    win = await frame();
    click(win, 'to-other');
    await until(() => heading(win) === 'Page b', () => `from the network (${heading(win)})`, 4000);
});

test('a link to the page itself: no reload, nothing loaded', async () => {
    const win = await frame();
    const self = win.document.body.appendChild(Object.assign(win.document.createElement('a'), { id: 'self', href: win.location.href }));
    truthy(click(win, 'self').defaultPrevented, 'taken');
    await tick(100);
    equal([heading(win), win.u2Marker, self.isConnected], ['Page a', 'same window', true]);
});

test('popstate without a state or from u2-navigable: nothing loaded', async () => {
    const win = await frame();
    click(win, 'to-other');
    await until(() => heading(win) === 'Page b', 'b', 4000);
    const logs = [], log = win.console.log;
    win.console.log = (...a) => logs.push(a.join(' '));
    after(() => win.console.log = log);
    win.dispatchEvent(new win.PopStateEvent('popstate', { state: null }));
    win.dispatchEvent(new win.PopStateEvent('popstate', { state: { source: 'u2-target' } }));
    await tick(100);
    equal(heading(win), 'Page b');
    truthy(logs.some(l => l.includes('u2-navigable')));
});

test('the new page replaces attributes: those it does not have go', async () => {
    const win = await frame();
    win.document.body.setAttribute('data-old', '1');
    click(win, 'to-other');
    await until(() => heading(win) === 'Page b', 'b', 4000);
    truthy(!win.document.body.hasAttribute('data-old'));
});

test('without the Cache API: localStorage keeps the pages, expired and broken entries go', async () => {
    const key = 'router:' + B;
    const old = 'router:' + new URL('old.html', PAGES).href, broken = 'router:' + new URL('broken.html', PAGES).href;
    localStorage.setItem(old, JSON.stringify({ html: 'x', timestamp: 0 }));
    localStorage.setItem(broken, '{nope');
    after(() => [key, old, broken].forEach(k => localStorage.removeItem(k)));
    localStorage.removeItem(key);
    const win = await frame('?nocache');
    truthy(!('caches' in win), 'no Cache API in the frame');
    click(win, 'to-other');
    await until(() => heading(win) === 'Page b', 'b', 4000);
    await until(() => localStorage.getItem(key), 'stored in localStorage');
    truthy(JSON.parse(localStorage.getItem(key)).html.includes('Page b'));
    equal([localStorage.getItem(old), localStorage.getItem(broken)], [null, null], 'cleaned up');
});

test('without the Cache API: a stored page is shown from localStorage, an expired one not', async () => {
    const key = 'router:' + B;
    after(() => localStorage.removeItem(key));
    localStorage.setItem(key, JSON.stringify({ html: '<!doctype html><title>b</title><h1>Stored b</h1>', timestamp: Date.now() }));
    let win = await frame('?nocache');
    click(win, 'to-other');
    await until(() => heading(win) === 'Stored b', () => `from localStorage (${heading(win)})`, 4000);
    localStorage.setItem(key, JSON.stringify({ html: '<!doctype html><title>b</title><h1>Stale b</h1>', timestamp: 0 }));
    win = await frame('?nocache');
    click(win, 'to-other');
    await until(() => heading(win) === 'Page b', () => `from the network (${heading(win)})`, 4000);
});

test('the new page has more: the missing nodes are added', async () => {
    const win = await frame();
    win.document.querySelector('#section').remove();
    win.document.querySelector('#blank').remove();
    click(win, 'to-other');
    await until(() => heading(win) === 'Page b', 'b', 4000);
    truthy(win.document.querySelector('#section') && win.document.querySelector('#blank'), 'added from the new page');
});

test('without the Cache API: an expired entry for a page is not shown, and is removed', async () => {
    const url = new URL('page-b.html?expired', PAGES).href, key = 'router:' + url;
    localStorage.setItem(key, JSON.stringify({ html: '<!doctype html><title>b</title><h1>Expired b</h1>', timestamp: 0 }));
    after(() => localStorage.removeItem(key));
    const win = await frame('?nocache');
    win.document.body.append(Object.assign(win.document.createElement('a'), { id: 'expired', href: url }));
    localStorage.setItem(key, JSON.stringify({ html: '<!doctype html><title>b</title><h1>Expired b</h1>', timestamp: 0 })); // again: the start cleaned it up
    click(win, 'expired');
    await until(() => heading(win) === 'Page b', () => `from the network (${heading(win)})`, 4000);
});

test('a link whose address cannot be parsed is left alone', async () => {
    const win = await frame();
    const odd = win.document.body.appendChild(Object.assign(win.document.createElement('a'), { id: 'odd' }));
    odd.setAttribute('href', 'http://[::1');
    let taken = null;
    win.addEventListener('click', ev => { taken = ev.defaultPrevented; ev.preventDefault(); }, { once: true }); // read, then keep the page
    odd.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
    equal(taken, false, 'not taken');
});

test('a broken stored entry (localStorage) or an expired one (Cache API) is passed over for the network', async () => {
    const local = new URL('page-b.html?broken', PAGES).href, cached = new URL('page-b.html?old', PAGES).href;
    after(() => localStorage.removeItem('router:' + local));
    after(async () => (await caches.open('router-cache-v1')).delete(cached));
    let win = await frame('?nocache');
    win.document.body.append(Object.assign(win.document.createElement('a'), { id: 'broken', href: local }));
    localStorage.setItem('router:' + local, '{broken');
    click(win, 'broken');
    await until(() => heading(win) === 'Page b', () => `broken entry: network (${heading(win)})`, 4000);
    win = await frame();
    win.document.body.append(Object.assign(win.document.createElement('a'), { id: 'old', href: cached }));
    await (await caches.open('router-cache-v1')).put(cached, new Response('<!doctype html><title>b</title><h1>Old b</h1>', { headers: { 'X-Cached-Time': '0' } }));
    click(win, 'old');
    await until(() => heading(win) === 'Page b', () => `expired entry: network (${heading(win)})`, 4000);
});

test('the pointer position is followed for prefetching nearby links first', async () => {
    const win = await frame();
    const link = win.document.getElementById('to-other').getBoundingClientRect();
    win.document.dispatchEvent(new win.MouseEvent('mousemove', { clientX: link.left + 2, clientY: link.top + 2, bubbles: true }));
    const cache = await caches.open('router-cache-v1');
    await until(async () => (await cache.keys()).some(r => r.url.endsWith('page-b.html')), 'the link under the pointer prefetched', 5000);
});
