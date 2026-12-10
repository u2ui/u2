import { test, equal, fixture, until } from '../../../u2/tests/harness.js';
import U2Number from '../number.js';
customElements.define('u2-number', U2Number);

const shown = el => el.shadowRoot.textContent.replace(/[\u00a0\u202f]/g, ' ');
const number = attrs => shown(fixture(`<u2-number ${attrs}></u2-number>`));

test('formatted in the language of the element', () => {
    equal(number('lang=en value=1234567.891'), '1,234,567.891');
    equal(number('lang=de value=1234567.891'), '1.234.567,891');
    equal(number('lang=de-CH value=1234567.5'), new Intl.NumberFormat('de-CH').format(1234567.5), 'a region');
});

test('digits fixes the fraction digits', () => {
    equal(number('lang=en digits=2 value=3.14159'), '3.14');
    equal(number('lang=en digits=2 value=3'), '3.00');
});

test('unit, currency and percent', () => {
    equal(number('lang=en value=12 unit=kilometer'), '12 km');
    equal(number('lang=de-CH value=12.5 currency=CHF digits=2'), 'CHF 12.50');
    equal(number('lang=en value=0.25 percent'), '25%');
});

test('the content is the value, and it is observed', async () => {
    const el = fixture('<u2-number lang=en>1000</u2-number>');
    equal(shown(el), '1,000');
    el.textContent = '2000';
    await until(() => shown(el) === '2,000');
});

test('the value property and an empty value', () => {
    const el = fixture('<u2-number lang=en></u2-number>');
    equal(shown(el), '-');
    el.value = 5;
    equal([el.value, shown(el)], ['5', '5']);
});

test('changes of the language update it', () => {
    const el = fixture('<u2-number lang=en value=1000.5></u2-number>');
    el.lang = 'de';
    equal(shown(el), '1.000,5');
});

test('the closest lang counts', () => {
    equal(shown(fixture('<div lang=de><u2-number value=1.5></u2-number></div>').firstElementChild), '1,5');
});
