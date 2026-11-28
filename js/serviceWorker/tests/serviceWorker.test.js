import { test, truthy, equal, fixture, until, after, watchConsole } from '../../../u2/tests/harness.js';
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
});

test.skip(!('serviceWorker' in navigator), 'a failed response is not cached', async () => {
    const win = await controlledFrame();
    const res = await win.fetch('missing.json');
    equal(res.status, 404);
    truthy(!(await cachedUrls()).includes('missing.json'));
});

test.todo('a POST passes through: its successful response stays successful (cache.put throws for a POST)', async () => {
    const win = await controlledFrame();
    const res = await win.fetch('data.json', { method: 'POST', body: 'x' });
    equal(res.status, 200);
});

test('register(): no service worker support or a missing script resolves to null', async () => {
    const calls = watchConsole('error', 'log');
    equal(await sw.register({ scope: SCOPE }), null, '../sw.js relative to this page does not exist');
    truthy(calls.some(c => c.text.includes('registration failed')));
});
