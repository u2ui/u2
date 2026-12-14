import { test, truthy, equal, fixture, until, tick, user } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import { customAttributes } from '../../../js/customAttribute/customAttribute.js';
import lightbox from '../lightbox.js';
customAttributes.define('u2-lightbox', lightbox); // the file only exports its definition

const img = new URL('../../../el/parallaxbg/tests/', import.meta.url).href;
const overlay = () => document.querySelector('.u2LightboxContainer');
const open = () => overlay().matches(':popover-open');
const click = el => { const e = new MouseEvent('click', { bubbles: true, cancelable: true }); el.dispatchEvent(e); return e; };

test('a click opens the image in the lightbox instead of following the link', async () => {
    const a = fixture(`<a u2-lightbox href="${img}bg.jpg">image</a>`);
    const e = click(a);
    truthy(e.defaultPrevented, 'no navigation');
    truthy(open(), 'the overlay is shown');
    const slides = [...overlay().querySelectorAll('u2-carousel > img')];
    equal(slides.map(s => s.dataset.src), [img + 'bg.jpg']);
    await until(() => slides[0].src === img + 'bg.jpg', 'the image is loaded');
});

test('a group: all its links, starting at the clicked one', async () => {
    const root = fixture(['bg', 'bg1', 'bg2'].map(n => `<a u2-lightbox=holiday href="${img}${n}.jpg">${n}</a>`).join('') + `<a u2-lightbox=other href="${img}bg.jpg">x</a>`).parentNode;
    click(root.children[1]);
    const carousel = overlay().querySelector('u2-carousel');
    equal([...carousel.querySelectorAll('img')].map(s => s.dataset.src.split('/').pop()), ['bg.jpg', 'bg1.jpg', 'bg2.jpg'], 'only this group');
    await until(() => carousel.active?.dataset.src.endsWith('bg1.jpg'), 'slid to the clicked image');
    await until(() => carousel.active.src, 'and loaded');
});

test('a group name with quotes', async () => {
    const a = fixture(`<a u2-lightbox='say "cheese"' href="${img}bg.jpg">x</a>`);
    click(a);
    truthy(open());
});

test('the close button and a click on the backdrop close it', async () => {
    const a = fixture(`<a u2-lightbox href="${img}bg.jpg">x</a>`);
    click(a);
    overlay().querySelector('.-close').click();
    truthy(!open(), 'close button');
    click(a);
    click(overlay());
    truthy(!open(), 'backdrop');
});

test('reopening does not stack slides', async () => {
    const a = fixture(`<a u2-lightbox href="${img}bg.jpg">x</a>`);
    click(a); await tick(); overlay().hidePopover();
    click(a);
    equal(overlay().querySelectorAll('u2-carousel > img').length, 1);
});

test('accessible, open', async () => {
    const a = fixture(`<a u2-lightbox href="${img}bg.jpg">image</a>`);
    click(a);
    await until(() => overlay().querySelector('u2-carousel').active);
    accessible(overlay());
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'real: a click opens it, the arrow keys go through the group, Escape closes', async () => {
    const root = fixture(['bg', 'bg1'].map(n => `<a u2-lightbox=real href="${img}${n}.jpg">${n}</a>`).join(' ')).parentNode;
    await user.click(root.children[0]);
    truthy(open(), 'opened');
    const carousel = overlay().querySelector('u2-carousel');
    await until(() => carousel.activeIndex() === 0 && document.activeElement === carousel, 'the carousel has the focus');
    await user.press('ArrowRight');
    equal(carousel.activeIndex(), 1);
    await user.press('Escape');
    truthy(!open(), 'closed');
});

test('closing returns focus to the link', async () => {
    const a = fixture(`<a u2-lightbox href="${img}bg.jpg">x</a>`);
    click(a);
    await until(() => overlay().querySelector('u2-carousel').active);
    overlay().hidePopover();
    await until(() => document.activeElement === a, 'focus is back on the link');
});
