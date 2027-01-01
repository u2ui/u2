import { test, truthy, equal, near, fixture, until, key, tick, frame, user, watchConsole, after } from '../../../u2/tests/harness.js';
import { accessible, accessibleName } from '../../../u2/tests/a11y.js';
import { importCss } from '../../../u2/utils.js';
import U2Combobox from '../combobox.js';
import U2Fields from '../../fields/fields.js';
import { customAttributes } from '../../../js/customAttribute/customAttribute.js';
import store from '../../../attr/store/store.js';
import confirm from '../../../attr/confirm/confirm.js';
import disableif from '../../../attr/disableif/disableif.js';
customElements.define('u2-combobox', U2Combobox);
customElements.define('u2-fields', U2Fields);
customAttributes.define('u2-store', store);
customAttributes.define('u2-confirm', confirm);
customAttributes.define('u2-disableif', disableif);
await importCss(new URL('../combobox.css', import.meta.url).href);
document.documentElement.lang = 'en';

const parts = box => ({
    box,
    field: box.querySelector('[role=combobox]'),
    select: box.querySelector('select'),
    popup: box.querySelector('.-popup'),
    list: box.querySelector('[role=listbox]'),
    message: box.querySelector('.-message'),
    status: box.querySelector('[role=status]'),
});
const ready = async html => {
    const el = fixture(html), box = el.localName === 'u2-combobox' ? el : el.querySelector('u2-combobox');
    await until(() => box.querySelector('.-popup'), 'set up');
    return { root: el, ...parts(box) };
};
const isOpen = c => c.popup.matches(':popover-open');
const shown = c => [...c.list.querySelectorAll('[role=option]')].map(el => el.textContent);
const active = c => document.getElementById(c.field.getAttribute('aria-activedescendant'))?.textContent;
const option = (c, text) => [...c.list.querySelectorAll('[role=option]')].find(el => el.textContent === text);
const chips = c => [...c.box.querySelectorAll('.-chip')].map(el => el.firstChild.data);
const values = c => Array.from(c.select.selectedOptions, o => o.value);
/** typed, as the browser reports it */
const type = (c, text) => {
    c.field.focus();
    c.field.value = text;
    c.field.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
};
const record = (el, ...types) => {
    const log = [];
    for (const type of types) el.addEventListener(type, e => log.push(`${type}:${e.target.name}=${e.target.value}`));
    return log;
};
const json = data => new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });
const mockFetch = answer => {
    const real = globalThis.fetch, urls = [];
    globalThis.fetch = (url, init) => { urls.push(String(url)); return Promise.resolve(answer(new URL(url), init)); };
    after(() => globalThis.fetch = real);
    return urls;
};

const FREE = '<u2-combobox><input name=city aria-label=City list=cities><datalist id=cities><option>Basel<option>Bern<option>Zürich</datalist></u2-combobox>';
const ONE = '<u2-combobox><select name=country aria-label=Country><option value="">Choose<option value=ch>Switzerland<option value=se>Sweden<option value=at>Austria</select></u2-combobox>';
const MANY = '<u2-combobox><select name=color aria-label=Color multiple><option selected>red<option>green<option>blue</select></u2-combobox>';


/* free text */

test('input: becomes a combobox, the list of the browser is off', async () => {
    const c = await ready(FREE);
    equal(c.field.name, 'city');
    equal([c.field.role, c.field.ariaExpanded, c.field.getAttribute('aria-controls')], ['combobox', 'false', c.list.id]);
    key(c.field, 'ArrowDown');
    truthy(!c.field.hasAttribute('list'));
    equal(shown(c), ['Basel', 'Bern', 'Zürich']);
});

test('input: typing filters, without case and accents', async () => {
    const c = await ready(FREE);
    type(c, 'ZUR');
    truthy(isOpen(c));
    equal(c.field.ariaExpanded, 'true');
    equal(shown(c), ['Zürich']);
    type(c, 'b');
    equal(shown(c), ['Basel', 'Bern']);
});

test('input: every word counts, in any order, and the value finds too', async () => {
    const c = await ready('<u2-combobox><input aria-label=x><datalist><option value=CH-ZH>Canton of Zurich<option value=CH-BE>Canton of Bern</datalist></u2-combobox>');
    type(c, 'zur cant');
    equal(shown(c), ['Canton of Zurich']);
    type(c, 'be');
    equal(shown(c), ['Canton of Bern']);
    key(c.field, 'ArrowDown');
    key(c.field, 'Enter');
    equal(c.field.value, 'CH-BE', 'as in the browser the value is written');
});

test('input: any text stays, Enter does not take a suggestion nobody moved to', async () => {
    const c = await ready(FREE);
    type(c, 'Ber');
    equal(active(c), undefined);
    equal(key(c.field, 'Enter').defaultPrevented, false, 'the form may submit');
    truthy(!isOpen(c));
    c.field.blur();
    equal(c.field.value, 'Ber');
});

test('input: nothing to suggest, no popup', async () => {
    const c = await ready(FREE);
    type(c, 'xyz');
    truthy(!isOpen(c));
    type(c, 'x');
    type(c, '');
    truthy(isOpen(c), 'opens again');
});

test('input: arrows and Enter choose, input and change are reported once', async () => {
    const c = await ready(FREE);
    type(c, 'b');
    const log = record(c.box, 'input', 'change');
    key(c.field, 'ArrowDown');
    key(c.field, 'ArrowDown');
    equal(active(c), 'Bern');
    truthy(key(c.field, 'Enter').defaultPrevented);
    equal(c.field.value, 'Bern');
    equal(log, ['input:city=Bern', 'change:city=Bern']);
    truthy(!isOpen(c));
    equal(c.field.ariaExpanded, 'false');
});

test('input: options a script changes in the datalist are seen', async () => {
    const c = await ready(FREE);
    c.box.querySelector('datalist').append(new Option('Brig'));
    type(c, 'br');
    equal(shown(c), ['Brig']);
});

test('input: readonly and disabled do not open', async () => {
    const c = await ready(FREE);
    c.field.readOnly = true;
    key(c.field, 'ArrowDown');
    truthy(!isOpen(c));
    c.field.readOnly = false;
    c.field.disabled = true;
    c.box.open();
    truthy(!isOpen(c));
});


/* keys */

test('arrows wrap around, ArrowUp opens at the end, disabled options are left out', async () => {
    const c = await ready('<u2-combobox><select aria-label=x multiple><option disabled>a<option>b<option>c<option disabled>d</select></u2-combobox>');
    c.field.focus();
    key(c.field, 'ArrowUp');
    equal(active(c), 'c');
    key(c.field, 'ArrowDown');
    equal(active(c), 'b');
    key(c.field, 'ArrowUp');
    equal(active(c), 'c');
});

test('Alt+ArrowDown opens without moving, Alt+ArrowUp closes', async () => {
    const c = await ready(MANY);
    c.field.focus();
    key(c.field, 'ArrowDown', { altKey: true });
    truthy(isOpen(c));
    equal(active(c), undefined);
    key(c.field, 'ArrowUp', { altKey: true });
    truthy(!isOpen(c));
});

test('keys of an input method editor are left alone', async () => {
    const c = await ready(FREE);
    type(c, 'b');
    key(c.field, 'ArrowDown');
    key(c.field, 'Enter', { isComposing: true });
    equal(c.field.value, 'b');
    truthy(isOpen(c));
});

test('Home and End stay with the caret', async () => {
    const c = await ready(FREE);
    type(c, 'b');
    equal(key(c.field, 'Home').defaultPrevented, false);
    equal(key(c.field, 'End').defaultPrevented, false);
});


/* one of the options */

test('select: the field shows the label, the select keeps the value', async () => {
    const c = await ready(`<form>${ONE}</form>`);
    equal([c.field.value, c.field.placeholder, c.field.name], ['', 'Choose', '']);
    type(c, 'swe');
    equal(active(c), 'Sweden', 'the first match is active');
    const log = record(c.root, 'input', 'change');
    key(c.field, 'Enter');
    equal(c.field.value, 'Sweden');
    equal(log, ['input:country=se', 'change:country=se']);
    equal([...new FormData(c.root)], [['country', 'se']], 'nothing but the select is submitted');
});

test('select: typing is not reported to the form', async () => {
    const c = await ready(`<form>${ONE}</form>`);
    const log = record(c.root, 'input', 'change');
    type(c, 'sw');
    c.field.dispatchEvent(new Event('change', { bubbles: true }));
    equal(log, []);
});

test('select: what is not an option is taken back', async () => {
    const c = await ready(ONE);
    c.box.value = 'ch';
    type(c, 'Nowhere');
    equal(c.message.textContent, 'Nothing found');
    truthy(key(c.field, 'Enter').defaultPrevented, 'not submitted like this');
    c.field.blur();
    equal([c.field.value, c.select.value], ['Switzerland', 'ch']);
});

test('select: a label typed in full is chosen when leaving', async () => {
    const c = await ready(ONE);
    type(c, 'austria');
    c.field.blur();
    equal([c.field.value, c.select.value], ['Austria', 'at']);
});

test('select: emptied, it is cleared only if there is an empty option', async () => {
    const c = await ready(ONE);
    c.box.value = 'ch';
    type(c, '');
    c.field.blur();
    equal([c.field.value, c.select.value], ['', '']);
    const d = await ready('<u2-combobox><select aria-label=x><option>a<option>b</select></u2-combobox>');
    type(d, '');
    d.field.blur();
    equal([d.field.value, d.select.value], ['a', 'a']);
});

test('select: opened without typing it lists all, at the chosen one', async () => {
    const c = await ready(ONE);
    c.box.value = 'se';
    c.box.open();
    equal(shown(c).length, 4);
    equal(active(c), 'Sweden');
    equal(c.list.querySelector('[aria-selected=true]').textContent, 'Sweden');
});

test('select: choosing the same again reports nothing', async () => {
    const c = await ready(ONE);
    c.box.value = 'se';
    const log = record(c.box, 'change');
    c.box.open();
    key(c.field, 'Enter');
    equal(log, []);
    truthy(!isOpen(c));
});

test('select: groups, disabled groups', async () => {
    const c = await ready('<u2-combobox><select aria-label=x><optgroup label=Birds><option>Duck</optgroup><optgroup label=Fish disabled><option>Trout</optgroup></select></u2-combobox>');
    c.box.open();
    equal([...c.list.querySelectorAll('[role=group]')].map(el => el.ariaLabel), ['Birds', 'Fish']);
    equal(option(c, 'Trout').ariaDisabled, 'true');
    option(c, 'Trout').click();
    equal(c.select.value, 'Duck');
});

test('select: added options and disabled are followed', async () => {
    const c = await ready(ONE);
    c.select.append(new Option('Norway', 'no', true, true));
    await until(() => c.field.value === 'Norway');
    c.select.disabled = true;
    await until(() => c.field.disabled);
});

test('select: reset', async () => {
    const c = await ready(`<form>${ONE}</form>`);
    type(c, 'swe');
    key(c.field, 'Enter');
    c.root.reset();
    await until(() => c.field.value === '');
    equal(c.select.value, '');
});

test('select: required, the field is the one that is invalid and focused', async () => {
    const c = await ready(`<form>${ONE.replace('<select', '<select required')}</form>`);
    equal(c.field.ariaRequired, 'true');
    equal(c.root.reportValidity(), false);
    equal(document.activeElement, c.field);
    truthy(c.field.validationMessage);
    type(c, 'swe');
    key(c.field, 'Enter');
    equal(c.root.checkValidity(), true);
});

test('select: required, chosen by a script: no wrong message, the next try submits', async () => {
    const c = await ready(`<form>${ONE.replace('<select', '<select required')}</form>`);
    c.select.value = 'se';
    c.root.reportValidity();
    equal([c.field.validationMessage, c.field.value], ['', 'Sweden']);
    equal(c.root.reportValidity(), true);
});

test('the field is as wide as the element', async () => {
    for (const html of [FREE, ONE]) {
        const c = await ready(html);
        c.box.style.width = '400px';
        equal(c.box.offsetWidth, 400);
        truthy(c.field.offsetWidth > 350, 'fills it');
    }
});

test('as high as a native field, with a row of chips too', async () => {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../../css/classless/full.css', import.meta.url) });
    const loaded = new Promise((resolve, reject) => { link.onload = resolve; link.onerror = reject; });
    document.head.append(link);
    after(() => link.remove());
    await loaded;
    const c = await ready(`<div><input> ${FREE} ${ONE} ${MANY}</div>`);
    const [input, ...boxes] = c.root.querySelectorAll(':scope > input, u2-combobox');
    for (const size of ['', '1.5rem']) {
        c.root.style.fontSize = size;
        for (const box of boxes) near(box.offsetHeight, input.offsetHeight, box.innerHTML.slice(0, 40), 1);
    }
});

test('values: read and set, without an event', async () => {
    const c = await ready(MANY);
    equal(c.box.values, ['red']);
    const log = record(c.box, 'input', 'change');
    c.box.values = ['green', 'blue', 'unknown'];
    equal([c.box.values, chips(c), log], [['green', 'blue'], ['green', 'blue'], []]);
    c.box.values = [];
    equal(chips(c), []);
    type(c, 'gr');
    c.box.values = ['red'];
    equal([chips(c), c.field.value], [['red'], 'gr'], 'typing goes on');
    c.field.blur();
    equal(c.field.value, '');
    const one = await ready(ONE);
    one.box.values = ['se'];
    equal([one.box.value, one.box.values, one.field.value], ['se', ['se'], 'Sweden']);
    const free = await ready(FREE);
    equal(free.box.values, []);
    free.box.value = 'Bern';
    equal([free.field.value, free.box.values], ['Bern', ['Bern']]);
});

test('select: a choice of a script shows with an input event, or once the field is focused', async () => {
    const c = await ready(ONE);
    c.select.value = 'se';
    c.select.dispatchEvent(new Event('input', { bubbles: true }));
    equal(c.field.value, 'Sweden');
    c.select.value = 'ch';
    c.field.focus();
    equal(c.field.value, 'Switzerland');
});

test('nothing sticks out', async () => {
    for (const html of [FREE, ONE, MANY]) {
        const c = await ready(`<div style="width:300px">${html}</div>`);
        c.box.style.width = '100%';
        equal(c.root.scrollWidth, c.root.clientWidth);
    }
});

test('select: autofill of the native one is shown', async () => {
    const c = await ready(ONE);
    c.select.value = 'at';
    c.select.dispatchEvent(new Event('change', { bubbles: true }));
    equal(c.field.value, 'Austria');
});


/* several */

test('multiple: chosen ones are chips, the list stays open', async () => {
    const c = await ready(`<form>${MANY}</form>`);
    equal(chips(c), ['red']);
    c.box.open();
    const log = record(c.root, 'change');
    option(c, 'blue').click();
    truthy(isOpen(c));
    equal(chips(c), ['red', 'blue']);
    equal(new FormData(c.root).getAll('color'), ['red', 'blue']);
    equal(option(c, 'blue').ariaSelected, 'true');
    option(c, 'red').click();
    equal(values(c), ['blue']);
    equal(log.length, 2);
});

test('multiple: after a search the text is gone and everything is listed again', async () => {
    const c = await ready(MANY);
    type(c, 'gre');
    key(c.field, 'Enter');
    equal(c.field.value, '');
    equal(shown(c), ['red', 'green', 'blue']);
    equal(active(c), 'green');
});

test('multiple: remove by its button or Backspace', async () => {
    const c = await ready(MANY.replace('<option>green', '<option selected>green'));
    c.box.querySelector('.-chip > button').click();
    equal(values(c), ['green']);
    type(c, 'x');
    key(c.field, 'Backspace');
    equal(values(c), ['green'], 'text is deleted first');
    type(c, '');
    key(c.field, 'Backspace');
    equal(values(c), []);
    equal(chips(c), []);
});

test('multiple: the field tells what is chosen', async () => {
    const c = await ready(MANY.replace('<option>green', '<option selected>green'));
    equal(c.field.getAttribute('aria-description'), 'red, green');
    equal(c.box.querySelector('.-chip > button').ariaLabel, 'Remove red');
});


/* from elsewhere */

test('src with {query}: the server searches, debounced, only the chosen option is kept', async () => {
    const urls = mockFetch(() => json([{ value: 7, label: 'Anna' }, { value: 8, label: 'Ben' }]));
    const c = await ready('<form><u2-combobox src="/users?q={query}"><select name=user aria-label=User></select></u2-combobox></form>');
    type(c, 'a');
    type(c, 'a&b');
    equal(c.message.textContent, 'Loading …');
    equal(c.popup.ariaBusy, 'true');
    await until(() => shown(c).length === 2);
    equal(urls.map(url => new URL(url).search), ['?q=a%26b']);
    equal(c.message.textContent, '');
    const log = record(c.root, 'change');
    key(c.field, 'ArrowDown');
    key(c.field, 'Enter');
    equal(log, ['change:user=8'], 'also for the first option of an empty select');
    equal([c.field.value, c.select.options.length], ['Ben', 1]);
    c.box.open();
    await until(() => shown(c).length === 2 && !c.popup.ariaBusy);
    option(c, 'Anna').click();
    equal([...c.select.options].map(o => o.value), ['7']);
});

test('src without {query}: loaded once, filtered here; strings will do', async () => {
    const urls = mockFetch(() => json(['de', 'fr', 'it']));
    const c = await ready('<u2-combobox src="/langs.json"><input aria-label=Lang></u2-combobox>');
    c.box.open();
    await until(() => shown(c).length === 3);
    type(c, 'f');
    await until(() => shown(c).length === 1);
    equal(urls.length, 1);
});

test('source: a late answer to an older word is dropped, and its signal aborted', async () => {
    const c = await ready('<u2-combobox><select aria-label=x></select></u2-combobox>');
    const asked = [];
    c.box.source = (query, { signal }) => new Promise(resolve => asked.push({ query, signal, resolve }));
    type(c, 'a');
    await until(() => asked.length === 1);
    type(c, 'ab');
    await until(() => asked.length === 2);
    truthy(asked[0].signal.aborted);
    asked[1].resolve(['new']);
    await until(() => shown(c).length);
    asked[0].resolve(['old']);
    await tick(20);
    equal(shown(c), ['new']);
});

test('source: while it loads Enter takes nothing of the old list', async () => {
    const c = await ready('<u2-combobox><select aria-label=x></select></u2-combobox>');
    c.box.source = query => query ? new Promise(() => {}) : ['old'];
    c.box.open();
    await until(() => shown(c).length);
    type(c, 'n');
    key(c.field, 'Enter');
    equal(c.select.options.length, 0);
});

test('src: an error is told, the next try works', async () => {
    const warnings = watchConsole('warn');
    let broken = true;
    mockFetch(() => broken ? new Response('', { status: 500 }) : json(['ok']));
    const c = await ready('<u2-combobox src="/x.json"><select aria-label=x></select></u2-combobox>');
    c.box.open();
    await until(() => c.message.textContent === 'Could not be loaded');
    equal(warnings.length, 1);
    c.box.close();
    broken = false;
    c.box.open();
    await until(() => shown(c)[0] === 'ok');
});

test('source: markup is sanitized, or the label is shown', async () => {
    const c = await ready('<u2-combobox><select aria-label=x></select></u2-combobox>');
    c.box.source = () => [{ value: 1, label: 'Anna', html: '<b>Anna</b><img src=x onerror="window.hacked=1"><script>window.hacked=1</script>' }, { value: 2, label: '<i>Ben</i>' }];
    c.box.open();
    await until(() => shown(c).length === 2);
    truthy(!c.list.querySelector('script, [onerror]'));
    equal(!!c.list.querySelector('b'), 'setHTML' in Element.prototype);
    equal(c.list.querySelector('i'), null, 'a label is text');
    await tick(50);
    equal(window.hacked, undefined);
});

const answers = async (answer, field = '<select aria-label=x></select>') => {
    const c = await ready(`<u2-combobox>${field}</u2-combobox>`);
    c.box.source = () => answer;
    c.box.open();
    await until(() => shown(c).length || c.message.textContent !== 'Loading …');
    return c;
};
test('source: a description and an image', async () => {
    const c = await answers([{ value: 1, label: 'Login', description: 'Root › <b>Backend</b>', image: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }, { value: 2, label: 'Plain' }]);
    const [el, plain] = c.list.querySelectorAll('[role=option]');
    equal([el.querySelector('.-label').textContent, el.querySelector('.-description').textContent], ['Login', 'Root › <b>Backend</b>'], 'as text');
    equal(el.querySelector('img').alt, '');
    equal(plain.childElementCount, 0);
    truthy(el.querySelector('.-description').getBoundingClientRect().top >= el.querySelector('.-label').getBoundingClientRect().bottom - 1, 'a line of its own');
    accessible(c.box);
    equal(accessibleName(el).replace(/\s+/g, ' '), 'Login Root › <b>Backend</b>');
    el.click();
    equal([c.field.value, c.select.value, c.select.options[0].textContent], ['Login', '1', 'Login']);
});

test('source: usual answers of other services', async () => {
    const two = [{ id: 1, text: 'Anna' }, { id: 2, text: 'Ben' }];
    for (const answer of [two, { results: two, pagination: { more: true } }, { total_count: 2, items: [{ id: 1, name: 'Anna', full_name: 'x' }, { id: 2, name: 'Ben' }] }, { data: two }]) {
        const c = await answers(answer);
        equal(shown(c), ['Anna', 'Ben'], JSON.stringify(answer));
        option(c, 'Ben').click();
        equal(c.select.value, '2');
    }
    const c = await answers(['be', ['Bern', 'Berlin'], ['a city', ''], ['https://x']], '<input aria-label=x>');
    equal(shown(c).map(text => text.trim()), ['Bern a city', 'Berlin']);
    equal(shown(await answers([1, 2])), ['1', '2']);
});

test('source: an answer that is no list of options is an error, not guessed', async () => {
    const warnings = watchConsole('warn');
    for (const answer of [{ features: [{ id: 1 }] }, null, [{ foo: 1 }], [null]]) {
        const c = await answers(answer);
        equal([c.message.textContent, shown(c)], ['Could not be loaded', []], JSON.stringify(answer));
        c.field.blur();
    }
    equal(warnings.length, 4);
});

test('src: all at once, the description is searched too', async () => {
    mockFetch(() => json([{ value: 1, label: 'Login', description: 'Backend' }, { value: 2, label: 'Home' }]));
    const c = await ready('<u2-combobox src="/x.json"><select aria-label=x></select></u2-combobox>');
    type(c, 'back');
    await until(() => shown(c).length === 1);
    equal(c.list.querySelector('.-label').textContent, 'Login');
});

test('only the value is known: the source names it, without an event', async () => {
    const urls = mockFetch(url => json(url.searchParams.get('q') === '146' ? [{ value: 1460, label: 'Wrong' }, { value: 146, label: 'Contact' }] : []));
    const c = await ready('<form><u2-combobox src="/pages?q={query}"><select name=page aria-label=Page><option value=146 selected></option></select></u2-combobox></form>');
    const log = record(c.root, 'input', 'change');
    equal(c.field.value, '146', 'until then the value');
    await until(() => c.field.value === 'Contact');
    equal([...new FormData(c.root)], [['page', '146']]);
    c.field.focus();
    c.field.blur();
    await tick(20);
    equal([urls.length, log], [1, []], 'asked once');
});

test('only the value is known: several, all at once, a source set later, unknown ones', async () => {
    mockFetch(() => json([{ value: 1, label: 'Anna' }, { value: 2, label: 'Ben' }]));
    const c = await ready('<u2-combobox src="/all.json"><select aria-label=x multiple><option value=1 selected></option><option value=2 selected></option><option value=9 selected></option></select></u2-combobox>');
    await until(() => chips(c)[0] === 'Anna');
    equal(chips(c), ['Anna', 'Ben', '9']);
    const d = await ready('<u2-combobox><select aria-label=x><option value=7 selected></option></select></u2-combobox>');
    d.box.source = query => [{ value: 7, label: 'Later ' + query }];
    await until(() => d.field.value === 'Later 7');
});

test('source: closed meanwhile, it stays closed', async () => {
    const c = await ready('<u2-combobox><select aria-label=x></select></u2-combobox>');
    let resolve;
    c.box.source = () => new Promise(r => resolve = r);
    c.box.open();
    await until(() => resolve);
    c.field.blur();
    resolve(['late']);
    await tick(20);
    truthy(!isOpen(c));
    equal(shown(c), []);
});


/* without a field, moved, nested */

test('without a native field an input is created', async () => {
    const c = await ready('<form><u2-combobox name=a value=b placeholder=c required></u2-combobox></form>');
    equal([c.field.localName, c.field.name, c.field.value, c.field.placeholder, c.field.required], ['input', 'a', 'b', 'c', true]);
    equal([...new FormData(c.root)], [['a', 'b']]);
});

test('moved: set up once, still works', async () => {
    const c = await ready(`<div>${ONE}</div>`);
    c.box.open();
    c.root.append(document.createElement('p'), c.box);
    equal(c.box.querySelectorAll('[role=combobox]').length, 1);
    equal(c.box.querySelectorAll('.-popup, .-status').length, 2);
    const d = parts(c.box);
    type(d, 'aus');
    key(d.field, 'Enter');
    equal(c.select.value, 'at');
});

test('removed while open: everything is put back', async () => {
    const c = await ready(FREE);
    type(c, 'b');
    c.box.remove();
    equal([c.field.getAttribute('role'), c.field.getAttribute('list')], [null, 'cities']);
    equal(c.box.querySelector('.-popup'), null);
});

test('in a shadow root: options by id, active option in the same root', async () => {
    const host = fixture('<div></div>');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = FREE;
    const box = root.querySelector('u2-combobox');
    await until(() => box.querySelector('.-popup'));
    const c = parts(box);
    type(c, 'zu');
    key(c.field, 'ArrowDown');
    equal(root.getElementById(c.field.getAttribute('aria-activedescendant')).textContent, 'Zürich');
});

test('several on a page: each has its own list and ids', async () => {
    const c = await ready(`<div>${ONE}${MANY}</div>`);
    const d = parts(c.root.lastElementChild);
    c.box.open();
    d.box.open();
    truthy(!isOpen(c) && isOpen(d), 'the focus moved, the first is closed');
    truthy(c.list.id !== d.list.id);
});


/* dialogs and popovers */

const escape = async c => user.available ? user.press('Escape') : key(c.field, 'Escape');

test('modal dialog: the list is in the top layer, in the dialog, not inert and not cut off', async () => {
    const c = await ready(`<dialog style="overflow:auto; block-size:8rem">${ONE}</dialog>`);
    c.root.showModal();
    truthy(!isOpen(c), 'the focus alone does not open it');
    c.box.open();
    await frame();
    truthy(c.root.contains(c.popup));
    const last = option(c, 'Austria').getBoundingClientRect();
    truthy(last.bottom > c.root.getBoundingClientRect().bottom, 'reaches out of the dialog');
    equal(document.elementFromPoint(last.left + 10, last.top + last.height / 2)?.textContent, 'Austria', 'and can be hit there');
});

test.skip(!user.available, 'modal dialog: real clicks choose', async () => {
    const c = await ready(`<dialog style="overflow:auto; block-size:8rem">${ONE}</dialog>`);
    c.root.showModal();
    await user.click(c.field);
    truthy(isOpen(c));
    await user.click(option(c, 'Austria'));
    equal(c.select.value, 'at');
    truthy(c.root.open);
    equal(document.activeElement, c.field, 'the focus stays');
});

test('modal dialog: Escape closes the list first, then the dialog', async () => {
    const c = await ready(`<dialog>${ONE}</dialog>`);
    c.root.showModal();
    type(c, 'swe');
    await escape(c);
    truthy(!isOpen(c), 'list closed');
    truthy(c.root.open, 'dialog still open');
    equal(c.field.value, '', 'what was typed is taken back');
    if (!user.available) return;
    await user.press('Escape');
    await until(() => !c.root.open);
});

test('dialog closed while the list is open: closed too, and opens again', async () => {
    const c = await ready(`<dialog>${ONE}</dialog>`);
    c.root.showModal();
    c.box.open();
    c.root.close();
    await until(() => !isOpen(c));
    equal(c.field.ariaExpanded, 'false');
    c.root.showModal();
    c.box.open();
    truthy(isOpen(c));
});

test('dialog in a dialog', async () => {
    const c = await ready(`<dialog><p>outer</p><dialog>${ONE}</dialog></dialog>`);
    const inner = c.root.querySelector('dialog');
    c.root.showModal();
    inner.showModal();
    c.box.open();
    await frame();
    const r = option(c, 'Sweden').getBoundingClientRect();
    equal(document.elementFromPoint(r.left + 10, r.top + r.height / 2)?.textContent, 'Sweden');
    await escape(c);
    truthy(inner.open && c.root.open);
});

test.skip(!user.available, 'popover=auto: choosing by pointer and Escape leave it open', async () => {
    const c = await ready(`<div popover style="inset:auto; top:0; left:0">${ONE}</div>`);
    c.root.showPopover();
    await user.click(c.field);
    truthy(isOpen(c));
    await user.click(option(c, 'Sweden'));
    truthy(c.root.matches(':popover-open'), 'not a click outside');
    equal(c.select.value, 'se');
    await user.click(c.field);
    await user.press('Escape');
    truthy(!isOpen(c) && c.root.matches(':popover-open'));
});


/* pointer and form, as a user */

test.skip(!user.available, 'typed, moved and submitted by real keys', async () => {
    const c = await ready(`<form>${FREE}<button>go</button></form>`);
    let sent = 0;
    c.root.addEventListener('submit', e => { e.preventDefault(); sent++; });
    await user.click(c.field);
    await user.type('be');
    await user.press('ArrowDown');
    await user.press('Enter');
    equal([c.field.value, sent], ['Bern', 0], 'the first Enter chooses');
    await user.press('Enter');
    equal(sent, 1, 'the next one submits');
});

test.skip(!user.available, 'a click opens, beside the field it toggles, outside it closes', async () => {
    const c = await ready(`<div>${ONE}<p style="margin-top:20rem">outside</p></div>`);
    await user.click(c.box, { at: [.96, .5] });
    truthy(isOpen(c));
    equal(document.activeElement, c.field);
    await user.click(c.box, { at: [.96, .5] });
    truthy(!isOpen(c));
    await user.click(c.field);
    truthy(isOpen(c));
    await user.click(c.root.querySelector('p'));
    truthy(!isOpen(c));
});

test.skip(!user.available, 'typing replaces the chosen one', async () => {
    const c = await ready(`<div>${ONE}<button>next</button></div>`); // Tab past the last field would leave the page, in Firefox for the tests after this one too
    c.box.value = 'ch';
    await user.click(c.field);
    await user.type('swe');
    equal(c.field.value, 'swe');
    await user.press('Tab');
    equal(c.field.value, 'Switzerland');
});

test.skip(!user.available, 'typing replaces the chosen one: focused by its label, after choosing, after Escape', async () => {
    const c = await ready('<div><label for=country>Country</label> <u2-combobox><select id=country><option value="">Choose<option value=ch>Switzerland<option value=se>Sweden<option value=at>Austria</select></u2-combobox></div>');
    c.box.value = 'ch';
    await user.click(c.root.querySelector('label'));
    await user.type('swe');
    equal(c.field.value, 'swe');
    await user.press('ArrowDown');
    await user.press('Enter');
    equal([c.field.value, c.select.value], ['Sweden', 'se']);
    await user.type('aus');
    equal(c.field.value, 'aus');
    await user.press('Escape');
    equal([c.field.value, c.select.value], ['Sweden', 'se']);
    await user.type('swi');
    equal(c.field.value, 'swi');
});

test.skip(!user.available, 'input: typed and chosen, leaving does not report it again; typed on, it does', async () => {
    const c = await ready(`<div>${FREE}<button>next</button></div>`), log = record(c.root, 'change');
    await user.click(c.field);
    await user.type('be');
    await user.press('ArrowDown');
    await user.press('Enter');
    await user.press('Tab');
    equal(log, ['change:city=Bern']);
    await user.click(c.field);
    await user.press('End');
    await user.type('a');
    await user.press('Tab');
    equal(log, ['change:city=Bern', 'change:city=Berna']);
});

test.skip(!user.available, 'hover makes an option active', async () => {
    const c = await ready(ONE);
    c.box.open();
    await user.hover(option(c, 'Sweden'));
    await until(() => active(c) === 'Sweden');
});

test.skip(!user.available, 'in a label: a click on an option or a chip does not do more', async () => {
    const c = await ready(`<label>Colors ${MANY.replace(' aria-label=Color', '')}</label>`);
    await user.click(c.field);
    await user.click(option(c, 'green'));
    equal(values(c), ['red', 'green']);
    truthy(isOpen(c));
    await user.click(c.box.querySelector('.-chip > button'));
    equal(values(c), ['green']);
});


/* place */

test('the list is below the field, as wide at least; above where space runs out', async () => {
    const c = await ready(`<div>${ONE}</div>`);
    c.box.style.cssText = 'position:fixed; top:50px; left:50px';
    c.box.open();
    await frame(); await frame();
    let box = c.box.getBoundingClientRect(), list = c.popup.getBoundingClientRect();
    truthy(list.top >= box.bottom, 'below');
    near(list.left, box.left);
    truthy(list.width >= box.width - 1, 'width');
    c.box.close();
    c.box.style.cssText = 'position:fixed; bottom:5px; left:50px';
    c.box.open();
    await frame(); await frame();
    box = c.box.getBoundingClientRect(), list = c.popup.getBoundingClientRect();
    truthy(list.bottom <= box.top, 'above');
});

test('what was typed is highlighted', async () => {
    if (!globalThis.Highlight) return;
    const c = await ready(FREE);
    type(c, 'ur');
    const ranges = [...CSS.highlights.get('u2-combobox')];
    equal(ranges.map(String), ['ür']);
    c.box.close();
    truthy(!CSS.highlights.has('u2-combobox'));
});


/* styles of the page */

const styles = (el, pseudo) => { const s = getComputedStyle(el, pseudo); return Object.fromEntries([...s].map(name => [name, s.getPropertyValue(name)])); };
const pageCss = css => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    document.adoptedStyleSheets.push(sheet);
    after(() => document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== sheet));
};
const LOUD = 'box-shadow:3px 3px brown; background:linear-gradient(red, yellow); border:5px dashed lime; padding:9px; margin:9px; height:70px; width:100%; transform:rotate(3deg); filter:blur(1px); text-transform:uppercase; display:block; opacity:.5';

test('styles for every input or button do not reach the field and the chips', async () => {
    const c = await ready(`<form>${MANY}</form>`);
    const button = c.box.querySelector('.-chip > button');
    const before = [styles(c.field), styles(button), styles(c.box)];
    c.root.className = 'app';
    pageCss(`input { ${LOUD} } form input[type=text] { ${LOUD} } button { ${LOUD} } form button[type=button] { ${LOUD} }
        .app :is(input:not([type=checkbox], [type=radio]), textarea):not([hidden]) { ${LOUD} } .app .-chip button:not([hidden]) { ${LOUD} }`); // as the theme of an app
    const now = [styles(c.field), styles(button), styles(c.box)];
    before.forEach((was, i) => equal(Object.keys(was).filter(name => was[name] !== now[i][name]), [], ['field', 'chip button', 'box'][i]));
});

test('a native input keeps the styles of the page', async () => {
    const c = await ready(FREE);
    pageCss('input { box-shadow: 3px 3px brown }');
    truthy(getComputedStyle(c.field).boxShadow !== 'none');
});

test('the element is styled, its field takes the text styles and nothing else, not even what is !important', async () => {
    const c = await ready(`<div id=page>${ONE}</div>`), { paddingTop, height } = getComputedStyle(c.field);
    pageCss(`#page input[type=text] { ${LOUD.replaceAll(';', ' !important;')} !important } u2-combobox { color: rgb(4, 5, 6); letter-spacing: 2px; border: 3px solid; width: 300px }`);
    const now = getComputedStyle(c.field);
    equal([now.color, now.letterSpacing], ['rgb(4, 5, 6)', '2px']);
    equal([now.boxShadow, now.backgroundImage, now.borderTopWidth, now.paddingTop, now.height], ['none', 'none', '0px', paddingTop, height]);
    const box = getComputedStyle(c.box);
    equal([box.borderTopWidth, box.width], ['3px', '300px'], 'the box needs no stronger selector');
});


/* with other modules, to look at: combinations.html */

const plain = html => html.replace(/ aria-label=\w+/, '');
const rows = c => [...c.root.querySelector('u2-fields').shadowRoot.querySelectorAll('label')].map(label =>
    [...label.children].map(slot => slot.assignedNodes().map(node => node.localName ?? node.data.trim()).join()));

test('u2-fields: a field as any other, what is before it is its label', async () => {
    const c = await ready(`<form><u2-fields>Name <input name=a> Country ${plain(ONE)} City ${plain(FREE)}</u2-fields></form>`);
    await until(() => rows(c).length === 3, () => JSON.stringify(rows(c)));
    equal(rows(c), [['Name', 'input'], ['Country', 'u2-combobox'], ['City', 'u2-combobox']]);
    equal(c.root.querySelector('u2-fields').values, { a: '', country: '', city: '' });
});

test.skip(!user.available, 'u2-fields: a click on the label focuses the field, and does not open it', async () => {
    const c = await ready(`<form><u2-fields>Country ${plain(ONE)}</u2-fields></form>`);
    await until(() => rows(c).length === 1);
    await user.click(c.root.querySelector('u2-fields').shadowRoot.querySelector('[part=label]'), { at: [.1, .5] });
    equal(document.activeElement, c.field);
    truthy(!isOpen(c));
});

test('u2-fields: does not keep the options on one line', async () => {
    const c = await ready(`<form><u2-fields>Country ${plain(ONE)}</u2-fields></form>`);
    equal(getComputedStyle(c.list).whiteSpace, 'normal');
});

// u2-fields names only native fields; u2-input has the same gap
test.todo('u2-fields: its label names the field', async () => {
    const c = await ready(`<form><u2-fields>Land ${plain(ONE)}</u2-fields></form>`);
    await tick(50);
    equal(accessibleName(c.field), 'Land');
});

const stored = (id, data) => {
    sessionStorage.setItem('u2-store-form-' + id, JSON.stringify(data));
    after(() => sessionStorage.removeItem('u2-store-form-' + id));
};
test('u2-store: what is chosen is stored', async () => {
    stored('cs1', {});
    const c = await ready(`<form id=cs1 u2-store>${ONE}${MANY}${FREE}</form>`);
    const [, many, free] = [...c.root.querySelectorAll('u2-combobox')].map(parts);
    type(c, 'swe');
    key(c.field, 'Enter');
    many.box.open();
    option(many, 'blue').click();
    type(free, 'Bern');
    equal(JSON.parse(sessionStorage.getItem('u2-store-form-cs1')), { country: 'se', color: ['red', 'blue'], city: 'Bern' });
});
test('u2-store: free text is restored', async () => {
    stored('cs2', { city: 'Bern' });
    const c = await ready(`<form id=cs2 u2-store>${FREE}</form>`);
    await until(() => c.field.value === 'Bern');
});
// u2-store sets the values without an event (docs/feedback/issues.md): the select has them, the field does not show them
test.todo('u2-store: a restored choice is shown', async () => {
    stored('cs3', { country: 'se', color: ['green', 'blue'] });
    const c = await ready(`<form id=cs3 u2-store>${ONE}${MANY}</form>`);
    await until(() => c.select.value === 'se', 'restored in the select');
    await tick(50);
    equal([c.field.value, chips(parts(c.root.lastElementChild))], ['Sweden', ['green', 'blue']]);
});

test('u2-disableif: a choice decides over other fields', async () => {
    const c = await ready(`<form>${ONE}<button u2-disableif="!country">go</button></form>`);
    const button = c.root.querySelector('button[u2-disableif]');
    await until(() => button.disabled);
    type(c, 'swe');
    truthy(button.disabled, 'typing alone is no choice');
    key(c.field, 'Enter');
    truthy(!button.disabled);
});
test('u2-disableif: on the native field it disables the combobox', async () => {
    const c = await ready(`<form>${ONE}${MANY.replace('<select', '<select u2-disableif="country!=ch"')}${FREE.replace('<input', '<input u2-disableif="!country"')}</form>`);
    const [, many, free] = [...c.root.querySelectorAll('u2-combobox')].map(parts);
    await until(() => many.field.disabled && free.field.disabled);
    many.box.querySelector('.-chip > button').click();
    equal(chips(many), ['red'], 'chips cannot be removed');
    many.box.open();
    truthy(!isOpen(many));
    type(c, 'switz');
    key(c.field, 'Enter');
    await until(() => !many.field.disabled && !free.field.disabled);
    equal(getComputedStyle(many.box).opacity, '1');
});

const question = () => document.querySelector('dialog[open]');
test.skip(!user.available, 'u2-confirm: the first Enter chooses, the second asks, then it is sent', async () => {
    const c = await ready(`<form u2-confirm="Really?">${ONE}<button>go</button></form>`);
    const sent = [];
    c.root.addEventListener('submit', e => { e.preventDefault(); sent.push([...new FormData(c.root)].join()); });
    await user.click(c.field);
    await user.type('swe');
    await user.press('Enter');
    await tick(100);
    truthy(!question(), 'choosing asks nothing');
    await user.press('Enter');
    await until(question, 'asked');
    truthy(!isOpen(c));
    equal(sent, []);
    await user.click([...question().querySelectorAll('button')].find(b => b.textContent.trim() === 'OK') ?? question().querySelector('button'));
    await until(() => sent.length);
    equal(sent, ['country,se']);
    await until(() => !question());
});
test.skip(!user.available, 'u2-confirm: a required field comes before the question', async () => {
    const c = await ready(`<form u2-confirm="Really?">${ONE.replace('<select', '<select required')}<button>go</button></form>`);
    c.root.addEventListener('submit', e => e.preventDefault());
    await user.click(c.root.querySelector(':scope > button'));
    await tick(100);
    truthy(!question());
    equal(document.activeElement, c.field);
});


/* accessibility */

test('accessible: closed and open, all kinds', async () => {
    for (const html of [FREE, ONE, MANY]) {
        const c = await ready(html);
        accessible(c.box);
        c.field.focus();
        key(c.field, 'ArrowDown');
        accessible(c.box);
        c.field.blur();
    }
});

test('accessible: the name comes from any kind of label, without list and chips', async () => {
    const plain = MANY.replace(' aria-label=Color', '');
    for (const html of [
        `<label>Color ${plain}</label>`,
        `<div><label for=s>Color</label>${plain.replace('<select', '<select id=s')}</div>`,
        `<div><b id=b>Color</b>${plain.replace('<select', '<select aria-labelledby=b')}</div>`,
        `<label>Color <u2-combobox><input><datalist><option>red</datalist></u2-combobox></label>`,
    ]) {
        const c = await ready(html);
        c.field.focus();
        key(c.field, 'ArrowDown');
        equal(accessibleName(c.field), 'Color', html);
        equal(c.list.ariaLabel || '', html.includes('labelledby') ? c.list.ariaLabel : 'Color');
        c.field.blur();
    }
});

test('accessible: a click on <label for> focuses the field', async () => {
    const c = await ready(`<div><label for=s>Country</label>${ONE.replace('<select', '<select id=s')}</div>`);
    c.root.querySelector('label').click();
    equal(document.activeElement, c.field);
});

test('accessible: the number of results is announced, in the language of the page', async () => {
    const c = await ready(`<div lang=de>${ONE}</div>`);
    type(c, 'sw');
    equal(c.status.textContent, '2 verfügbar');
    type(c, 'xyz');
    equal(c.status.textContent, 'Nichts gefunden');
});
