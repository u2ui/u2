import { test, truthy, equal, fixture, until, key, user } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import U2Tabs from '../tabs.js';
customElements.define('u2-tabs', U2Tabs);

const markup = `<u2-tabs>
    <h2>One</h2><div>first</div>
    <h2>Two</h2><div>second</div>
    <button>Three</button><div>third</div>
</u2-tabs>`;
const panelsOf = tabs => tabs.tabs.map(tab => tab.nextElementSibling);

test('headings and buttons become tabs, what follows them their panels', () => {
    const tabs = fixture(markup);
    equal(tabs.tabs.map(t => t.textContent), ['One', 'Two', 'Three']);
    truthy(tabs.tabs.every(t => t.slot === 'title' && t.role === 'tab'), 'role=tab in the title slot');
    truthy(tabs.panels.every(p => p.role === 'tabpanel'), 'role=tabpanel');
});

test('the first tab is selected by default, the other panels stay findable', () => {
    const tabs = fixture(markup);
    equal(tabs.selected, 0);
    equal(tabs.tabs.map(t => t.ariaSelected), ['true', 'false', 'false']);
    equal(tabs.tabs.map(t => t.tabIndex), [0, -1, -1], 'roving tabindex');
    equal(panelsOf(tabs).map(p => p.hidden), [false, 'until-found', 'until-found']);
});

test('a click on something inside a tab selects it', () => {
    const tabs = fixture(markup.replace('<h2>Two</h2>', '<h2><span>Two</span></h2>'));
    tabs.tabs[1].firstElementChild.click();
    equal(tabs.selected, 1);
});

test('more tabs than panels does not break it', () => {
    const tabs = fixture('<u2-tabs><h2>One</h2><div>first</div><h2>Two</h2></u2-tabs>');
    tabs.tabs[1].click();
    equal(tabs.selected, 1);
});

test('a tab with [selected] is selected initially', () => {
    const tabs = fixture(markup.replace('<h2>Two</h2>', '<h2 selected>Two</h2>'));
    equal(tabs.selected, 1);
    equal(panelsOf(tabs)[1].hidden, false);
});

test('a click selects its tab', () => {
    const tabs = fixture(markup);
    tabs.tabs[2].click();
    equal(tabs.selected, 2);
    equal(tabs.getAttribute('selected'), '2', 'reflected');
    equal(panelsOf(tabs).map(p => p.hidden), ['until-found', 'until-found', false]);
});

test('u2-activate is cancelable and keeps the selection', () => {
    const tabs = fixture(markup);
    tabs.addEventListener('u2-activate', e => e.preventDefault());
    tabs.tabs[1].click();
    equal(tabs.selected, 0);
});

test('arrow keys move the selection, without wrapping', () => {
    const tabs = fixture(markup);
    key(tabs.tabs[0], 'ArrowRight');
    equal(tabs.selected, 1);
    key(tabs.tabs[1], 'ArrowDown');
    equal(tabs.selected, 2);
    key(tabs.tabs[2], 'ArrowRight');
    equal(tabs.selected, 2, 'stays at the end');
    key(tabs.tabs[2], 'ArrowLeft');
    equal(tabs.selected, 1);
    const e = key(tabs.tabs[1], 'ArrowLeft', { ctrlKey: true });
    equal(tabs.selected, 1, 'not with a modifier');
    truthy(!e.defaultPrevented);
});

test('the selected property sets the attribute', () => {
    const tabs = fixture(markup);
    tabs.selected = 2;
    equal(tabs.getAttribute('selected'), '2');
    equal(tabs.tabs[2].ariaSelected, 'true');
});

test('find in page (beforematch) opens the panel that holds the match', () => {
    const tabs = fixture(markup.replace('<div>third</div>', '<div><p>deep <b>third</b></p></div>'));
    const match = tabs.querySelector('b');
    const e = new Event('beforematch', { bubbles: true, cancelable: true });
    match.dispatchEvent(e);
    equal(tabs.selected, 2);
});

test('a tab added later becomes a tab', async () => {
    const tabs = fixture(markup);
    tabs.insertAdjacentHTML('beforeend', '<h2 slot=title>Four</h2><div>fourth</div>');
    await until(() => tabs.tabs.length === 4);
    equal(tabs.panels.length, 4);
});

test.todo('the selected attribute on the host is the initial selection', async () => {
    const tabs = fixture(markup.replace('<u2-tabs>', '<u2-tabs selected=1>'));
    equal(tabs.selected, 1);
});

test('accessible', () => {
    accessible(fixture(markup));
});

test.todo('accessible: tabs and panels reference each other (aria-controls / aria-labelledby)', () => {
    const tabs = fixture(markup);
    truthy(tabs.tabs[0].getAttribute('aria-controls'), 'the tab names its panel');
    truthy(tabs.panels[0].getAttribute('aria-labelledby') || tabs.panels[0].ariaLabelledByElements?.length, 'the panel is named by its tab');
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'real: click a tab, arrows move, Tab goes into the panel', async () => {
    const tabs = fixture(markup.replace('<div>second</div>', '<div><button>in panel</button></div>'));
    await user.click(tabs.tabs[0]);
    await user.press('ArrowRight');
    equal(tabs.selected, 1);
    equal(document.activeElement, tabs.tabs[1]);
    await user.press('Tab');
    truthy(tabs.panels[1].contains(document.activeElement) || document.activeElement === tabs.panels[1], 'into the panel, not the next tab');
});
