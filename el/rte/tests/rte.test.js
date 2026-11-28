import { test, truthy, equal, fixture, until, tick, watchConsole, user } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import '../rte.js';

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
