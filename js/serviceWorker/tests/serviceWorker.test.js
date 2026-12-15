import { test, truthy, equal, fixture, until, after, watchConsole, tick, user } from '../../../u2/tests/harness.js';
import * as sw from '../serviceWorker.js';

// sw.js controls a small scope of test pages; everything is unregistered and deleted afterwards
const SCRIPT = new URL('../sw.js', import.meta.url).href;
const SCOPE = new URL('scope/', import.meta.url).href;
const CACHE = 'dynamic-v1.0.0';

async function controlledFrame() {
    const registration = await navigator.serviceWorker.register(SCRIPT, { scope: SCOPE });
    after(async () => { await registration.unregister(); await caches.delete(CACHE); await caches.delete('static-v1.0.0'); });
    await until(() => registration.active?.state === 'activated', 'activated', 6000);
    const iframe = fixture('<iframe></iframe>');
    iframe.src = SCOPE + 'page.html';
    await until(() => iframe.contentWindow?.navigator.serviceWorker?.controller, 'the page is controlled', 6000);
    return iframe.contentWindow;
}
const cachedUrls = async () => (await (await caches.open(CACHE)).keys()).map(r => new URL(r.url).pathname.split('/').pop());

test.skip(!('serviceWorker' in navigator), 'network first: a GET is answered and kept for offline use', async () => {
    const win = await controlledFrame();
    const data = await (await win.fetch('data.json')).json();
    equal(data, { hello: 'world' });
    await until(async () => (await cachedUrls()).includes('data.json'), 'in the cache');
    const cache = await caches.open(CACHE);
    const kept = await cache.match((await cache.keys()).find(r => r.url.endsWith('data.json')));
    truthy(kept.headers.get('sw-cached-at'), 'with the time it was cached, so it can expire');
    equal(await kept.json(), { hello: 'world' }, 'the body is kept');
});

test.skip(!('serviceWorker' in navigator), 'a failed response is not cached', async () => {
    const win = await controlledFrame();
    const res = await win.fetch('missing.json');
    equal(res.status, 404);
    truthy(!(await cachedUrls()).includes('missing.json'));
});

test('a POST passes through: its successful response stays successful (cache.put throws for a POST)', async () => {
    const win = await controlledFrame();
    const res = await win.fetch('data.json', { method: 'POST', body: 'x' });
    equal(res.status, 200);
});

test('register(): no service worker support or a missing script resolves to null', async () => {
    const calls = watchConsole('error', 'log');
    equal(await sw.register({ scope: SCOPE }), null, '../sw.js relative to this page does not exist');
    truthy(calls.some(c => c.text.includes('registration failed')));
});


/* the page side (serviceWorker.js) against a stand-in for navigator.serviceWorker:
   an update cannot be caused on demand with a real one */
function fakeServiceWorker() {
    const container = new EventTarget(), registration = new EventTarget(), posted = [];
    Object.assign(registration, { scope: '/', active: { state: 'activated' }, installing: null, updates: 0,
        update() { this.updates++; }, navigationPreload: { enabled: false, enable() { this.enabled = true; } } });
    Object.assign(container, { controller: { postMessage: m => posted.push(m) }, ready: Promise.resolve(registration),
        registered: [], register(url, options) { this.registered.push([url, options]); return Promise.resolve(registration); } });
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, get: () => container });
    after(() => delete navigator.serviceWorker);
    return { container, registration, posted };
}

test('register(): after load, with the scope, navigation preload on, checking for updates', async () => {
    const { container, registration } = fakeServiceWorker();
    watchConsole('log');
    const interval = window.setInterval, timers = [];
    window.setInterval = (fn, ms) => (timers.push(ms), 0);
    after(() => window.setInterval = interval);
    const result = await sw.register({ scope: '/app/' });
    equal(result, registration);
    equal(container.registered[0][1], { scope: '/app/' });
    await tick();
    truthy(registration.navigationPreload.enabled, 'navigation preload');
    equal(registration.updates, 1, 'checked for an update at once');
    equal(timers, [30000], 'and every 30 s');
});

test('onUpdateAvailable(): called with the new worker once it is installed beside the old one', async () => {
    const { registration } = fakeServiceWorker();
    const got = [];
    sw.onUpdateAvailable(worker => got.push(worker));
    await tick();
    const worker = Object.assign(new EventTarget(), { state: 'installing' });
    registration.installing = worker;
    registration.dispatchEvent(new Event('updatefound'));
    worker.dispatchEvent(new Event('statechange'));
    equal(got.length, 0, 'not while installing');
    worker.state = 'installed';
    worker.dispatchEvent(new Event('statechange'));
    equal(got, [worker]);
});

test('skipWaiting(): tells the controller; without one it warns', () => {
    const { container, posted } = fakeServiceWorker();
    sw.skipWaiting();
    equal(posted, [{ type: 'SKIP_WAITING' }]);
    container.controller = null;
    const calls = watchConsole('warn');
    sw.skipWaiting();
    truthy(calls.length, 'warned');
});

test('onCacheServed(): messages of that type only', () => {
    const { container } = fakeServiceWorker();
    const got = [];
    sw.onCacheServed(data => got.push(data.url));
    container.dispatchEvent(new MessageEvent('message', { data: { type: 'OTHER' } }));
    container.dispatchEvent(new MessageEvent('message', { data: { type: 'CACHE_SERVED', url: '/a' } }));
    equal(got, ['/a']);
});

test.todo('sw.js tells the page what it served from the cache (onCacheServed listens for it)', async () => {
    const source = await (await fetch(SCRIPT)).text();
    truthy(source.includes('CACHE_SERVED'), 'no CACHE_SERVED message in sw.js');
});

test('without service worker support: register() is null, the listeners do nothing', async () => {
    const proto = Object.getPrototypeOf(navigator), desc = Object.getOwnPropertyDescriptor(proto, 'serviceWorker');
    delete proto.serviceWorker;
    after(() => Object.defineProperty(proto, 'serviceWorker', desc));
    truthy(!('serviceWorker' in navigator));
    equal(await sw.register(), null);
    equal([sw.onUpdateAvailable(() => {}), sw.onCacheServed(() => {})], [undefined, undefined]);
});

test('register() before the load event waits for it; scope / by default; the interval checks for updates', async () => {
    const { container, registration } = fakeServiceWorker();
    watchConsole('log');
    Object.defineProperty(document, 'readyState', { configurable: true, get: () => 'interactive' });
    after(() => delete document.readyState);
    const interval = window.setInterval, timers = [];
    window.setInterval = fn => (timers.push(fn), 0);
    after(() => window.setInterval = interval);
    const result = sw.register();
    await tick();
    equal(container.registered.length, 0, 'not before load');
    dispatchEvent(new Event('load'));
    equal(await result, registration);
    equal(container.registered[0][1], { scope: '/' });
    timers[0]();
    equal(registration.updates, 2, 'at once and by the interval');
});

test('onUpdateAvailable(): an update without an installing worker, a controller change is logged', async () => {
    const { container, registration } = fakeServiceWorker();
    const got = [], logs = watchConsole('log');
    sw.onUpdateAvailable(worker => got.push(worker));
    await tick();
    registration.dispatchEvent(new Event('updatefound'));
    container.dispatchEvent(new Event('controllerchange'));
    equal(got, []);
    truthy(logs.some(c => c.text.includes('Controller changed')));
});

/* sw.js itself, in a real worker */
const LOGO = new URL('../../../u2/tools/logo/u1.svg', import.meta.url).href;
const OFFLINE = { cache: 'only-if-cached', mode: 'same-origin' }; // never requested before: the network fails, as offline

test.skip(!('serviceWorker' in navigator), 'range requests and event streams are left to the browser', async () => {
    const win = await controlledFrame();
    await win.fetch('data.json?range', { headers: { range: 'bytes=0-1' } });
    await win.fetch('data.json?stream', { headers: { accept: 'text/event-stream' } });
    await win.fetch('data.json');
    await until(async () => (await cachedUrls()).includes('data.json'), 'the plain one is kept');
    equal((await cachedUrls()).filter(name => name === 'data.json').length, 1, 'only that one');
});

test.skip(!('serviceWorker' in navigator), 'images are cache first: a cached one is served from the cache', async () => {
    const win = await controlledFrame();
    equal((await win.fetch(LOGO)).status, 200);
    await until(async () => (await cachedUrls()).includes('u1.svg'), 'cached');
    await (await caches.open(CACHE)).put(LOGO, new Response('<svg id=from-cache/>', { headers: { 'content-type': 'image/svg+xml' } }));
    equal(await (await win.fetch(LOGO)).text(), '<svg id=from-cache/>', 'not from the network');
});

test.skip(!('serviceWorker' in navigator), 'offline: a cached response, else 503 (an html request gets "Offline")', async () => {
    const win = await controlledFrame();
    const data = await win.fetch('gone.json', OFFLINE);
    equal([data.status, await data.text()], [503, 'Resource unavailable']);
    const page = await win.fetch('gone', { ...OFFLINE, headers: { accept: 'text/html' } });
    equal([page.status, await page.text()], [503, 'Offline']);
    await (await caches.open(CACHE)).put(SCOPE + 'kept.json', new Response('{"kept":1}'));
    equal(await (await win.fetch('kept.json', OFFLINE)).text(), '{"kept":1}', 'network first, then the cache');
});

test.skip(!('serviceWorker' in navigator), 'activate removes old versions of its caches, CLEAR_CACHE all of them', async () => {
    await caches.open('dynamic-v0.9.0');
    await caches.open('other-cache');
    after(() => caches.delete('other-cache'));
    const win = await controlledFrame();
    await until(async () => !(await caches.keys()).includes('dynamic-v0.9.0'), 'the old version is gone');
    truthy((await caches.keys()).includes('other-cache'), 'caches of others stay');
    win.navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CACHE' });
    await until(async () => !(await caches.keys()).length, () => 'all cleared', 4000);
});

test.skip(!('serviceWorker' in navigator), 'scripts and styles are kept; a response over 100 KiB and a failed request are not', async () => {
    const win = await controlledFrame();
    const files = { script: new URL('../serviceWorker.js', import.meta.url).href, style: new URL('../../../css/base/base.css', import.meta.url).href,
        large: new URL('../../../vendor/highlightjs/es/highlight.min.js', import.meta.url).href }; // > 100 KiB
    for (const url of Object.values(files)) equal((await win.fetch(url)).status, 200, url);
    await until(async () => (await cachedUrls()).includes('base.css') && (await cachedUrls()).includes('serviceWorker.js'), 'script and style kept');
    truthy(!(await cachedUrls()).includes('highlight.min.js'), 'too large to keep');
    equal((await win.fetch('gone.js', OFFLINE)).status, 503, 'a script offline and not cached: 503');
});

test.skip(!('serviceWorker' in navigator), 'SKIP_WAITING is answered without harm when nothing waits', async () => {
    const win = await controlledFrame();
    const registration = await win.navigator.serviceWorker.getRegistration();
    win.navigator.serviceWorker.controller.postMessage({ type: 'SKIP_WAITING' });
    await new Promise(r => setTimeout(r, 200));
    equal(registration.active.state, 'activated');
    equal((await win.fetch('data.json')).status, 200, 'still serving');
});

test.skip(!('serviceWorker' in navigator), 'navigation preload: a page load is answered by the preload and kept', async () => {
    const win = await controlledFrame();
    const registration = await win.navigator.serviceWorker.getRegistration();
    await registration.navigationPreload.enable();
    const cache = await caches.open(CACHE);
    await cache.delete(SCOPE + 'page.html');
    const iframe = [...document.querySelectorAll('iframe')].find(f => f.contentWindow === win);
    iframe.contentWindow.location.reload();
    await until(() => iframe.contentDocument?.readyState === 'complete' && iframe.contentWindow.navigator.serviceWorker.controller, 'reloaded, controlled', 6000);
    await until(async () => (await cachedUrls()).includes('page.html'), 'the page kept from the preload');
});

test.skip(!('serviceWorker' in navigator), 'an api call is network first (a 404 stays a 404); an image offline and not cached: 503', async () => {
    const win = await controlledFrame();
    equal((await win.fetch(new URL('/api/u2-test', location.origin))).status, 404, 'the network answer, not kept');
    truthy(!(await cachedUrls()).includes('u2-test'));
    const image = await win.fetch('gone.png', OFFLINE);
    equal([image.status, await image.text()], [503, 'Resource unavailable']);
});

// Without notification permission (the runner grants none: even headless Chrome would show it on the desktop)
// showNotification() is refused; these check that the worker takes the events and keeps serving.
test.skip(!user.workerEvents, 'a push message, with and without its fields, is taken by the worker', async () => {
    const win = await controlledFrame();
    await user.push(SCOPE, { title: 'Hello', body: 'from the test', url: '/somewhere' });
    await user.push(SCOPE, '{}');
    equal((await win.fetch('data.json')).status, 200, 'still serving');
});

test.skip(!user.workerEvents, 'a background sync with its tag is taken, another tag is left alone', async () => {
    const win = await controlledFrame();
    await user.sync(SCOPE, 'sync-data');
    await user.sync(SCOPE, 'something-else');
    equal((await win.fetch('data.json')).status, 200, 'still serving');
});
