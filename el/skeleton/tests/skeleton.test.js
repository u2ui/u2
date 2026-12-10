import { test, truthy, equal, fixture, until } from '../../../u2/tests/harness.js';
import U2Skeleton from '../skeleton.js';
customElements.define('u2-skeleton', U2Skeleton);

const tags = el => [...el.children].map(c => c.localName);

test('the template becomes placeholder elements', async () => {
    const el = fixture('<u2-skeleton template="h2 p p button"></u2-skeleton>');
    await until(() => el.children.length);
    equal(tags(el), ['h2', 'p', 'p', 'button']);
});

test('table(rows x cols) and "-" for a flexible space', async () => {
    const el = fixture('<u2-skeleton template="table(2x3) - button"></u2-skeleton>');
    await until(() => el.children.length);
    const table = el.querySelector('table');
    equal([table.rows.length, table.rows[0].cells.length], [2, 3]);
    equal(el.children[1].style.flexGrow, '1');
});

test('inert: a placeholder cannot be focused or clicked', () => {
    truthy(fixture('<u2-skeleton template="button"></u2-skeleton>').inert);
});

test('a new template replaces the placeholders', async () => {
    const el = fixture('<u2-skeleton template="p"></u2-skeleton>');
    await until(() => el.children.length);
    el.setAttribute('template', 'h1 h1');
    await until(() => el.children.length === 2);
    equal(tags(el), ['h1', 'h1']);
});

test('without a template the content stays', async () => {
    const el = fixture('<u2-skeleton><p>own</p></u2-skeleton>');
    await new Promise(r => requestAnimationFrame(r));
    equal(el.innerHTML, '<p>own</p>');
});

test.todo('the template cannot inject markup', async () => {
    const el = fixture('<u2-skeleton template="img/src=x/onerror=alert(1)"></u2-skeleton>');
    await until(() => el.children.length || el.innerHTML);
    truthy(!el.querySelector('img'), 'only known placeholder tags');
});
