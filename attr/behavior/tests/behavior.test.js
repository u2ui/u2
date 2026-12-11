import { test, truthy, equal, fixture, until, tick, after, watchConsole } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import { customAttributes } from '../../../js/customAttribute/customAttribute.js';
import behavior, { register } from '../behavior.js';
customAttributes.define('u2-behavior', behavior); // the file only exports its definition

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

test('share: the data of the element, else of the page', async () => {
    const shared = [], share = navigator.share;
    navigator.share = async data => { shared.push(data); };
    after(() => share ? navigator.share = share : delete navigator.share);
    const el = fixture('<button u2-behavior=share data-title=T data-url="https://example.com/x">s</button>');
    await tick();
    el.click();
    await until(() => shared.length);
    equal(shared[0], { title: 'T', text: document.title, url: 'https://example.com/x' });
});

test('fullscreen.toggle: the parent goes full screen and back', async () => {
    const box = fixture(`<div>${markup('fullscreen.toggle')}</div>`);
    const el = box.firstElementChild;
    let asked = 0;
    box.requestFullscreen = async () => { asked++; };
    await tick();
    el.click();
    await until(() => states(el).active, 'active');
    equal(asked, 1);
});

test('wakeLock: keeps the screen on, a second click lets it go', async () => {
    const released = [];
    const sentinel = Object.assign(new EventTarget(), { release: async () => { released.push(1); sentinel.dispatchEvent(new Event('release')); } });
    const lock = navigator.wakeLock;
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async type => (equal(type, 'screen'), sentinel) } });
    after(() => lock ? Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: lock }) : delete navigator.wakeLock);
    const el = fixture(markup('wakeLock'));
    await tick();
    truthy(!el.disabled, 'enabled where supported');
    el.click();
    await until(() => states(el).active, 'locked');
    await until(() => !el.inert);
    el.click();
    await until(() => released.length && states(el).inactive, 'released');
});

test('webapp.install: shown when the browser offers it, a click asks', async () => {
    const el = fixture('<button u2-behavior=webapp.install hidden>Install</button>');
    await tick();
    let prompted = 0;
    const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => prompted++ });
    dispatchEvent(offer);
    truthy(offer.defaultPrevented, 'the browser\'s own prompt is held back');
    truthy(!el.hidden, 'shown');
    el.click();
    equal(prompted, 1);
});
