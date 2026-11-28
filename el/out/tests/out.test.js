import { test, truthy, equal, fixture, until, after } from '../../../u2/tests/harness.js';
import '../out.js';

// u2-out uses item.js from a sibling checkout (../../../../nuxodin/item.js): only where it is served
const itemJs = new URL('../../../../nuxodin/item.js/item.js', import.meta.url);
const available = await fetch(itemJs, { method: 'HEAD' }).then(r => r.ok, () => false);

// todo: out.js imports item.js drivers/ (localStorage.js, Cookie.js, navigator.js), item.js has adapter/ now
(available ? test.todo : (name, run) => test.skip(true, name, run))('shows a localStorage value and follows it', async () => {
    localStorage.setItem('u2-out-test', JSON.stringify('hello'));
    after(() => localStorage.removeItem('u2-out-test'));
    const el = fixture('<u2-out item="localStorage.u2-out-test"></u2-out>');
    await until(() => el.innerText === 'hello');
});

test('an unknown store is an error, not a silent nothing', async () => {
    const el = document.createElement('u2-out');
    let error;
    await el._setPath('nowhere.x').catch(e => error = e);
    truthy(error?.message.includes('Unknown item'));
});
