import { test, truthy, equal, fixture, until, key } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import U2Accordion from '../accordion.js';
customElements.define('u2-accordion', U2Accordion);

const markup = `<u2-accordion>
    <h3>One</h3><p>first</p><p>more first</p>
    <h3>Two</h3><p>second</p>
    <h3>Three</h3><p>third</p>
</u2-accordion>`;
const items = acc => [...acc.shadowRoot.getElementById('items').children];
const trigger = (acc, i) => items(acc)[i].querySelector('.trigger');
const expanded = acc => items(acc).map(item => item.querySelector('.trigger').ariaExpanded === 'true' ? 1 : 0).join('');
const click = el => el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));

test('one item per heading of the highest level, collapsed', () => {
    const acc = fixture(markup);
    equal(items(acc).length, 3);
    equal(expanded(acc), '000');
    equal(items(acc).map(i => i.querySelector('.wrapper').hidden), ['until-found', 'until-found', 'until-found']);
});

test('the content up to the next heading belongs to it', () => {
    const acc = fixture(markup);
    const [title, content] = ['.title', '.content'].map(s => items(acc)[0].querySelector(s).assignedNodes().filter(n => n.nodeType === 1));
    equal(title.map(n => n.textContent), ['One']);
    equal(content.map(n => n.textContent), ['first', 'more first']);
});

test('lower headings stay inside the content', () => {
    const acc = fixture('<u2-accordion><h2>A</h2><h3>sub</h3><p>a</p><h2>B</h2><p>b</p></u2-accordion>');
    equal(items(acc).length, 2);
    equal(items(acc)[0].querySelector('.content').assignedNodes().filter(n => n.nodeType === 1).map(n => n.textContent), ['sub', 'a']);
});

test('a click toggles, items are independent', () => {
    const acc = fixture(markup);
    click(trigger(acc, 0));
    click(trigger(acc, 2));
    equal(expanded(acc), '101');
    equal(items(acc)[0].querySelector('.wrapper').hidden, false);
    click(trigger(acc, 0));
    equal(expanded(acc), '001');
});

test('single: opening one closes the others', () => {
    const acc = fixture(markup.replace('<u2-accordion>', '<u2-accordion single>'));
    click(trigger(acc, 0));
    click(trigger(acc, 1));
    equal(expanded(acc), '010');
});

test('keyboard: Enter/Space toggle, arrows, Home and End move the focus', () => {
    const acc = fixture(markup);
    trigger(acc, 0).focus();
    key(trigger(acc, 0), 'Enter');
    equal(expanded(acc), '100');
    key(trigger(acc, 0), ' ');
    equal(expanded(acc), '000');
    key(trigger(acc, 0), 'ArrowDown');
    equal(acc.shadowRoot.activeElement, trigger(acc, 1));
    key(trigger(acc, 1), 'End');
    equal(acc.shadowRoot.activeElement, trigger(acc, 2));
    key(trigger(acc, 2), 'Home');
    equal(acc.shadowRoot.activeElement, trigger(acc, 0));
});

test('accessible: button triggers that control their region', () => {
    const acc = fixture(markup);
    const t = trigger(acc, 1), region = items(acc)[1].querySelector('.wrapper');
    equal([t.role, region.role], ['button', 'region']);
    equal(t.getAttribute('aria-controls'), region.id);
    equal(region.getAttribute('aria-labelledby'), t.id);
});

test('items follow added and removed headings', async () => {
    const acc = fixture(markup);
    acc.insertAdjacentHTML('beforeend', '<h3>Four</h3><p>fourth</p>');
    await until(() => items(acc).length === 4, 'added');
    acc.querySelector('h3').remove();
    await until(() => items(acc).length === 3, 'removed');
    equal(items(acc)[0].querySelector('.title').assignedNodes()[0].textContent, 'Two');
});

test.todo('find in page: an item the browser reveals is marked expanded', () => {
    const acc = fixture(markup);
    const wrapper = items(acc)[1].querySelector('.wrapper');
    wrapper.dispatchEvent(new Event('beforematch', { bubbles: true, composed: true })); // the browser reveals it: hidden goes
    wrapper.hidden = false;
    equal(expanded(acc), '010');
});

test('accessible, collapsed and expanded', async () => {
    const acc = fixture(markup);
    accessible(acc);
    click(trigger(acc, 1));
    accessible(acc);
});
