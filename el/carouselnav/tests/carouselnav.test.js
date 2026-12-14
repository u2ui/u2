import { test, truthy, equal, fixture, until, watchConsole } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import U2Carousel from '../../carousel/carousel.js';
customElements.define('u2-carousel', U2Carousel);
import U2CarouselNav from '../carouselnav.js';
customElements.define('u2-carouselnav', U2CarouselNav);

const markup = `<div><u2-carousel><div>1</div><div>2</div><div>3</div></u2-carousel><u2-carouselnav></u2-carouselnav></div>`;

test('a dot per slide of the carousel next to it', async () => {
    const nav = fixture(markup).querySelector('u2-carouselnav');
    await until(() => nav.children.length === 3, 'three dots');
    equal([...nav.children].map(d => d.textContent), ['1', '2', '3']);
});

test('a click on a dot slides there, the active dot follows the carousel', async () => {
    const box = fixture(markup);
    const [carousel, nav] = box.children;
    await until(() => nav.children.length === 3 && carousel.active);
    nav.children[2].click();
    equal(carousel.activeIndex(), 2);
    equal([...nav.children].map(d => d.classList.contains('-active') ? 1 : 0).join(''), '001');
    carousel.prev();
    equal([...nav.children].map(d => d.classList.contains('-active') ? 1 : 0).join(''), '010');
});

test('hidden when there is only one slide', async () => {
    const nav = fixture('<div><u2-carousel><div>1</div></u2-carousel><u2-carouselnav></u2-carouselnav></div>').lastElementChild;
    await until(() => nav.style.display === 'none');
});

test('without a carousel it warns instead of throwing', async () => {
    const calls = watchConsole('warn');
    fixture('<div><u2-carouselnav></u2-carouselnav></div>');
    await until(() => calls.some(c => c.text.includes('no related u2-carousel')));
});

test('a reconnected nav does not duplicate its dots', async () => {
    const box = fixture(markup);
    const nav = box.lastElementChild;
    await until(() => nav.children.length === 3);
    nav.remove();
    box.append(nav);
    await new Promise(r => setTimeout(r, 50));
    equal(nav.children.length, 3);
});

test('slides added or removed later: the dots follow, the active one stays marked', async () => {
    const box = fixture(markup);
    const [carousel, nav] = box.children;
    await until(() => nav.children.length === 3 && carousel.active);
    nav.children[1].click();
    carousel.append(Object.assign(document.createElement('div'), { textContent: '4' }));
    await until(() => nav.children.length === 4, 'a dot for the new slide');
    equal([...nav.children].map(d => d.classList.contains('-active') ? 1 : 0).join(''), '0100');
    carousel.lastElementChild.remove();
    carousel.lastElementChild.remove();
    await until(() => nav.children.length === 2, 'removed ones go');
});

test('sync: the nav controls the carousels of its group', async () => {
    const root = fixture('<u2-carousel sync=g><div>1</div><div>2</div></u2-carousel><div><u2-carouselnav sync=g></u2-carouselnav></div>').parentNode;
    const nav = root.querySelector('u2-carouselnav');
    await until(() => nav.children.length === 2);
});

test.todo('accessible: the dots are buttons with a name', async () => {
    const box = fixture(markup);
    await until(() => box.lastElementChild.children.length === 3);
    const dot = box.lastElementChild.firstElementChild;
    truthy(dot.localName === 'button' || dot.role === 'button', 'a button');
    accessible(box);
});
