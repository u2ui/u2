import { test, truthy, equal, fixture, until } from '../../../u2/tests/harness.js';
import { accessible, todoName } from '../../../u2/tests/a11y.js';
import U2Fields from '../fields.js';
customElements.define('u2-fields', U2Fields);

const pairs = el => [...el.container.querySelectorAll(':scope > label')].map(label => {
    const [labelSlot, inputSlot] = label.querySelectorAll('slot');
    return [labelSlot.assignedNodes().map(n => n.textContent.trim()).join('') || labelSlot.textContent, inputSlot.assignedNodes()[0]?.getAttribute('name')];
});

test('the content before a field is its label', () => {
    const el = fixture('<u2-fields>Name <input name=name> E-Mail <input name=email type=email></u2-fields>');
    equal(pairs(el), [['Name', 'name'], ['E-Mail', 'email']]);
});

test('elements before a field are its label too', () => {
    const el = fixture('<u2-fields><b>Bold</b> label <select name=s><option>x</select></u2-fields>');
    equal(pairs(el), [['Boldlabel', 's']]);
});

test('without content the label comes from aria-label, title, name', () => {
    const el = fixture('<u2-fields><input name=a aria-label="Aria"><input name=b title="Title"><input name=c></u2-fields>');
    equal(pairs(el), [['Aria', 'a'], ['Title', 'b'], ['c', 'c']]);
});

test('a click on the label focuses its field', () => {
    const el = fixture('<u2-fields>Name <input name=name></u2-fields>');
    el.container.querySelector('label').click();
    equal(document.activeElement, el.querySelector('input'));
});

test('custom form elements count as fields (form or name)', () => {
    const el = fixture('<u2-fields>Rating <x-field name=stars></x-field></u2-fields>');
    equal(pairs(el), [['Rating', 'stars']]);
});

test('values: like a form would read them', () => {
    const el = fixture(`<u2-fields>
        <input name=text value=t><input type=checkbox name=box checked><input type=radio name=r value=a><input type=radio name=r value=b checked>
        <select name=m multiple><option selected>x<option>y<option selected>z</select><input name=off value=1 disabled></u2-fields>`);
    equal(el.values, { text: 't', box: true, r: 'b', m: ['x', 'z'] });
});

test('fields added later are paired', async () => {
    const el = fixture('<u2-fields>A <input name=a></u2-fields>');
    el.insertAdjacentHTML('beforeend', 'B <input name=b>');
    await until(() => pairs(el).length === 2);
    equal(pairs(el)[1], ['B', 'b']);
});

test('narrow: labels go on top (u2-responsive state forceTop)', async () => {
    const el = fixture('<u2-fields style="display:block;width:120px">A very long label text <input name=a style="width:200px"></u2-fields>');
    await until(() => el.container.matches(':state(forceTop)'), 'forceTop when it overflows');
});

todoName('accessible: every field has its label (the <label> is in the shadow root, the field in the light dom: it does not reach it)', () => {
    accessible(fixture('<u2-fields>Name <input name=name> E-Mail <input name=email type=email> <select name=s><option>a</select></u2-fields>'));
});
