import { test, truthy, equal, fixture, until, after } from '../../../u2/tests/harness.js';
import U2Out from '../out.js';
customElements.define('u2-out', U2Out);

// u2-out uses item.js from a sibling checkout (../../../../nuxodin/item.js): only where it is served
const itemJs = new URL('../../../../nuxodin/item.js/item.js', import.meta.url);
const available = await fetch(itemJs, { method: 'HEAD' }).then(r => r.ok, () => false);

const withItemJs = (name, run) => test.skip(!available, name, run);

withItemJs('shows a localStorage value and follows it', async () => {
    localStorage.setItem('u2-out-test', 'hello');
    after(() => localStorage.removeItem('u2-out-test'));
    const el = fixture('<u2-out item="localStorage.u2-out-test"></u2-out>');
    await until(() => el.innerText === 'hello', () => `shown (${el.innerText})`);
    const { local } = await import(new URL('adapter/storage.js', itemJs).href);
    local.item('u2-out-test').value = 'changed';
    await until(() => el.innerText === 'changed', 'follows a change');
});

withItemJs('shows a cookie', async () => {
    await cookieStore.set('u2-out-test', 'crumb');
    after(() => cookieStore.delete('u2-out-test'));
    const el = fixture('<u2-out item="cookie.u2-out-test"></u2-out>');
    await until(() => el.innerText === 'crumb', () => `shown (${el.innerText})`);
});

withItemJs('a new item attribute shows the other value', async () => {
    localStorage.setItem('u2-out-a', 'a'); localStorage.setItem('u2-out-b', 'b');
    after(() => { localStorage.removeItem('u2-out-a'); localStorage.removeItem('u2-out-b'); });
    const el = fixture('<u2-out item="localStorage.u2-out-a"></u2-out>');
    await until(() => el.innerText === 'a');
    el.setAttribute('item', 'localStorage.u2-out-b');
    await until(() => el.innerText === 'b');
    localStorage.setItem('u2-out-a', 'a2'); // the item before
    const { local } = await import(new URL('adapter/storage.js', itemJs).href);
    local.item('u2-out-a').value = 'a2';
    await new Promise(r => setTimeout(r, 50));
    equal(el.innerText, 'b', 'the item before writes no more');
});

// todo: item.js has no navigator store any more (drivers/navigator.js is gone, there is no adapter for it)
(available ? test.todo : (name, run) => test.skip(true, name, run))('navigator.* shows a navigator value', async () => {
    const el = document.createElement('u2-out');
    await el._setPath('navigator.language');
    truthy(el._item);
});

test('an unknown store is an error, not a silent nothing', async () => {
    const el = document.createElement('u2-out');
    let error;
    await el._setPath('nowhere.x').catch(e => error = e);
    truthy(error?.message.includes('Unknown item'));
});
