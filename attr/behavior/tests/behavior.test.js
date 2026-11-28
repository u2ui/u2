import { test, truthy, equal, fixture, until, tick, after, watchConsole } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import { register } from '../behavior.js';

const states = el => Object.fromEntries(['active', 'inactive', 'success', 'error'].map(s => [s, !el.querySelector('.-' + s)?.hidden]));
const markup = name => `<button u2-behavior="${name}"><span class=-text></span><i class=-active>on</i><i class=-inactive>off</i><i class=-success>ok</i><i class=-error>err</i></button>`;

test('an unknown behavior warns and leaves the element alone', async () => {
    const calls = watchConsole('warn');
    fixture('<button u2-behavior=nope>x</button>');
    await until(() => calls.some(c => c.text.includes('Behavior not found')));
});

test('a registered behavior: init decides the state, the action runs on click', async () => {
    let clicked = 0;
    register('test.basic', { init: () => true, action: () => { clicked++; return false; }, text: { en: 'Basic' } });
    const el = fixture(markup('test.basic'));
    await until(() => states(el).active);
    equal(states(el), { active: true, inactive: false, success: false, error: false });
    equal(el.querySelector('.-text').textContent, 'Basic', 'the text goes into .-text');
    el.click();
    await until(() => states(el).success);
    equal(clicked, 1);
    equal(states(el), { active: false, inactive: true, success: true, error: false }, 'the action\'s return value is the new state');
});

test('the element is inert while an async action runs', async () => {
    let finish;
    register('test.async', { action: () => new Promise(r => finish = r) });
    const el = fixture(markup('test.async'));
    await tick();
    el.click();
    truthy(el.inert, 'inert while running');
    finish(true);
    await until(() => !el.inert, 'not inert afterwards');
    truthy(states(el).active);
});

test('a failing action shows the error state', async () => {
    register('test.fail', { action: () => Promise.reject(new Error('no')) });
    const el = fixture(markup('test.fail'));
    await tick();
    el.click();
    await until(() => states(el).error);
    truthy(!states(el).success);
});

test('success and error vanish again after a while', async () => {
    register('test.flash', { action: () => true });
    const el = fixture(markup('test.flash'));
    await tick();
    el.click();
    await until(() => states(el).success);
    await until(() => !states(el).success, 'success hidden again', 3000);
});

test('the text goes into an empty element, a given text is kept', async () => {
    register('test.text', { text: { en: 'Default' } });
    const [empty, given] = fixture('<button u2-behavior=test.text></button><button u2-behavior=test.text>Mine</button>').parentNode.children;
    await until(() => empty.textContent === 'Default');
    equal(given.textContent, 'Mine');
});

test.todo('the text is in the language of the element', async () => {
    register('test.lang', { text: { en: 'Close', de: 'Schliessen' } });
    const el = fixture('<button lang=de u2-behavior=test.lang></button>');
    await until(() => el.textContent);
    equal(el.textContent, 'Schliessen');
});

test('close: closes the dialog or popover around it', async () => {
    const dialog = fixture('<dialog><button u2-behavior=close></button></dialog>');
    dialog.showModal();
    await tick();
    dialog.querySelector('button').click();
    await until(() => !dialog.open, 'dialog closed');
    const pop = fixture('<div popover><button u2-behavior=close></button></div>');
    pop.showPopover();
    await tick();
    pop.querySelector('button').click();
    await until(() => !pop.matches(':popover-open'), 'popover hidden');
});

test('once: a click hides the element for good (per id)', async () => {
    const key = 'u2-behavior-once-test-once';
    localStorage.removeItem(key);
    after(() => localStorage.removeItem(key));
    const el = fixture('<div id=test-once u2-behavior=once><button>x</button></div>');
    await tick();
    truthy(!el.hidden);
    el.click();
    await until(() => el.hidden);
    truthy(localStorage.getItem(key), 'remembered');
    el.remove();
    const again = fixture('<div id=test-once u2-behavior=once></div>');
    await until(() => again.hidden, 'hidden from the start');
});

test('darkmode.toggle: switches u2-skin on the root element and remembers it', async () => {
    const html = document.documentElement, before = localStorage.u2Skin;
    after(() => {
        before === undefined ? delete localStorage.u2Skin : localStorage.u2Skin = before;
        html.removeAttribute('u2-skin'); html.removeAttribute('data-theme');
    });
    localStorage.u2Skin = 'light';
    const el = fixture(markup('darkmode.toggle'));
    await until(() => states(el).inactive);
    el.click();
    await until(() => html.getAttribute('u2-skin') === 'dark');
    equal(localStorage.u2Skin, 'dark');
    truthy(states(el).active);
    el.click();
    await until(() => html.getAttribute('u2-skin') === 'light');
});

test('scroll: hidden near the top', async () => {
    const el = fixture('<button u2-behavior=scroll>top</button>');
    scrollTo(0, 0);
    await until(() => el.hidden);
});

test('accessible: the default behaviors as buttons', async () => {
    const root = fixture(['close', 'share', 'print', 'fullscreen.toggle', 'darkmode.toggle'].map(b => `<button u2-behavior=${b}></button>`).join('')).parentNode;
    await until(() => [...root.children].every(b => b.textContent));
    accessible(root);
});
