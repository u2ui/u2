import { test, truthy, equal, fixture, until, user } from '../../../u2/tests/harness.js';
import { accessible, todoName } from '../../../u2/tests/a11y.js';
import U2Code from '../code.js';
customElements.define('u2-code', U2Code);

const shown = el => el.shadowRoot.getElementById('code');
const highlighted = el => until(() => shown(el).querySelector('[class^=hljs-]'), 'highlighted');
const ready = el => until(() => el.value, 'has its value');

test('highlights the code of a <pre><code>', async () => {
    const el = fixture('<u2-code language=javascript><pre><code>const a = 1;</code></pre></u2-code>');
    await ready(el);
    equal(el.value, 'const a = 1;');
    await highlighted(el);
    equal(shown(el).querySelector('.hljs-keyword').textContent, 'const');
});

test('trim: removes the shared indentation and empty first/last lines', async () => {
    const el = fixture('<u2-code trim><pre><code>\n        if (a) {\n            b();\n        }\n    </code></pre></u2-code>');
    await ready(el);
    equal(el.value, 'if (a) {\n    b();\n}');
});

test('the language follows a <style> or <script> source', async () => {
    const root = fixture('<u2-code><style>.a { color: red }</style></u2-code><u2-code><script type=module>let x</script></u2-code>').parentNode;
    const [css, js] = root.children;
    await ready(css); await ready(js);
    equal([css.language, js.language], ['css', 'javascript']);
});

test('markup in the source is shown as text, not rendered', async () => {
    const el = fixture('<u2-code language=plaintext><pre><code>&lt;img src=x onerror=alert(1)&gt;</code></pre></u2-code>');
    await ready(el);
    equal(el.value, '<img src=x onerror=alert(1)>');
    await until(() => shown(el).textContent.includes('<img'));
    truthy(!shown(el).querySelector('img'));
});

test('a textarea source is editable: typing updates the source and the highlight', async () => {
    const el = fixture('<u2-code language=javascript><textarea>let a</textarea></u2-code>');
    await ready(el);
    truthy(el.hasAttribute('editable'));
    const editor = el.shadowRoot.querySelector('textarea');
    editor.value = 'let b = 2';
    editor.dispatchEvent(new Event('input'));
    equal(el.querySelector('textarea').value, 'let b = 2', 'the source textarea follows');
    await until(() => shown(el).textContent.startsWith('let b = 2'));
});

test('element: shows and follows the markup of another element', async () => {
    const root = fixture('<div id=code-demo><b>bold</b></div><u2-code element=code-demo></u2-code>').parentNode;
    const el = root.lastElementChild;
    await ready(el);
    equal(el.value, '<b>bold</b>');
    equal(el.language, 'html');
    root.firstElementChild.innerHTML = '<i>it</i>';
    await until(() => el.value === '<i>it</i>', 'observed');
});

test('a value set while the editor has the focus waits for the blur', async () => {
    const el = fixture('<u2-code><textarea>one</textarea></u2-code>');
    await ready(el);
    const editor = el.shadowRoot.querySelector('textarea');
    editor.focus();
    el.value = 'two';
    equal(el.value, 'one', 'not while typing');
    editor.blur();
    equal(el.value, 'two');
});

test('accessible, also editable', async () => {
    const root = fixture('<u2-code><pre><code>let a</code></pre></u2-code><u2-code><textarea aria-label=code>let b</textarea></u2-code>').parentNode;
    await until(() => [...root.children].every(c => c.value));
    accessible(root, { ignore: ['name'] });
});

todoName('accessible: the editing textarea in the shadow root takes the name of the source', async () => {
    const el = fixture('<u2-code><textarea aria-label=code>let b</textarea></u2-code>');
    await until(() => el.value);
    accessible(el);
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'typing in an editable code: the source follows, the highlight once it is loaded', async () => {
    const el = fixture('<u2-code language=javascript><textarea>let a</textarea></u2-code>');
    await ready(el);
    const editor = el.shadowRoot.querySelector('textarea');
    await user.click(editor);
    await user.press('End');
    await user.type(' = 1');
    equal(el.querySelector('textarea').value, 'let a = 1');
    await until(() => shown(el).textContent.startsWith('let a = 1'), 'highlighted');
});

test('the language of a <script> follows its type, a closing tag can be escaped in it', async () => {
    const root = fixture(`<u2-code><script>let a</script></u2-code><u2-code><script type=text/x-typescript>let b</script></u2-code>
        <u2-code><script type=module>s = '<\\/script>'</script></u2-code>`).parentNode;
    const [plain, typed, escaped] = root.querySelectorAll('u2-code');
    await ready(plain); await ready(typed); await ready(escaped);
    equal([plain.language, typed.language], ['javascript', 'typescript']);
    equal(escaped.value, "s = '</script>'", '<\\/script> shows as </script>');
});

test('editable: typing writes back into the source, a foreign element gets markup', async () => {
    const root = fixture('<u2-code editable language=javascript><pre><code>a</code></pre></u2-code><div id=code-foreign><b>b</b></div><u2-code element=code-foreign editable></u2-code>').parentNode;
    const [own, foreign] = root.querySelectorAll('u2-code');
    await ready(own); await ready(foreign);
    for (const [el, value] of [[own, '<i>x</i>'], [foreign, '<i>y</i>']]) {
        const editor = el.shadowRoot.querySelector('textarea');
        editor.value = value;
        editor.dispatchEvent(new Event('input'));
    }
    equal(own.querySelector('code').textContent, '<i>x</i>', 'as text');
    equal(root.querySelector('#code-foreign').innerHTML, '<i>y</i>', 'as markup');
});

test('focus() and setSelectionRange() go to the editor', async () => {
    const el = fixture('<u2-code editable language=javascript><textarea>abcdef</textarea></u2-code>');
    await ready(el);
    el.focus();
    el.setSelectionRange(1, 3);
    const editor = el.shadowRoot.querySelector('textarea');
    equal(el.shadowRoot.activeElement, editor);
    equal([editor.selectionStart, editor.selectionEnd], [1, 3]);
});

test('trim set later trims the shown value', async () => {
    const el = fixture('<u2-code language=plaintext><pre><code>\n    a\n</code></pre></u2-code>');
    await ready(el);
    truthy(el.value.startsWith('\n'));
    el.setAttribute('trim', '');
    equal(el.value, 'a');
});
