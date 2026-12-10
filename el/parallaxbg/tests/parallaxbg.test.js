import { test, truthy, equal, fixture, until, after, frame, watchConsole } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
import U2ParallaxBg from '../parallaxbg.js';
customElements.define('u2-parallaxbg', U2ParallaxBg);
await importCss(new URL('../parallaxbg.css', import.meta.url).href);

after(() => scrollTo(0, 0));
const y = el => new DOMMatrix(el.mover.style.transform || 'none').m42;
const stage = (style = '') => fixture(`<div style="height:100vh"></div><section style="position:relative; height:300px">
    <u2-parallaxbg style="${style}"><div style="background:red; height:100%"></div></u2-parallaxbg></section><div style="height:200vh"></div>`).parentNode.querySelector('u2-parallaxbg');

test('the background moves slower than the page', async () => {
    const el = stage();
    await until(() => el.mover.style.transform, 'positioned');
    const before = y(el);
    scrollTo(0, 300);
    await until(() => y(el) !== before, 'moved with the scroll');
    truthy(Math.abs((y(el) - before) - 150) < 2, `half of 300px at speed .5 (${y(el) - before})`);
});

test('--parallaxbg-speed: 1 does not move against the page', async () => {
    const el = stage('--parallaxbg-speed:1');
    scrollTo(0, 200);
    await frame(); await frame();
    equal(Math.round(y(el)), 0);
});

test('the mover is larger than the stage, so no gap shows', async () => {
    const el = stage();
    await until(() => el.mover.style.top);
    truthy(parseFloat(el.mover.style.top) < 0 && parseFloat(el.mover.style.bottom) < 0);
});

test('not rendered (display:none): nothing to do, no error', () => {
    const el = fixture('<div style="display:none"><u2-parallaxbg></u2-parallaxbg></div>').firstElementChild;
    equal(el.stage, null);
    el.remove();
});

test('faster than the page (speed > 1) and the other way (speed < 0)', async () => {
    const fast = stage('--parallaxbg-speed:1.5');
    await until(() => fast.mover.style.transform, 'positioned');
    const before = y(fast);
    scrollTo({ top: 200, behavior: 'instant' });
    await until(() => y(fast) !== before);
    truthy((y(fast) - before) < 0, 'moves against the scroll direction relative to the stage');
    const calls = watchConsole('warn');
    const reverse = stage('--parallaxbg-speed:-0.5');
    await until(() => reverse.mover.style.transform);
    truthy(calls.some(c => c.text.includes('speed < 0')), 'the visible-area adjustment is not there for it');
});

test('a stage that is the body gets position:relative', () => {
    const el = document.body.appendChild(document.createElement('u2-parallaxbg'));
    after(() => { el.remove(); document.body.style.position = ''; });
    equal(document.body.style.position, 'relative');
});
