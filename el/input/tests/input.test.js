import { test, truthy, equal, fixture, until, key, tick, user } from '../../../u2/tests/harness.js';
import { accessible, todoName } from '../../../u2/tests/a11y.js';
import '../input.js';

const shadow = (el, s) => el.shadowRoot.querySelector(s);
const formData = form => Object.fromEntries(new FormData(form));
const fire = (el, type = 'input') => el.dispatchEvent(new Event(type, { bubbles: true }));

test('wraps the field inside, value and form value follow it', async () => {
    const form = fixture('<form><u2-input name=city><input value=Bern></u2-input></form>');
    const el = form.firstElementChild;
    equal(el.value, 'Bern');
    equal(el.type, 'text', 'the type of the field');
    equal(formData(form).city, 'Bern', 'takes part in the form');
    el.realInput.value = 'Basel';
    fire(el.realInput);
    equal(formData(form).city, 'Basel');
    equal(el.form, form);
});

test('without a field one is created from the type', async () => {
    const root = fixture('<u2-input type=text value=a></u2-input><u2-input type=textarea></u2-input><u2-input type=stepper></u2-input>').parentNode;
    const [text, area, stepper] = root.children;
    equal([text.realInput.localName, text.realInput.type], ['input', 'text']);
    equal(area.realInput.localName, 'textarea');
    equal(stepper.realInput.type, 'number');
    truthy(text.fallbackActive);
});

test('the input event of the field bubbles from the element too (with a name)', () => {
    const el = fixture('<u2-input name=x><input></u2-input>');
    let fromHost = 0;
    el.parentNode.addEventListener('input', e => e.target === el && fromHost++);
    fire(el.realInput);
    equal(fromHost, 1);
});

test('stepper: the buttons step the number and fire input', async () => {
    const el = fixture('<u2-input type=stepper><input type=number value=2 step=0.5 max=3></u2-input>');
    const up = await until(() => shadow(el, '.up'));
    let inputs = 0;
    el.realInput.addEventListener('input', () => inputs++);
    await tick();
    up.click();
    equal(el.value, '2.5');
    up.click(); up.click();
    equal(el.value, '3', 'not over max');
    shadow(el, '.down').click();
    equal(el.value, '2.5');
    equal(inputs, 4);
});

test('password: the button shows and hides it', async () => {
    const el = fixture('<u2-input type=password><input type=password value=secret></u2-input>');
    const button = await until(() => shadow(el, 'button[part~=visibility]'));
    await tick();
    button.click();
    equal(el.realInput.type, 'text');
    equal(button.ariaLabel, 'hide password');
    button.click();
    equal(el.realInput.type, 'password');
});

test('checkbox: on/off values, also in the form', async () => {
    const form = fixture('<form><u2-input type=checkbox name=agree on=yes off=no></u2-input></form>');
    const el = form.firstElementChild;
    const box = await until(() => shadow(el, '#checkbox'));
    await until(() => el.realInput.value === 'no', 'off by default');
    box.click();
    equal(el.realInput.value, 'yes');
    equal(formData(form).agree, 'yes');
    box.click();
    equal(formData(form).agree, 'no');
});

test('checkbox: checked attribute', async () => {
    const el = fixture('<u2-input type=checkbox checked></u2-input>');
    const box = await until(() => shadow(el, '#checkbox'));
    await until(() => box.checked, 'checked');
    equal(el.value, 'on');
});

test('select: options from a datalist, the value is selected', async () => {
    fixture('<datalist id=input-cities><option value=be label=Bern><option value=zh>Zürich</option></datalist>');
    const el = fixture('<u2-input type=select list=input-cities value=zh></u2-input>');
    await until(() => el.realInput.options.length === 2, () => `filled (${[...el.realInput.options].map(o => o.value + ':' + o.textContent)})`);
    equal([...el.realInput.options].map(o => [o.value, o.textContent]), [['be', 'Bern'], ['zh', 'Zürich']]);
    equal(el.value, 'zh');
});

test('select: a value that is not among the options is added', async () => {
    fixture('<datalist id=input-few><option value=a></datalist>');
    const el = fixture('<u2-input type=select list=input-few value=other></u2-input>');
    await until(() => el.realInput.options.length === 2);
    equal(el.value, 'other');
});

test('select: remote options from src, cached', async () => {
    const src = 'data:application/json,' + encodeURIComponent(JSON.stringify(['red', { value: 'g', label: 'green' }]));
    const el = fixture(`<u2-input type=select src="${src}"></u2-input>`);
    await until(() => el.realInput.options.length === 2, 'loaded');
    equal([...el.realInput.options].map(o => o.textContent), ['red', 'green']);
    const again = fixture(`<u2-input type=select src="${src}"></u2-input>`);
    await until(() => again.realInput.options.length === 2, 'from the cache');
});

test('select: cached remote options are not changed by local ones', async () => {
    const src = 'data:application/json,' + encodeURIComponent('["x"]');
    fixture('<datalist id=input-local><option value=y></datalist>');
    const first = fixture(`<u2-input type=select src="${src}"></u2-input>`);
    await until(() => first.realInput.options.length === 1);
    for (let i = 0; i < 2; i++) {
        const el = fixture(`<u2-input type=select src="${src}" list=input-local></u2-input>`);
        await until(() => el.realInput.options.length);
        equal([...el.realInput.options].map(o => o.value), ['x', 'y'], `round ${i}`);
    }
});

test('file: added files are listed and removable', async () => {
    const el = fixture('<u2-input type=file></u2-input>');
    await until(() => shadow(el, '#previewTable'));
    await tick();
    const list = new DataTransfer();
    list.items.add(new File(['hello'], 'a.txt', { type: 'text/plain' }));
    list.items.add(new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'b.svg', { type: 'image/svg+xml' }));
    el.realInput.files = list.files;
    fire(el.realInput, 'change');
    const rows = el.shadowRoot.querySelectorAll('#previewTable tr');
    equal([...rows].map(r => r.querySelector('.name').textContent), ['a.txt', 'b.svg']);
    truthy(rows[1].querySelector('img'), 'an image gets a preview');
    equal(shadow(el, '#num').textContent, '2');
    rows[0].querySelector('.remove').click();
    equal([...el.realInput.files].map(f => f.name), ['b.svg']);
});

test('a file name with markup is shown as text', async () => {
    const el = fixture('<u2-input type=file></u2-input>');
    await until(() => shadow(el, '#previewTable'));
    const list = new DataTransfer();
    list.items.add(new File(['x'], '<img src=x onerror=alert(1)>.txt'));
    el.realInput.files = list.files;
    fire(el.realInput, 'change');
    truthy(!el.shadowRoot.querySelector('#previewTable img'));
});

test('setPicker(): a toggle button, Alt+ArrowDown opens, Escape closes', async () => {
    const el = fixture('<u2-input><input></u2-input>');
    const picker = document.createElement('div');
    picker.textContent = 'choose';
    el.setPicker(picker);
    const button = shadow(el, '#picker-trigger');
    equal(button.getAttribute('aria-controls'), picker.id);
    button.click();
    await until(() => picker.matches(':popover-open'), 'opened by the button');
    equal(button.ariaExpanded, 'true');
    key(el.realInput, 'Escape');
    truthy(!picker.matches(':popover-open'), 'Escape');
    key(el.realInput, 'ArrowDown', { altKey: true });
    await until(() => picker.matches(':popover-open'), 'Alt+ArrowDown');
});

test('registerType(): a type of your own', async () => {
    customElements.get('u2-input').registerType('upper', class {
        constructor(element) { this.element = element; }
        get fallback() { return '<input>'; }
        get input() { return '<slot></slot><b id=mark>ABC</b>'; }
        get css() { return ''; }
        init() { this.element.realInput.value = 'UP'; }
        cleanup() {}
    });
    const el = fixture('<u2-input type=upper></u2-input>');
    await until(() => el.value === 'UP');
    truthy(shadow(el, '#mark'));
});

test('accessible: every type', async () => {
    const root = fixture(['text', 'textarea', 'stepper', 'password', 'checkbox', 'select', 'file', 'range', 'date']
        .map(t => `<label>${t} <u2-input type=${t} name=${t}></u2-input></label>`).join('')).parentNode;
    await until(() => shadow(root.querySelector('[type=checkbox]'), '#checkbox') && shadow(root.querySelector('[type=file]'), '#browse'));
    await tick(20);
    accessible(root, { ignore: ['name'] });
});

todoName('accessible: a <label> around u2-input names the control inside it, the picker button has a name', async () => {
    const root = fixture('<label>Name <u2-input type=text></u2-input></label><label>Agree <u2-input type=checkbox></u2-input></label>').parentNode;
    await until(() => shadow(root.querySelectorAll('u2-input')[1], '#checkbox'));
    accessible(root);
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'real: stepper buttons, typing, the checkbox', async () => {
    const form = fixture('<form><u2-input type=stepper name=n><input type=number value=1></u2-input><u2-input type=checkbox name=c on=yes off=no></u2-input></form>');
    const [stepper, check] = form.children;
    const up = await until(() => shadow(stepper, '.up'));
    await tick();
    await user.click(up);
    equal(stepper.value, '2');
    await user.click(stepper.realInput);
    await user.press('End');
    await user.type('5');
    equal(stepper.value, '25');
    const box = await until(() => shadow(check, '#checkbox'));
    await tick();
    await user.click(box);
    equal(new FormData(form).get('c'), 'yes');
});
