import { test, truthy, equal, near, fixture, until, after } from '../../../u2/tests/harness.js';
import U2Responsive from '../responsive.js';
customElements.define('u2-responsive', U2Responsive);

/** A row that needs `need` px; strategy "small" shrinks it to 150px, "tiny" to 100px (by css, as on a page). */
const markup = (width, need = 400, strategies = 'small tiny') => `<style>
        u2-responsive:state(small) .content > div { width: 150px !important }
        u2-responsive:state(tiny) .content > div { width: 100px !important }
    </style><u2-responsive strategies="${strategies}" style="display:block; width:${width}px; overflow:hidden">
    <div class=content style="display:flex; width:max-content"><div style="width:${need}px; height:10px"></div></div></u2-responsive>`; // empty boxes add no scroll overflow
const responsive = (...args) => fixture(markup(...args)).parentNode.querySelector('u2-responsive');
const states = el => el.strategies.filter(s => el.matches(`:state(${s})`));
const equalStates = (el, list) => states(el).join() === list.join();

test('fits: no strategy', async () => {
    const el = responsive(500);
    await new Promise(r => setTimeout(r, 50));
    equal(states(el), []);
});

test('overflows: strategies are added in order until it fits', async () => {
    const el = responsive(500, 400);
    el.style.width = '300px';
    await until(() => states(el).length, 'a strategy');
    equal(states(el)[0], 'small', 'the first one first');
});

test('a strategy that is enough stops there, one that is not is followed by the next one', async () => {
    const enough = responsive(1000, 400);
    enough.style.width = '200px'; // small: 150px fits
    await until(() => states(enough).length, 'a strategy');
    equal(states(enough), ['small']);
    const more = responsive(1000, 400);
    more.style.width = '120px'; // small: 150px does not, tiny: 100px does
    await until(() => states(more).length === 2, () => `both (${states(more)})`);
});

test('growing again removes them, step by step', async () => {
    const el = responsive(1000, 400);
    el.style.width = '120px';
    await until(() => states(el).length === 2);
    el.style.width = '300px';
    await until(() => equalStates(el, ['small']), () => `tiny is gone (${states(el)})`);
    el.style.width = '1000px';
    await until(() => !states(el).length, 'none left');
});

test('one big resize removes every strategy that is no longer needed', async () => {
    const el = responsive(1000, 400);
    el.style.width = '120px';
    await until(() => states(el).length === 2);
    el.style.width = '1000px'; // e.g. maximizing the window: a single resize
    await until(() => !states(el).length, () => `none left (${states(el)})`, 500);
});

test('a strategy event is cancelable', async () => {
    const el = responsive(1000, 400);
    el.addEventListener('u2-responsive-strategy-add', e => e.detail.strategy === 'small' && e.preventDefault());
    el.style.width = '200px';
    await until(() => states(el).includes('tiny'), 'the next one still applies');
    truthy(!states(el).includes('small'));
});

test('without strategies it counts overflow-1 … overflow-6', () => {
    equal(fixture('<u2-responsive></u2-responsive>').strategies, ['overflow-1', 'overflow-2', 'overflow-3', 'overflow-4', 'overflow-5', 'overflow-6']);
});

test('mutation: content changes are measured too', async () => {
    const el = fixture(markup(300, 100).replace('<u2-responsive', '<u2-responsive mutation')).parentNode.querySelector('u2-responsive');
    await new Promise(r => setTimeout(r, 30));
    equal(states(el), []);
    el.querySelector('.content > div').style.width = '600px'; // no resize of the element itself
    await until(() => states(el).length, 'overflow detected without a resize');
});

test('debug(): a bar above it, a marker per strategy at the width it was needed', async () => {
    const el = responsive(500, 400);
    el.style.width = '120px';
    await until(() => equalStates(el, ['small', 'tiny']), 'both strategies');
    const timers = [], setInterval_ = globalThis.setInterval;
    globalThis.setInterval = (...a) => { const id = setInterval_(...a); timers.push(id); return id; };
    after(() => timers.forEach(clearInterval)); // debug() keeps no handle (docs/feedback/issues.md)
    const before = document.body.lastElementChild;
    try { el.debug(); } finally { globalThis.setInterval = setInterval_; }
    const bar = document.body.lastElementChild;
    after(() => bar.remove());
    truthy(bar !== before);
    await until(() => bar.querySelector('#debugMarker1'), 'markers drawn');
    near(bar.getBoundingClientRect().width, el.getBoundingClientRect().width, 'as wide as the element', 1);
    for (const level of [0, 1]) {
        const marker = bar.querySelector('#debugMarker' + level);
        truthy(marker.textContent.includes(el.strategies[level]) && marker.textContent.includes(`level: ${level + 1}`));
        equal(marker.style.left, el.criticalWidths.get(level) + 'px', 'at its critical width');
    }
});
