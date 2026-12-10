import { test, truthy, equal, fixture, until, tick, watchConsole, user } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import U2Rte from '../rte.js';
customElements.define('u2-rte', U2Rte);

const ready = el => until(() => el.hasAttribute('data-ready'), 'editor ready', 4000);
const markup = (value = '<p>hello</p>', attrs = '') => `<u2-rte><textarea name=body ${attrs}>${value.replace(/</g, '&lt;')}</textarea></u2-rte>`;

test('an editor for its textarea, the textarea keeps the value', async () => {
    const el = fixture(markup());
    await ready(el);
    truthy(el.editor.isContentEditable);
    equal(el.editor.role, 'textbox');
    equal(el.editor.textContent, 'hello');
    equal(el.value, '<p>hello</p>');
    equal(el.textarea.tabIndex, -1, 'the textarea is out of the tab order');
});

test('it takes part in the form through the textarea', async () => {
    const form = fixture(`<form>${markup('<p>x</p>')}</form>`);
    await ready(form.firstElementChild);
    equal(new FormData(form).get('body'), '<p>x</p>');
});

test('an editor with nothing in it is empty, not an empty paragraph', async () => {
    const el = fixture(markup('<p>x</p>'));
    await ready(el);
    el.editor.firstElementChild.replaceChildren(document.createElement('br'));
    el.editor.dispatchEvent(new InputEvent('input', {bubbles: true}));
    equal(el.textarea.value, '');
    el.editor.firstElementChild.replaceChildren('y');
    el.editor.dispatchEvent(new InputEvent('input', {bubbles: true}));
    equal(el.textarea.value, '<p>y</p>');
    el.editor.firstElementChild.replaceChildren(Object.assign(document.createElement('img'), {alt: ''}));
    el.editor.dispatchEvent(new InputEvent('input', {bubbles: true}));
    truthy(el.textarea.value.includes('<img'), 'a picture alone is something');
});

test('value: setting it writes the editor', async () => {
    const el = fixture(markup());
    await ready(el);
    el.value = '<p>new <b>text</b></p>';
    equal(el.editor.querySelector('b')?.textContent, 'text');
    equal(el.textarea.value, '<p>new <b>text</b></p>');
});

test('disabled and readonly make the editor read only', async () => {
    const el = fixture(markup('<p>x</p>', 'readonly'));
    await ready(el);
    equal(el.editor.contentEditable, 'false');
    equal(el.editor.ariaReadOnly, 'true');
    el.textarea.readOnly = false;
    el.textarea.disabled = true;
    await until(() => el.editor.ariaDisabled === 'true', 'follows the textarea');
});

test('a form reset restores the editor', async () => {
    const form = fixture(`<form>${markup('<p>start</p>')}</form>`);
    const el = form.firstElementChild;
    await ready(el);
    el.value = '<p>changed</p>';
    await tick(); // the user resets later, not in the same task
    form.reset();
    await until(() => el.editor.textContent === 'start');
});

test('focusing the textarea (e.g. by validation) focuses the editor', async () => {
    const el = fixture(markup());
    await ready(el);
    el.textarea.focus();
    truthy(el.editor.contains(document.activeElement) || document.activeElement === el.editor);
});

test('it needs exactly one textarea', async () => {
    const calls = watchConsole('error');
    fixture('<u2-rte><div></div></u2-rte>');
    truthy(calls.some(c => c.text.includes('exactly one direct textarea')));
});

test('removed: the editor goes, the textarea is as before', async () => {
    const el = fixture(markup('<p>x</p>', 'tabindex=3'));
    await ready(el);
    el.remove();
    truthy(!el.editor && !el.querySelector('[data-u2-rte-editor]'));
    equal(el.querySelector('textarea').getAttribute('tabindex'), '3');
});

test('accessible', async () => {
    const el = fixture(`<label>Body ${markup()}</label>`).querySelector('u2-rte');
    await ready(el);
    accessible(el.closest('label'));
});

test('the editor is named as its textarea: by a <label> or aria-label', async () => {
    const el = fixture(`<label>Body ${markup()}</label>`).querySelector('u2-rte');
    await ready(el);
    if ('computedName' in el.editor) truthy(el.editor.computedName.startsWith('Body'), el.editor.computedName); // plus the embedded textarea's value
    const other = fixture(markup('<p>x</p>', 'aria-label=Notes'));
    await ready(other);
    equal(other.editor.ariaLabel, 'Notes');
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'typing: the textarea follows, input events, change on leaving', async () => {
    const el = fixture(markup('<p>hello</p>'));
    await ready(el);
    let inputs = 0, changes = 0;
    el.textarea.addEventListener('input', () => inputs++);
    el.textarea.addEventListener('change', () => changes++);
    await user.click(el.editor.querySelector('p'), { at: [.99, .5] });
    await user.press('End');
    await user.type(' world');
    await until(() => el.value === '<p>hello world</p>', () => `synced (${el.value})`);
    truthy(inputs > 0, 'input events');
    equal(changes, 0, 'no change while typing');
    await user.click(document.querySelector('#summary'));
    await until(() => changes === 1, 'change when it loses the focus');
});

test.skip(!user.available, 'Enter starts a new paragraph, in the textarea too', async () => {
    const el = fixture(markup('<p>one</p>'));
    await ready(el);
    await user.click(el.editor.querySelector('p'), { at: [.99, .5] });
    await user.press('End');
    await user.press('Enter');
    await user.type('two');
    await until(() => el.value.replace(/>\s+</g, '><') === '<p>one</p><p>two</p>', () => `two paragraphs (${el.value})`);
});

test('dir, lang and spellcheck of the textarea go to the editor, and follow it', async () => {
    const el = fixture(markup('<p>x</p>', 'dir=rtl lang=de spellcheck=false'));
    await ready(el);
    equal(['dir', 'lang', 'spellcheck'].map(a => el.editor.getAttribute(a)), ['rtl', 'de', 'false']);
    el.textarea.removeAttribute('lang');
    await until(() => !el.editor.hasAttribute('lang'), 'removed with it');
});

test('an unknown language is an error; value without a textarea is empty', async () => {
    const calls = watchConsole('error');
    const el = fixture('<u2-rte language=klingon><textarea>x</textarea></u2-rte>');
    await until(() => calls.some(c => c.text.includes('Unsupported language: klingon')));
    truthy(!el.editor, 'no editor');
    const bare = document.createElement('u2-rte');
    equal(bare.value, '');
    bare.value = 'ignored';
    equal(bare.value, '');
});

test('removed while it loads: no editor is made', async () => {
    const el = fixture(markup());
    el.remove();
    await tick(50);
    truthy(!el.editor && !el.hasAttribute('data-ready'));
});

const markdownOnline = await fetch('https://cdn.jsdelivr.net/npm/marked@16.2.1/+esm', { method: 'HEAD', signal: AbortSignal.timeout(5000) }).then(r => r.ok, () => false);

test.skip(!markdownOnline, 'language=markdown: markdown in the textarea, formatted in the editor, markdown back', async () => {
    const el = fixture('<u2-rte language=markdown><textarea># Title\n\nsome **bold** text</textarea></u2-rte>');
    await until(() => el.hasAttribute('data-ready'), 'ready', 10000);
    equal(el.editor.querySelector('h1')?.textContent, 'Title');
    equal(el.editor.querySelector('strong')?.textContent, 'bold');
    el.editor.querySelector('strong').textContent = 'strong';
    el.editor.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await until(() => el.textarea.value.includes('**strong**'), () => `markdown back (${el.textarea.value})`);
    truthy(el.textarea.value.startsWith('# Title'), 'atx headings');
});
