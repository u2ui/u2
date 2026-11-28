import { test, truthy, equal, fixture, until } from '../../../u2/tests/harness.js';
import '../url-change-event.js';

// navigator replaces the body of its page: it runs in a frame with two small pages
const PAGES = new URL('pages/', import.meta.url);
async function frame() {
    const iframe = fixture('<iframe style="width:600px;height:300px"></iframe>');
    iframe.src = new URL('page-a.html', PAGES);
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
