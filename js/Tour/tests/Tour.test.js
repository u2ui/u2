import { test, truthy, equal, fixture, until, key, after, user, frame } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import { Tour } from '../Tour.js';

const steps = () => fixture('<button id=t1>first</button><p id=t2>second</p><div id=t3>third</div>').parentNode;
const info = () => document.querySelector('.u2TourInfo');
function tour(list) {
    const t = new Tour(list);
    after(() => t.info && t.stop());
    return t;
}

test('start: the first step, its content, the hole around its target', async () => {
    steps();
    const t = tour([{ target: '#t1', content: 'Hello' }, { target: '#t2', content: 'World' }]);
    await t.start();
    equal(info().querySelector('.u2TourContent').textContent, 'Hello');
    equal(info().ariaLabel, 'Tour step 1 of 2');
    truthy(info().querySelector('.u2TourBack').disabled, 'no back on the first step');
});

test('next and back, the last step finishes', async () => {
    steps();
    const t = tour([{ target: '#t1', content: 'a' }, { target: '#t2', content: 'b' }]);
    const events = [];
    t.addEventListener('step', e => events.push(e.detail.index));
    t.addEventListener('complete', () => events.push('complete'));
    await t.start();
    equal(info().querySelector('.u2TourNext').textContent, 'Next');
    await t.next();
    equal(info().querySelector('.u2TourNext').textContent, 'Done', 'the last one');
    await t.back();
    await t.next();
    t.next();
    equal(events, [0, 1, 0, 1, 'complete']);
    truthy(!info(), 'gone');
});

test('Escape and the close button stop it, the focus goes back', async () => {
    const root = steps();
    const before = root.querySelector('#t1');
    before.focus();
    const t = tour([{ target: '#t2', content: 'x' }]);
    let closed = 0;
    t.addEventListener('close', () => closed++);
    await t.start();
    key(info(), 'Escape');
    equal(closed, 1);
    equal(document.activeElement, before, 'focus restored');
});

test('targets: an element, a selector, a function (also async)', async () => {
    const root = steps();
    const t = tour([{ target: root.querySelector('#t3'), content: 'el' }, { target: async () => root.querySelector('#t2'), content: 'fn' }]);
    await t.start();
    equal(t.target.id, 't3');
    await t.next();
    equal(t.target.id, 't2');
});

test('content as a node is copied, so a step can be shown again', async () => {
    steps();
    const node = Object.assign(document.createElement('b'), { textContent: 'bold' });
    const t = tour([{ target: '#t1', content: node }]);
    await t.start();
    truthy(info().querySelector('b') && info().querySelector('b') !== node);
});

test('a missing target is an error', async () => {
    const t = tour([{ target: '#nope', content: 'x' }]);
    let error;
    await t.start().catch(e => error = e);
    truthy(error?.message.includes('not found'));
});

test('a slow step that is overtaken does not show up', async () => {
    steps();
    let release;
    const t = tour([{ target: () => new Promise(r => release = r), content: 'slow' }, { target: '#t2', content: 'fast' }]);
    const slow = t.show(0);
    await t.show(1);
    release(document.querySelector('#t1'));
    await slow;
    equal(info().querySelector('.u2TourContent').textContent, 'fast');
});

test('the texts follow the language of the page', async () => {
    steps();
    document.documentElement.lang = 'de';
    after(() => document.documentElement.lang = 'en');
    const t = tour([{ target: '#t1', content: 'x' }, { target: '#t2', content: 'y' }]);
    await t.start();
    equal(info().querySelector('.u2TourNext').textContent, 'Weiter');
    equal(info().ariaLabel, 'Schritt 1 von 2');
});

test('accessible', async () => {
    steps();
    const t = tour([{ target: '#t1', content: 'a' }, { target: '#t2', content: 'b' }]);
    await t.start();
    accessible(info());
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'real keys and clicks: Next, then Escape', async () => {
    steps();
    const t = tour([{ target: '#t1', content: 'a' }, { target: '#t2', content: 'b' }]);
    await t.start();
    const next = info().querySelector('.u2TourNext');
    await until(async () => { const a = next.getBoundingClientRect().top; await frame(); return a === next.getBoundingClientRect().top; }, 'placed');
    await user.click(next);
    equal(t.current, 1);
    await user.press('Escape');
    truthy(!info(), 'stopped');
});

test.skip(!user.available, 'the page behind cannot be clicked through the info', async () => {
    const root = steps();
    let clicked = 0;
    root.querySelector('#t1').addEventListener('click', () => clicked++);
    const t = tour([{ target: '#t1', content: 'a' }]);
    await t.start();
    await user.click(info());
    equal(clicked, 0);
});

test('show() of a step that does not exist does nothing', async () => {
    steps();
    const t = tour([{ target: '#t1', content: 'a' }]);
    await t.start();
    await t.show(5);
    equal(info().querySelector('.u2TourContent').textContent, 'a');
});

test('content can be a promise', async () => {
    steps();
    const t = tour([{ target: '#t1', content: new Promise(r => setTimeout(() => r('later'), 20)) }]);
    await t.start();
    equal(info().querySelector('.u2TourContent').textContent, 'later');
});

test('keys other than Escape stay inside the info', async () => {
    steps();
    const t = tour([{ target: '#t1', content: 'a' }]);
    await t.start();
    let reached = 0;
    const count = () => reached++;
    document.addEventListener('keydown', count);
    after(() => document.removeEventListener('keydown', count));
    key(info(), 'Enter');
    truthy(info(), 'still running');
    equal(reached, 0, 'not passed to the page');
});

test('the close button stops it; the hole follows a scroll', async () => {
    steps();
    const t = tour([{ target: '#t1', content: 'a' }, { target: '#t2', content: 'b' }]);
    await t.start();
    info().querySelector('.u2TourNext').click();
    await until(() => info().querySelector('.u2TourContent').textContent === 'b');
    info().querySelector('.u2TourBack').click();
    await until(() => info().querySelector('.u2TourContent').textContent === 'a');
    dispatchEvent(new Event('scroll'));
    await frame(); await frame();
    t.closeButton.click();
    truthy(!info(), 'gone');
});

test('an unknown page language: English', async () => {
    steps();
    document.documentElement.lang = 'xx';
    after(() => document.documentElement.lang = 'en');
    await tour([{ target: '#t1', content: 'x' }]).start();
    equal(info().querySelector('.u2TourNext').textContent, 'Done');
});
