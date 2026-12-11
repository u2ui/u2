import { test, truthy, equal, fixture, until, after, tick } from '../../../u2/tests/harness.js';
import { customAttributes } from '../../../js/customAttribute/customAttribute.js';
import store from '../store.js';
customAttributes.define('u2-store', store); // the file only exports its definition

// without a functional cookie consent it is the session storage
const KEYS = ['u2-store-input', 'u2-store-form-store-test', 'u2-store-form-other'];
const clear = () => KEYS.forEach(k => sessionStorage.removeItem(k));
/** Each test starts and ends with an empty store. */
const fresh = fn => (name, run) => fn(name, async () => { clear(); after(clear); await run(); });
const it = fresh(test), todo = fresh(test.todo);
const fire = el => el.dispatchEvent(new Event('input', { bubbles: true }));
const type = (el, value) => { el.value = value; fire(el); };
const stored = key => JSON.parse(sessionStorage.getItem(key) ?? '{}');

it('an input with u2-store keeps its value by name', async () => {
    const input = fixture('<input name=city u2-store>');
    type(input, 'Bern');
    equal(stored('u2-store-input').city, 'Bern');
    input.remove();
    const again = fixture('<input name=city u2-store>');
    await until(() => again.value === 'Bern', 'restored');
});

it('a preset value attribute wins over the stored one', async () => {
    sessionStorage.setItem('u2-store-input', JSON.stringify({ city: 'Bern' }));
    const input = fixture('<input name=city value=Basel u2-store>');
    await tick(20);
    equal(input.value, 'Basel');
});

it('a form with an id: all its fields', async () => {
    const form = fixture(`<form id=store-test u2-store>
        <input name=text><input type=checkbox name=box><input type=radio name=r value=a><input type=radio name=r value=b>
        <select name=multi multiple><option>x<option>y<option>z</select><textarea name=area></textarea></form>`);
    type(form.elements.text, 'hello');
    form.elements.box.checked = true; fire(form.elements.box);
    form.elements.r[1].checked = true; fire(form.elements.r[1]);
    form.elements.multi.options[0].selected = form.elements.multi.options[2].selected = true; fire(form.elements.multi);
    type(form.elements.area, 'long\ntext');
    equal(stored('u2-store-form-store-test'), { text: 'hello', box: true, r: 'b', multi: ['x', 'z'], area: 'long\ntext' });
    form.remove();
    const again = fixture(form.outerHTML);
    await until(() => again.elements.text.value === 'hello', 'restored');
    truthy(again.elements.box.checked, 'checkbox');
    equal([...again.elements.r].map(r => r.checked), [false, true], 'radio');
    equal([...again.elements.multi.selectedOptions].map(o => o.value), ['x', 'z'], 'select multiple');
    equal(again.elements.area.value, 'long\ntext', 'textarea');
});

it('passwords and files are never stored', () => {
    const form = fixture('<form id=store-test u2-store><input type=password name=pw><input type=file name=f></form>');
    type(form.elements.pw, 'secret');
    fire(form.elements.f);
    equal(stored('u2-store-form-store-test'), {});
    const input = fixture('<input type=password name=pw2 u2-store>');
    type(input, 'secret');
    truthy(!('pw2' in stored('u2-store-input')));
});

it('a field of a stored form is restored from the form, not from the global store', async () => {
    sessionStorage.setItem('u2-store-input', JSON.stringify({ a: 'global' }));
    sessionStorage.setItem('u2-store-form-store-test', JSON.stringify({ a: 'form' }));
    const form = fixture('<form id=store-test u2-store><input name=a u2-store></form>');
    await until(() => form.elements.a.value === 'form');
});

todo('a field of a stored form is not written to the global store as well', () => {
    const form = fixture('<form id=store-test u2-store><input name=a u2-store></form>');
    type(form.elements.a, 'x');
    equal(stored('u2-store-form-store-test').a, 'x');
    truthy(!('a' in stored('u2-store-input')), 'leaks to every other <input name=a u2-store>');
});

it('a form without an id is not stored', () => {
    const form = fixture('<form u2-store><input name=a></form>');
    type(form.elements.a, 'x');
    equal(KEYS.filter(k => sessionStorage.getItem(k)), []);
});

todo('a broken stored value does not throw', async () => {
    sessionStorage.setItem('u2-store-input', '{broken');
    const input = fixture('<input name=city u2-store>');
    type(input, 'x');
});

it('a field outside its form, associated by form="id", is stored with the form', async () => {
    const box = fixture('<div><form id=store-test u2-store></form><input name=zip form=store-test></div>');
    type(box.querySelector('input'), '9427');
    equal(stored('u2-store-form-store-test').zip, '9427');
});
