import { test, truthy, fixture, tick, watchConsole } from '../../../u2/tests/harness.js';
import { customAttributes } from '../../../js/customAttribute/customAttribute.js';
import disableif from '../disableif.js';
customAttributes.define('u2-disableif', disableif); // the file only exports its definition

// a field's values are what the form would send under its name (FormData): none for an unchecked
// box or a disabled field, several for same-named fields or a select multiple

/** A form with the markup, once disableif has seen it. */
async function form(html) {
    const f = fixture(`<form>${html}</form>`);
    await tick(50);
    return f;
}
/** Change a control as a user would: the value, then an input event. */
function set(el, value) {
    if (el.type === 'checkbox' || el.type === 'radio') el.checked = value;
    else if (el.multiple) for (const o of el.options) o.selected = value.includes(o.value);
    else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
}
const $ = (f, id) => f.querySelector('#' + id);
test('operators on a text field', async () => {
    const f = await form(`
        <input name=a>
        <input id=bare u2-disableif="a">
        <input id=not u2-disableif="!a">
        <input id=eq u2-disableif="a=x">
        <input id=ne u2-disableif="a!=x">
        <input id=gt u2-disableif="a>3">
        <input id=lt u2-disableif="a<3">`);
    const state = () => ['bare', 'not', 'eq', 'ne', 'gt', 'lt'].map(id => +$(f, id).disabled).join('');
    truthy(state() === '010100', 'empty: "!a" and "a!=x" hold');
    set(f.elements.a, 'x');
    truthy(state() === '101000', '"x": "a" and "a=x" hold');
    set(f.elements.a, '5');
    truthy(state() === '100110', '"5": "a", "a!=x" and "a>3" hold');
    set(f.elements.a, '1');
    truthy(state() === '100101', '"1": "a", "a!=x" and "a<3" hold');
});

test('checkbox', async () => {
    const f = await form(`
        <input type=checkbox name=a value=yes>
        <input id=bare u2-disableif="a">
        <input id=not u2-disableif="!a">
        <input id=eq u2-disableif="a=yes">`);
    truthy(!$(f, 'bare').disabled && $(f, 'not').disabled && !$(f, 'eq').disabled, 'unchecked sends nothing');
    set(f.elements.a, true);
    truthy($(f, 'bare').disabled && !$(f, 'not').disabled && $(f, 'eq').disabled, 'checked sends its value');
});

test('checkbox with a hidden twin of the same name', async () => {
    const f = await form(`
        <input type=hidden name=a>
        <input type=checkbox name=a value=1 id=box>
        <input id=bare u2-disableif="a">
        <input id=not u2-disableif="!a">`);
    truthy(!$(f, 'bare').disabled && $(f, 'not').disabled, 'unchecked: only the empty twin is sent');
    set($(f, 'box'), true);
    truthy($(f, 'bare').disabled && !$(f, 'not').disabled, 'checked: the box counts beside the twin');
});

test('radio group', async () => {
    const f = await form(`
        <input type=radio name=kind value=private id=private>
        <input type=radio name=kind value=other id=other>
        <input id=ne u2-disableif="kind!=other">
        <input id=bare u2-disableif="kind">`);
    truthy($(f, 'ne').disabled && !$(f, 'bare').disabled, 'nothing chosen is "not other" and empty');
    set($(f, 'other'), true);
    truthy(!$(f, 'ne').disabled && $(f, 'bare').disabled, '"other" chosen');
    set($(f, 'private'), true);
    truthy($(f, 'ne').disabled, '"private" chosen');
});

test('select', async () => {
    const f = await form(`
        <select name=one><option value="">–<option>a<option>b</select>
        <select name=many multiple><option>a<option>b<option>c</select>
        <input id=oneB u2-disableif="one=b">
        <input id=manyC u2-disableif="many=c">
        <input id=manyNotC u2-disableif="many!=c">`);
    set(f.elements.one, 'b');
    truthy($(f, 'oneB').disabled, 'single select: its value');
    set(f.elements.many, ['a', 'c']);
    truthy($(f, 'manyC').disabled && !$(f, 'manyNotC').disabled, 'select multiple: any chosen option, not only the first');
    set(f.elements.many, ['a']);
    truthy(!$(f, 'manyC').disabled && $(f, 'manyNotC').disabled, 'select multiple without c');
});

test('same-named text fields', async () => {
    const f = await form(`
        <input name=tag id=t1><input name=tag id=t2>
        <input id=eq u2-disableif="tag=x">
        <input id=bare u2-disableif="tag">`);
    set($(f, 't2'), 'x');
    truthy($(f, 'eq').disabled && $(f, 'bare').disabled, 'any of them counts, not only the first');
});

test('file', async () => {
    const f = await form(`
        <input type=file name=doc>
        <input id=bare u2-disableif="doc">
        <input id=eq u2-disableif="doc=cv.pdf">`);
    truthy(!$(f, 'bare').disabled, 'no file chosen');
    const files = new DataTransfer();
    files.items.add(new File(['x'], 'cv.pdf'));
    f.elements.doc.files = files.files;
    f.elements.doc.dispatchEvent(new Event('input', { bubbles: true }));
    truthy($(f, 'bare').disabled && $(f, 'eq').disabled, 'a chosen file counts by its name');
});

test('form-associated custom element', async () => {
    customElements.define('test-value', class extends HTMLElement {
        static formAssociated = true;
        #internals = this.attachInternals();
        set value(v) { this.#internals.setFormValue(v); }
    });
    const f = await form(`
        <test-value name=amount></test-value>
        <input id=lt u2-disableif="amount<4000">`);
    f.querySelector('test-value').value = '3000';
    f.dispatchEvent(new Event('input'));
    truthy($(f, 'lt').disabled, 'the value it gives the form counts');
});

test('custom element defined later', async () => {
    const warnings = watchConsole('warn');
    const f = await form(`
        <test-late name=amount></test-late>
        <input id=lt u2-disableif="amount<4000">`);
    truthy(!warnings.length, 'not defined yet: no warning');
    customElements.define('test-late', class extends HTMLElement {
        static formAssociated = true;
        #internals = this.attachInternals();
        connectedCallback() { this.#internals.setFormValue('3000'); }
    });
    await tick();
    truthy($(f, 'lt').disabled, 'once defined, its value is applied without an input');
});

test('fieldset', async () => {
    const f = await form(`
        <input type=checkbox name=a>
        <fieldset id=set u2-disableif="!a"><input name=b value=x></fieldset>
        <input id=c u2-disableif="b">`);
    truthy($(f, 'set').disabled, 'a fieldset takes a condition');
    truthy(!$(f, 'c').disabled, 'a field in it sends nothing while it is disabled');
    set(f.elements.a, true);
    truthy(!$(f, 'set').disabled && $(f, 'c').disabled, 'enabled, the field in it counts');
});

test('disabled fields count as empty', async () => {
    const f = await form(`
        <input name=a value=x>
        <fieldset disabled><input name=b value=x></fieldset>
        <input id=a u2-disableif="a">
        <input id=b u2-disableif="b">`);
    truthy($(f, 'a').disabled, 'an enabled field counts');
    truthy(!$(f, 'b').disabled, 'a field in a disabled fieldset is not sent');
});

test('chains', async () => {
    // listed against the order they depend on each other, so one pass is not enough
    const f = await form(`
        <input id=c name=c value=x u2-disableif="!b">
        <input id=b name=b value=x u2-disableif="!a">
        <input type=checkbox name=a checked>`);
    truthy(!$(f, 'b').disabled && !$(f, 'c').disabled, 'a checked: b and c enabled');
    set(f.elements.a, false);
    truthy($(f, 'b').disabled, 'a unchecked: b disabled');
    truthy($(f, 'c').disabled, '…and c too, because a disabled b sends nothing');
    set(f.elements.a, true);
    truthy(!$(f, 'b').disabled && !$(f, 'c').disabled, 'a checked again: both back');
});

test('a cycle ends', async () => {
    // disabled, it sends nothing, so it is enabled again, so it sends "x" …
    const f = await form(`<input name=a value=x u2-disableif="a"><input name=go>`);
    set(f.elements.go, '1');
    truthy(true, 'a field that disables itself by its own value: the update returns');
});

test('one FormData per pass', async () => {
    const f = await form(`<input name=a><input u2-disableif="a=x">`);
    let built = 0;
    f.addEventListener('formdata', () => built++);
    set(f.elements.a, 'y');
    truthy(built === 1, 'an input that changes nothing builds one');
    built = 0;
    set(f.elements.a, 'x');
    truthy(built === 2, 'one that disables something builds one more, to see it settled');
});

test('reset', async () => {
    const f = await form(`<input name=a><input id=t u2-disableif="a">`);
    set(f.elements.a, 'x');
    truthy($(f, 't').disabled, 'disabled after typing');
    f.reset();
    await tick();
    truthy(!$(f, 't').disabled, 'enabled again after the form is reset');
});

test('fields linked by the form attribute', async () => {
    const f = await form(`<input name=a>`);
    f.id = 'outer';
    const outside = document.createElement('div');
    outside.innerHTML = `<input name=b form=outer value=x><input id=out form=outer u2-disableif="a=x">`;
    fixture('').append(outside);
    await tick();
    set(f.elements.a, 'x');
    truthy(outside.querySelector('#out').disabled, 'a condition outside the form element is applied');
});

test('changes to the form, without any input', async () => {
    const f = await form(`<input id=t u2-disableif="a">`);
    f.insertAdjacentHTML('afterbegin', `<input type=checkbox name=a checked>`);
    await tick();
    truthy($(f, 't').disabled, 'a field added with a value applies');
    f.elements.a.remove();
    await tick();
    truthy(!$(f, 't').disabled, 'a field removed applies');

    f.insertAdjacentHTML('beforeend', `<input name=b value=x><input id=late u2-disableif="b=x">`);
    await tick();
    truthy($(f, 'late').disabled, 'a condition added to the form applies');
    $(f, 'late').setAttribute('u2-disableif', 'b=y');
    await tick();
    truthy(!$(f, 'late').disabled, 'a changed condition applies');
    f.elements.b.setAttribute('name', 'c');
    $(f, 'late').setAttribute('u2-disableif', 'c=x');
    await tick();
    truthy($(f, 'late').disabled, 'a renamed field applies');
    f.elements.c.setAttribute('value', 'z');
    await tick();
    truthy(!$(f, 'late').disabled, 'a changed value attribute applies');
});

test('moving between forms', async () => {
    const one = await form(`<input name=a value=x><input id=moved u2-disableif="a=x">`);
    const two = await form(`<input name=a value=y>`);
    truthy($(one, 'moved').disabled, 'in the first form: a=x');
    two.append($(one, 'moved'));
    await tick();
    truthy(!$(two, 'moved').disabled, 'moved into the second form: its a counts');
    two.id = 'second';
    one.insertAdjacentHTML('beforeend', `<input id=linked u2-disableif="a=x">`);
    await tick();
    truthy($(one, 'linked').disabled, 'in the first form');
    $(one, 'linked').setAttribute('form', 'second');
    await tick();
    truthy(!$(one, 'linked').disabled, 'given to the second form by its form attribute');
});

test('performance', async () => {
    const form = document.createElement('form');
    form.innerHTML = '<input name=a value=x>' + '<input u2-disableif="a=x">'.repeat(200);
    let built = 0;
    form.addEventListener('formdata', () => built++);
    fixture('').append(form);
    await tick();
    truthy(built <= 3, `200 conditions added at once: ${built} FormData, not one per condition`);
    truthy([...form.elements].filter(el => el.disabled).length === 200, 'and all of them applied');
    // the growth, not the milliseconds (a busy machine slows both): 4 × the conditions should take about 4 × the time, not 16 ×
    const run = async conditions => {
        const f = document.createElement('form');
        f.innerHTML = '<input name=a value=x>' + '<input u2-disableif="a=x">'.repeat(conditions);
        fixture('').append(f);
        await tick();
        const start = performance.now();
        for (let i = 0; i < 100; i++) set(f.elements.a, i % 2 ? 'x' : 'y');
        return performance.now() - start;
    };
    await run(50); // warm up
    const small = await run(50), large = await run(200);
    truthy(large / small < 8, `100 inputs: ${small.toFixed(0)} ms with 50 conditions, ${large.toFixed(0)} ms with 200`);
});

test('invalid conditions', async () => {
    const warnings = watchConsole('warn');
    const f = await form(`
        <input name=a>
        <input id=missing u2-disableif="nope" disabled>
        <input id=combined u2-disableif="!a=x" disabled>`);
    for (const v of ['x', 'y', 'z']) set(f.elements.a, v);
    const count = (text) => warnings.filter(w => w.text.includes(text)).length;
    truthy(!$(f, 'missing').disabled && count('"nope" not found') === 1, 'an unknown field warns once and counts as empty');
    truthy($(f, 'combined').disabled && count('cannot be combined') === 1, '"!" with an operator warns once and leaves the element alone');
    $(f, 'missing').setAttribute('u2-disableif', 'nix');
    await tick();
    truthy(count('"nix" not found') === 1, 'a new problem warns again');
});

