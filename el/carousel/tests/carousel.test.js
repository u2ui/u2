import { test, truthy, equal, fixture, until, key, tick } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import { importCss } from '../../../u2/utils.js';
import '../carousel.js';
await importCss(new URL('../carousel.css', import.meta.url).href); // as u2.el() loads it

const markup = (attrs = '') => `<u2-carousel ${attrs} style="width:300px; height:100px">
    <div id=c1 style="width:100%">1</div><div id=c2 style="width:100%">2</div><div id=c3 style="width:100%">3</div></u2-carousel>`;
const shown = c => [...c.children].map(s => s.ariaHidden === 'false' ? 1 : 0).join('');
const ready = async (attrs) => { const c = fixture(markup(attrs)); await until(() => c.active, 'first slide active'); return c; };

test('the first slide is active, the others hidden for assistive technology', async () => {
    const c = await ready();
    equal(c.active, c.children[0]);
    equal(shown(c), '100');
    equal(c.getAttribute('item-count'), '3');
    equal(c.mode, 'slide', 'the default mode');
});

test('next/prev wrap around, slideTo() takes an index or an element', async () => {
    const c = await ready();
    c.prev();
    equal(c.activeIndex(), 2, 'before the first is the last');
    c.next();
    equal(c.activeIndex(), 0, 'after the last is the first');
    c.slideTo(1);
    equal(shown(c), '010');
    c.slideTo(c.children[2]);
    equal(c.activeIndex(), 2);
});

test('u2-carousel.slide reports every change, not a repeated one', async () => {
    const c = await ready();
    const events = [];
    c.addEventListener('u2-carousel.slide', e => events.push([e.detail.index, e.detail.slide.id, e.detail.slider === c]));
    c.slideTo(2);
    c.slideTo(2);
    equal(events, [[2, 'c3', true]]);
});

test('the arrow buttons and the arrow keys', async () => {
    const c = await ready();
    c.shadowRoot.querySelector('.-next').click();
    equal(c.activeIndex(), 1);
    c.shadowRoot.querySelector('.-prev').click();
    equal(c.activeIndex(), 0);
    c.tabIndex = 0;
    key(c, 'ArrowRight');
    equal(c.activeIndex(), 1);
    key(c, 'ArrowLeft');
    equal(c.activeIndex(), 0);
});

test('mode=slide moves the track, mode=fade and mode=scroll do not transform it', async () => {
    const c = await ready();
    const track = c.shadowRoot.querySelector('slot.body');
    c.slideTo(1);
    await until(() => track.style.transform.includes('-300px'), () => `translated by one slide (${track.style.transform})`);
    c.setAttribute('mode', 'fade');
    equal(track.style.transform, '', 'fade resets it');
    c.setAttribute('mode', 'nonsense');
    equal(c.mode, 'slide', 'an unknown mode falls back to slide');
});

test('with one item there are no arrows', async () => {
    const c = fixture('<u2-carousel><div>only</div></u2-carousel>');
    await until(() => c.getAttribute('item-count') === '1');
    equal(getComputedStyle(c.shadowRoot.querySelector('.-next')).display, 'none');
});

test('autoplay: next slide after --u2-carousel-slideshow-speed', async () => {
    const c = await ready('autoplay style="--u2-carousel-slideshow-speed:60ms"');
    await until(() => c.activeIndex() === 1, 'advanced');
    await until(() => c.activeIndex() === 2, 'and again');
    c.removeAttribute('autoplay');
    const at = c.activeIndex();
    await tick(200);
    equal(c.activeIndex(), at, 'stopped');
});

test('autoplay pauses while the focus is inside', async () => {
    const c = await ready('autoplay style="--u2-carousel-slideshow-speed:60ms"');
    c.children[0].tabIndex = 0;
    c.children[0].focus();
    await tick(250);
    equal(c.activeIndex(), 0);
});

test('autoplay resumes after the carousel is moved in the document', async () => {
    const c = await ready('autoplay style="--u2-carousel-slideshow-speed:60ms"');
    const parent = c.parentNode;
    c.remove();
    parent.append(c);
    const at = c.activeIndex();
    await until(() => c.activeIndex() !== at, 'still playing');
});

test('a focused element inside a slide brings its slide', async () => {
    const c = fixture(markup().replace('<div id=c3 style="width:100%">3</div>', '<div id=c3 style="width:100%"><button>in 3</button></div>'));
    await until(() => c.active);
    c.querySelector('button').focus();
    equal(c.activeIndex(), 2);
});

test('sync: carousels with the same sync value follow each other', async () => {
    const root = fixture(markup('sync="a \'b\'"') + markup('sync="a \'b\'"') + markup('sync=other')).parentNode;
    const [a, b, other] = root.children;
    await until(() => a.active && b.active && other.active);
    a.slideTo(2);
    equal(b.activeIndex(), 2);
    equal(other.activeIndex(), 0);
});

test('accessible', async () => {
    accessible(await ready());
});
