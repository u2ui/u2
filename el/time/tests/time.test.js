import { test, truthy, equal, fixture, until, watchConsole } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import U2Time from '../time.js';
customElements.define('u2-time', U2Time);

const out = el => el.shadowRoot.getElementById('out').textContent;
const time = el => el.shadowRoot.querySelector('time');
const iso = ms => new Date(Date.now() + ms).toISOString();
const HOUR = 3600e3, DAY = 24 * HOUR;

test('relative by default, in the language of the element', () => {
    equal(out(fixture(`<u2-time lang=en datetime="${iso(-2 * HOUR)}"></u2-time>`)), '2 hours ago');
    equal(out(fixture(`<u2-time lang=de datetime="${iso(-2 * HOUR)}"></u2-time>`)), 'vor 2 Stunden');
    equal(out(fixture(`<u2-time lang=en datetime="${iso(3 * DAY + 60e3)}"></u2-time>`)), 'in 3 days');
    equal(out(fixture(`<u2-time lang=en datetime="${iso(-DAY - 60e3)}"></u2-time>`)), 'yesterday', 'numeric: auto');
});

test('the absolute date as title, the datetime on the inner <time>', () => {
    const datetime = '2024-03-05T10:00:00Z';
    const el = fixture(`<u2-time lang=en datetime="${datetime}"></u2-time>`);
    equal(time(el).getAttribute('datetime'), datetime);
    equal(time(el).title, new Intl.DateTimeFormat('en', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(datetime)));
});

test('no datetime, no datetime on the inner <time>', () => {
    truthy(!time(fixture(`<u2-time lang=en></u2-time>`)).hasAttribute('datetime'));
});

test('type=date with the parts to show', () => {
    const d = new Date('2024-03-05T10:20:30');
    const el = fixture(`<u2-time lang=en type=date datetime="2024-03-05T10:20:30" weekday=none year=2-digit hour minute></u2-time>`);
    equal(out(el), new Intl.DateTimeFormat('en', { year: '2-digit', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric' }).format(d));
    truthy(time(el).title.endsWith(' ago'), 'the relative time as title');
});

test('a timestamp in milliseconds is accepted', () => {
    equal(out(fixture(`<u2-time lang=en datetime="${Date.now() - 5 * 60e3}"></u2-time>`)), '5 minutes ago');
});

test('mode: short and narrow', () => {
    const el = fixture(`<u2-time lang=en mode=short datetime="${iso(-3 * 60e3)}"></u2-time>`);
    equal(out(el), '3 min. ago');
});

test('an invalid or missing datetime shows the content as fallback', () => {
    const el = fixture('<u2-time lang=en datetime="nope">sometime</u2-time>');
    equal(out(el), '');
    truthy(!el.shadowRoot.getElementById('fallback').hidden, 'fallback shown');
    const empty = fixture('<u2-time lang=en type=relative>soon</u2-time>');
    truthy(!empty.shadowRoot.getElementById('fallback').hidden);
});

test('changing datetime updates it', () => {
    const el = fixture(`<u2-time lang=en datetime="${iso(-2 * HOUR)}"></u2-time>`);
    el.setAttribute('datetime', iso(-3 * DAY - 60e3));
    equal(out(el), '3 days ago');
});

test('a disconnected element stops its timer', async () => {
    const el = fixture(`<u2-time lang=en datetime="${iso(-1000)}"></u2-time>`);
    truthy(el.__timer, 'a timer for the next update');
    const timer = el.__timer;
    el.remove();
    let fired = false;
    const original = el.render;
    el.render = () => { fired = true; };
    await new Promise(r => setTimeout(r, 1300));
    el.render = original;
    truthy(!fired, `timer ${timer} cleared`);
});

test('accessible', () => {
    accessible(fixture(`<u2-time lang=en datetime="${iso(-2 * HOUR)}"></u2-time>`));
});

test('an option value that is not allowed warns and takes the default', () => {
    const calls = watchConsole('warn');
    const el = fixture('<u2-time lang=en type=date datetime="2024-03-05T10:00" month=huge></u2-time>');
    truthy(calls.some(c => c.text.includes('huge')));
    equal(out(el), new Intl.DateTimeFormat('en', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }).format(new Date('2024-03-05T10:00')));
});

test('seconds imply minutes and hours; none switches a part off', () => {
    const el = fixture('<u2-time lang=en type=date datetime="2024-03-05T10:20:30" weekday=none year=none month=none day=none second></u2-time>');
    equal(out(el), new Intl.DateTimeFormat('en', { hour: 'numeric', minute: 'numeric', second: 'numeric' }).format(new Date('2024-03-05T10:20:30')));
});

test('an invalid language falls back to English', () => {
    equal(out(fixture(`<u2-time lang="not a language" datetime="${iso(-2 * HOUR)}"></u2-time>`)), '2 hours ago');
});

test('relative times update themselves', async () => {
    const el = fixture(`<u2-time lang=en datetime="${new Date(Date.now() - 58500).toISOString()}"></u2-time>`);
    const before = out(el);
    truthy(before !== '1 minute ago', `starts before 1 minute ("${before}")`);
    await until(() => out(el) === '1 minute ago', () => `from "${before}" on (now "${out(el)}")`, 3000);
    equal(out(el), '1 minute ago');
});
