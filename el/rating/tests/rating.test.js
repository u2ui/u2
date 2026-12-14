import { test, truthy, equal, fixture, key } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import U2Rating from '../rating.js';
customElements.define('u2-rating', U2Rating);

const stars = el => [...el.shadowRoot.getElementById('stars').children];
const shown = el => stars(el).map(s => s.classList.contains('active') ? 1 : 0).join('');
const click = star => star.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));

test('max stars, the value shown', () => {
    const el = fixture('<u2-rating value=3 max=4></u2-rating>');
    equal(stars(el).length, 4);
    equal(shown(el), '1110');
    equal(el.value, 3);
});

test('five by default, an icon of your choice', () => {
    const el = fixture('<u2-rating icon=heart></u2-rating>');
    equal(stars(el).length, 5);
    truthy(stars(el).every(s => s.getAttribute('icon') === 'heart'));
});

test('an invalid max falls back to five', () => {
    for (const max of ['-3', 'Infinity', 'x']) equal(stars(fixture(`<u2-rating max=${max}></u2-rating>`)).length, 5, max);
});

test('a click sets the value', () => {
    const el = fixture('<u2-rating></u2-rating>');
    click(stars(el)[1]);
    equal([el.value, shown(el)], [2, '11000']);
});

test('arrow keys change the value within 1..max', () => {
    const el = fixture('<u2-rating value=4></u2-rating>');
    key(el, 'ArrowRight'); key(el, 'ArrowRight');
    equal(el.value, 5);
    for (let i = 0; i < 6; i++) key(el, 'ArrowLeft');
    equal(el.value, 1);
});

test('arrow keys are taken, other keys not', () => {
    const el = fixture('<u2-rating></u2-rating>');
    const press = k => !el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    truthy(press('ArrowRight'), 'no scrolling');
    truthy(!press('a'));
});

test('arrow keys work without a start value', () => {
    const el = fixture('<u2-rating></u2-rating>');
    key(el, 'ArrowRight');
    equal(el.value, 1);
});

test('hover previews, leaving restores', () => {
    const el = fixture('<u2-rating value=1></u2-rating>');
    stars(el)[3].dispatchEvent(new MouseEvent('mouseenter'));
    equal(stars(el).map(s => s.classList.contains('preview') ? 1 : 0).join(''), '11110');
    el.shadowRoot.getElementById('stars').dispatchEvent(new MouseEvent('mouseleave'));
    equal(shown(el), '10000');
});

test('a form field: value, required', () => {
    const form = fixture('<form><u2-rating name=stars required></u2-rating></form>');
    const el = form.firstElementChild;
    truthy(!form.checkValidity(), 'required and empty');
    click(stars(el)[2]);
    truthy(form.checkValidity());
    equal(new FormData(form).get('stars'), '3');
    equal(el.form, form);
});

test('accessible as a slider', () => {
    const el = fixture('<u2-rating value=2 max=4></u2-rating>');
    equal(el.tabIndex, 0, 'focusable');
    const internals = el._internals;
    equal([internals.role, internals.ariaValueMin, internals.ariaValueMax, internals.ariaValueNow], ['slider', '1', '4', '2']);
});

test('changing icon or max keeps the value shown', () => {
    const el = fixture('<u2-rating value=3></u2-rating>');
    el.setAttribute('icon', 'heart');
    equal(shown(el), '11100');
});

test('accessible', () => {
    accessible(fixture('<u2-rating value=2></u2-rating>'));
});
