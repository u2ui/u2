import { test, truthy, equal, fixture, until, watchConsole } from '../../../u2/tests/harness.js';
import U2Bytes from '../bytes.js';
customElements.define('u2-bytes', U2Bytes);

const shown = el => el.shadowRoot.textContent.replace(/[\u00a0\u202f]/g, ' ');
const bytes = (value, lang = 'en') => shown(fixture(`<u2-bytes lang=${lang} value="${value}"></u2-bytes>`));

test('decimal prefixes, 3 significant digits', () => {
    equal(bytes(0), '0 byte');
    equal(bytes(999), '999 byte');
    equal(bytes(1000), '1 kB');
    equal(bytes(1536), '1.54 kB');
    equal(bytes(123456789), '123 MB');
    equal(bytes(5e12), '5 TB');
});

test('the digits attribute', () => {
    equal(shown(fixture('<u2-bytes lang=en digits=1 value=1536></u2-bytes>')), '2 kB');
});

test('invalid digits: a warning and the value without them, not nothing', () => {
    const calls = watchConsole('warn');
    equal(shown(fixture('<u2-bytes lang=en digits=0 value=1536></u2-bytes>')), '1.5 kB');
    truthy(calls.some(c => c.text.includes('u2-bytes')));
});

test('the language of the element: separators, units, spaces', () => {
    equal(bytes(1536, 'de'), '1,54 kB');
    equal(bytes(1, 'de'), '1 Byte');
    equal(bytes(1536, 'fr'), '1,54 ko');
    equal(bytes(1536, 'ru'), '1,54 кб');
    equal(bytes(1536, 'ja'), '1.54kB', 'no space in japanese');
});

test('the content is the value when there is no attribute, and it is observed', async () => {
    const el = fixture('<u2-bytes lang=en>2048</u2-bytes>');
    equal(shown(el), '2.05 kB');
    el.textContent = '3000000';
    await until(() => shown(el) === '3 MB');
});

test('the value property', () => {
    const el = fixture('<u2-bytes lang=en></u2-bytes>');
    equal(el.value, null);
    equal(shown(el), '-', 'empty');
    el.value = 1000;
    equal(el.value, 1000);
    equal(shown(el), '1 kB');
});

test('parts for styling', () => {
    const el = fixture('<u2-bytes lang=en value=1536></u2-bytes>');
    equal([...el.shadowRoot.querySelectorAll('[part]')].map(p => p.getAttribute('part')).filter(p => p !== 'decimal' && p !== 'fraction'), ['integer', 'literal', 'compact', 'unit']);
});

test('not a number: NaN and a warning', () => {
    const calls = watchConsole('warn');
    equal(bytes('lots'), 'NaN');
    truthy(calls.length, 'warned');
});
