import { test, truthy, equal, fixture } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import '../time.js';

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
