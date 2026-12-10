import { test, truthy, equal, fixture, until } from '../../../u2/tests/harness.js';
import U2Counter from '../counter.js';
customElements.define('u2-counter', U2Counter);

const value = el => Number(el.textContent.replace(/[^\d.-]/g, ''));

test('counts up to its content once in view', async () => {
    const el = fixture('<u2-counter no-grouping>500</u2-counter>');
    const seen = new Set();
    await until(() => (seen.add(el.textContent), value(el) === 500 && seen.size > 2), 'counted up through several values', 4000);
    truthy([...seen].some(v => Number(v) < 500 && Number(v) > 0), 'values in between');
});

test('from: the start value', async () => {
    const el = fixture('<u2-counter no-grouping from=490>500</u2-counter>');
    await until(() => value(el) >= 490 && value(el) < 500, 'starts at 490');
    await until(() => value(el) === 500, 'ends at 500', 4000);
});

test('no-grouping and decimals of the value', async () => {
    const el = fixture('<u2-counter no-grouping>1234</u2-counter>');
    await until(() => el.textContent === '1234', 'no group separator', 4000);
    el.value = '12.50';
    const expected = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, useGrouping: false }).format(12.5); // in the browser's language
    await until(() => el.textContent === expected, () => `two decimals, as given (is ${el.textContent})`, 4000);
});

test('reserves its final width to avoid layout shifts', () => {
    const el = fixture('<u2-counter no-grouping>123456</u2-counter>');
    truthy(parseFloat(el.style.getPropertyValue('--js-final-inline-size')) > 0);
});

test('out of view it shows the final value', async () => {
    const root = fixture('<div style="height:300vh"></div><u2-counter no-grouping>77</u2-counter>').parentNode;
    const el = root.lastElementChild;
    await new Promise(r => setTimeout(r, 100));
    equal(el.textContent, '77');
});

test.todo('formatted in the language of the element', async () => {
    const el = fixture('<u2-counter lang=de>1234.5</u2-counter>');
    await until(() => el.textContent === '1.234,5', () => `German separators (is ${el.textContent})`, 4000);
});
