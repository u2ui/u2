import { test, truthy, equal, fixture, until, user, after } from '../../../u2/tests/harness.js';
import { accessible, todoName } from '../../../u2/tests/a11y.js';
import { alert, confirm, prompt, form, modal, scope } from '../dialog.js';

const open = () => until(() => document.querySelector('dialog.u2x-modal[open]'), 'dialog open');
const buttons = d => [...d.querySelectorAll('.-buttons button')];
const body = d => { const f = d.querySelector('form').cloneNode(true); f.querySelector('.-buttons')?.remove(); return f; };

test('alert: the text, escaped, with line breaks; resolves on OK', async () => {
    const done = alert('a <b>b</b>\nnext');
    const d = await open();
    truthy(d.matches(':modal'), 'modal');
    const text = body(d);
    equal(text.querySelector('b'), null, 'text, not markup');
    equal(text.querySelectorAll('br').length, 1);
    equal(buttons(d).map(b => b.textContent), ['OK']);
    buttons(d)[0].click();
    equal(await done, undefined);
    truthy(!d.isConnected, 'removed');
});

test('confirm: true on OK, false on Cancel and on Escape', async () => {
    let answer = confirm('sure?');
    buttons(await open())[0].click();
    equal(await answer, true);
    answer = confirm('sure?');
    buttons(await open())[1].click();
    equal(await answer, false);
    answer = confirm('sure?');
    (await open()).close(); // what Escape does
    equal(await answer, false);
});

test('prompt: the input value, the initial value, null on Cancel', async () => {
    let answer = prompt('name?', 'Ann');
    let d = await open();
    const input = d.querySelector('input');
    equal(input.value, 'Ann');
    input.value = 'Bob';
    buttons(d)[0].click();
    equal(await answer, 'Bob');
    answer = prompt('name?');
    buttons(await open())[1].click();
    equal(await answer, null);
});

test('form: the fields as an object; invalid fields keep it open; Cancel resolves without', async () => {
    let answer = form('<input name=a value=1><input name=b required>');
    const d = await open();
    buttons(d)[0].click();
    await new Promise(r => setTimeout(r, 30));
    truthy(d.open, 'b is required: still open');
    d.querySelector('[name=b]').value = '2';
    buttons(d)[0].click();
    equal(await answer, { a: '1', b: '2' });
    answer = form('<input name=a>');
    buttons(await open())[1].click();
    equal(await answer, undefined);
});

test('modal: own buttons with values', async () => {
    const answer = modal({ body: 'pick', buttons: [{ title: 'A', value: 'a' }, { title: 'B', value: 'b' }] });
    buttons(await open())[1].click();
    equal(await answer, 'b');
});

test('the language of the buttons', async () => {
    const answer = confirm({ body: 'sicher?', lang: 'de' });
    const d = await open();
    equal(buttons(d).map(b => b.textContent), ['OK', 'Abbrechen']);
    buttons(d)[1].click();
    await answer;
});

test('scope: dialogs in a shadow root, with its styles', async () => {
    const host = fixture('<div></div>');
    const root = host.attachShadow({ mode: 'open' });
    const dialogs = scope({ root, lang: 'fr' });
    const answer = dialogs.confirm('ok?');
    const d = await until(() => root.querySelector('dialog[open]'), 'in the shadow root');
    truthy(root.adoptedStyleSheets.length, 'styles adopted there');
    equal(buttons(d)[1].textContent, 'Annuler');
    buttons(d)[1].click();
    equal(await answer, false);
});

test('backdropClose: a click outside closes it', async () => {
    const answer = modal({ body: 'x', init: el => el.classList.add('backdropClose') });
    const d = await open();
    const r = d.getBoundingClientRect();
    d.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left - 5, clientY: r.top - 5 }));
    await answer;
    truthy(!d.isConnected);
});

test('the first button gets the focus', async () => {
    const answer = confirm('focus?');
    const d = await open();
    await until(() => document.activeElement === buttons(d)[0]);
    buttons(d)[1].click();
    await answer;
});

test('accessible: alert, confirm, prompt, form', async () => {
    for (const show of [() => alert('a'), () => confirm('c'), () => prompt('p'), () => form('<label>x <input name=x></label>')]) {
        const answer = show();
        const d = await open();
        accessible(d, { ignore: ['name'] });
        d.close();
        await answer;
    }
});

todoName('accessible: a dialog has a name (or describes itself by its text)', async () => {
    const answer = confirm('Delete it?');
    const d = await open();
    try { accessible(d); } finally { d.close(); await answer; }
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'keyboard: Enter on the focused OK confirms, Escape cancels', async () => {
    let answer = confirm('sure?');
    const d = await open();
    await until(() => document.activeElement === buttons(d)[0], 'OK has the focus');
    await user.press('Enter');
    equal(await answer, true);
    answer = confirm('sure?');
    await open();
    await user.press('Escape');
    equal(await answer, false);
});

test.skip(!user.available, 'prompt: typing and Enter', async () => {
    const answer = prompt('name?');
    const d = await open();
    await user.click(d.querySelector('input'));
    await user.type('Ann');
    await user.press('Enter');
    equal(await answer, 'Ann');
});

test.skip(!user.available, 'form: Enter in a field submits with the values (implicit submission clicks OK)', async () => {
    const answer = form('<input name=a>');
    const d = await open();
    await user.click(d.querySelector('input'));
    await user.type('x');
    await user.press('Enter');
    equal(await answer, { a: 'x' });
});

test('audio: a sound with the dialog, its own or the default one', async () => {
    const played = [], play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { played.push(this.src.split('/').pop()); return Promise.resolve(); };
    after(() => HTMLMediaElement.prototype.play = play);
    let answer = modal({ body: 'x', audio: true, buttons: [{ title: 'ok' }] });
    buttons(await open())[0].click(); await answer;
    answer = modal({ body: 'x', audio: 'data:audio/wav;base64,AAAA', buttons: [{ title: 'ok' }] });
    buttons(await open())[0].click(); await answer;
    equal(played[0], 'notification.mp3');
    truthy(played[1].startsWith('data:') || played[1].includes('AAAA'));
});

test('scope(): prompt, form and modal with the bound defaults', async () => {
    const root = fixture('<div></div>').attachShadow({ mode: 'open' });
    const d = scope({ root, lang: 'it' });
    for (const [show, expect] of [[() => d.prompt('p?', 'x'), 'x'], [() => d.form('<input name=a value=1>'), { a: '1' }], [() => d.modal({ body: 'm', buttons: [{ title: 'b', value: 7 }] }), 7]]) {
        const answer = show();
        const dialog = await until(() => root.querySelector('dialog[open]'), 'in the shadow root');
        buttons(dialog)[0].click();
        equal(await answer, expect);
    }
});

test('init(): the dialog element before it is shown', async () => {
    let got;
    const answer = modal({ body: 'x', init: el => got = el, buttons: [{ title: 'ok' }] });
    const d = await open();
    equal(got, d);
    buttons(d)[0].click();
    await answer;
});

test('backdropClose: a click inside the dialog does not close it', async () => {
    const answer = modal({ body: 'inside', init: el => el.classList.add('backdropClose'), buttons: [{ title: 'ok' }] });
    const d = await open();
    const r = d.getBoundingClientRect();
    d.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + 5, clientY: r.top + 5 }));
    truthy(d.open, 'still open');
    buttons(d)[0].click();
    await answer;
});
