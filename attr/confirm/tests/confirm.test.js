import { test, truthy, equal, fixture, until, watchConsole } from '../../../u2/tests/harness.js';
import { customAttributes, CustomAttributeRegistry } from '../../../js/customAttribute/customAttribute.js';
import definition from '../confirm.js';

// the file only exports its definition: defined here, as without auto.js
customAttributes.get('u2-confirm') || customAttributes.define('u2-confirm', definition);

/** Answers the open confirm dialog with OK (true) or Cancel (false); returns [message, ...buttons]. */
async function answer(ok) {
    const d = await until(() => document.querySelector('dialog.u2x-modal[open]'), 'confirm dialog open');
    const buttons = [...d.querySelectorAll('.-buttons > button')];
    const body = d.querySelector('form').cloneNode(true);
    body.querySelector('.-buttons').remove();
    const shown = [body.textContent.trim(), ...buttons.map(b => b.textContent)];
    buttons[ok ? 0 : 1].click();
    await until(() => !d.isConnected, 'dialog removed');
    return shown;
}

function form(html) {
    const f = fixture(`<form>${html}</form>`);
    const submits = [];
    f.addEventListener('submit', e => { e.preventDefault(); submits.push(e.submitter); });
    return [f, submits];
}

test('a form submit waits for the confirmation', async () => {
    const [f, submits] = form('<button>go</button>');
    f.setAttribute('u2-confirm', 'Really?');
    f.querySelector('button').click();
    equal(submits.length, 0, 'held back');
    equal(await answer(true), ['Really?', 'OK', 'Cancel'], 'the attribute is the message');
    await until(() => submits.length === 1, 'submitted after OK');
    equal(submits[0], f.querySelector('button'), 'with the original submitter');
});

test('cancel: nothing is submitted', async () => {
    const [f, submits] = form('<button>go</button>');
    f.setAttribute('u2-confirm', '');
    f.querySelector('button').click();
    await answer(false);
    await new Promise(r => setTimeout(r, 50));
    equal(submits.length, 0);
});

test('a confirming submit button: only that one asks', async () => {
    const [f, submits] = form('<button name=a>a</button><button name=b u2-confirm>b</button>');
    f.querySelector('[name=a]').click();
    equal(submits.length, 1, 'the other button submits at once');
    f.querySelector('[name=b]').click();
    equal(submits.length, 1);
    await answer(true);
    await until(() => submits.length === 2);
    equal(submits[1].name, 'b');
});

test('a plain button: its click handlers run after OK only', async () => {
    const button = fixture('<button type=button u2-confirm>do</button>');
    let clicks = 0;
    button.addEventListener('click', () => clicks++);
    button.click();
    equal(clicks, 0);
    await answer(true);
    equal(clicks, 1);
    button.click();
    await answer(false);
    equal(clicks, 1);
});

test('without a message it asks in the language of the element, also for a region (de-CH)', async () => {
    const box = fixture('<div lang=de-CH><button type=button u2-confirm>x</button></div>');
    box.querySelector('button').click();
    equal(await answer(false), ['Sind Sie sicher?', 'OK', 'Abbrechen']);
});

test('an unknown language falls back to English', async () => {
    const box = fixture('<div lang=xx><button type=button u2-confirm>x</button></div>');
    const warnings = watchConsole('warn');
    box.querySelector('button').click();
    equal((await answer(false))[0], 'Are you sure?');
    truthy(warnings.some(w => w.text.includes('"xx"')), 'asks for the translation');
});

test('in a shadow root with its own registry: asked there, the document stays out', async () => {
    const host = fixture('<div></div>');
    const shadow = host.attachShadow({ mode: 'open' });
    const registry = new CustomAttributeRegistry();
    registry.initialize(shadow);
    registry.define('u2-confirm', definition);
    shadow.innerHTML = '<button type=button u2-confirm=Inside>x</button>';
    const button = shadow.querySelector('button');
    let clicks = 0;
    button.addEventListener('click', () => clicks++);
    button.click();
    const d = await until(() => shadow.querySelector('dialog[open]'), 'the dialog in the shadow root');
    equal(document.querySelectorAll('dialog[open]').length, 0, 'none in the document');
    equal(clicks, 0, 'held back');
    d.querySelector('.-buttons > button').click();
    await until(() => clicks === 1, 'clicked after OK');
});

test('in a shadow root without a lang: the language of the page around it', async () => {
    const host = fixture('<div lang=de></div>');
    const shadow = host.attachShadow({ mode: 'open' });
    const registry = new CustomAttributeRegistry();
    registry.initialize(shadow);
    registry.define('u2-confirm', definition);
    shadow.innerHTML = '<button type=button u2-confirm>x</button>';
    shadow.querySelector('button').click();
    const d = await until(() => shadow.querySelector('dialog[open]'), 'the dialog in the shadow root');
    truthy(d.textContent.includes('Sind Sie sicher?'), 'German');
    d.querySelector('.-buttons > button:last-child').click();
});
