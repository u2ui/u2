import { test, truthy, equal, fixture, until, after, frame } from '../../../u2/tests/harness.js';
import { customAttributes } from '../../../js/customAttribute/customAttribute.js';
import parallax from '../parallax.js';
customAttributes.define('u2-parallax', parallax); // the file only exports its definition
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../parallax.css', import.meta.url) }));

after(() => scrollTo(0, 0));
const translateY = el => new DOMMatrix(getComputedStyle(el).transform).m42;

function scene(style = '') {
    const root = fixture(`<div style="height:100vh"></div><div u2-parallax style="height:100px;${style}">x</div><div style="height:200vh"></div>`).parentNode;
    return root.children[1];
}

test('moves slower than the page while scrolling (default speed .8)', async () => {
    const el = scene();
    const top = el.getBoundingClientRect().top + scrollY;
    // its center in the middle of the viewport: no offset
    scrollTo(0, top + 50 - document.documentElement.clientHeight / 2);
    await until(() => el.style.transform, 'a transform is set');
    await frame(); await frame();
    truthy(Math.abs(translateY(el)) < 1, `centered: ${translateY(el)}`);
    scrollTo(0, scrollY + 100);
    await until(() => Math.abs(translateY(el) - 20) < 1, `100px scrolled at speed .8: 20px along (is ${translateY(el)})`);
});

test('--u2-parallax-speed: 1 moves with the page', async () => {
    const el = scene('--u2-parallax-speed:1');
    scrollTo(0, 300);
    await until(() => el.style.transform);
    await frame(); await frame();
    equal(Math.round(translateY(el)), 0);
});

test('stacked above its neighbours and prepared for compositing', () => {
    const style = getComputedStyle(scene());
    equal(style.zIndex, '1');
    equal(style.willChange, 'transform');
});

test('a hidden element is skipped', async () => {
    const el = scene('display:none');
    scrollTo(0, 200);
    await frame(); await frame();
    equal(el.style.transform, '');
});

test('a resize measures again: still centered where it should be', async () => {
    const el = scene();
    const top = el.getBoundingClientRect().top + scrollY;
    scrollTo(0, top + 50 - document.documentElement.clientHeight / 2);
    await until(() => el.style.transform);
    dispatchEvent(new Event('resize'));
    await frame(); await frame();
    truthy(Math.abs(translateY(el)) < 1, `centered after a resize: ${translateY(el)}`);
});
