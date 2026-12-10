import { test, truthy, near, fixture, until, user } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
import U2Textfit from '../textfit.js';
customElements.define('u2-textfit', U2Textfit);
await importCss(new URL('../textfit.css', import.meta.url).href);

const fits = el => el.scrollWidth <= el.clientWidth + 1 && el.firstChild;

test('the text fills the width', async () => {
    const el = fixture('<u2-textfit style="width:400px; font-family:monospace">Hello</u2-textfit>');
    const size = await until(() => parseFloat(el.style.getPropertyValue('--js-font-size')), 'measured');
    const range = document.createRange();
    range.selectNodeContents(el);
    await until(() => Math.abs(range.getBoundingClientRect().width - 400) < 40, () => `about 400px wide (${range.getBoundingClientRect().width}, ${size}px)`);
});

test('a longer text gets a smaller font', async () => {
    const root = fixture('<u2-textfit style="width:400px">Hi</u2-textfit><u2-textfit style="width:400px">Hi there, a longer line</u2-textfit>').parentNode;
    const [short, long] = root.children;
    await until(() => short.style.getPropertyValue('--js-font-size') && long.style.getPropertyValue('--js-font-size'));
    truthy(parseFloat(short.style.getPropertyValue('--js-font-size')) > parseFloat(long.style.getPropertyValue('--js-font-size')) * 3);
});

test('follows its width', async () => {
    const el = fixture('<u2-textfit style="width:400px">Hello</u2-textfit>');
    const before = await until(() => parseFloat(el.style.getPropertyValue('--js-font-size')));
    el.style.width = '200px';
    await until(() => Math.abs(parseFloat(el.style.getPropertyValue('--js-font-size')) - before / 2) < 2, 'half the width, half the size');
});

test('editable: typing refits', async () => {
    const el = fixture('<u2-textfit contenteditable style="width:400px">ab</u2-textfit>');
    const before = await until(() => parseFloat(el.style.getPropertyValue('--js-font-size')));
    el.textContent = 'abcd';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await until(() => parseFloat(el.style.getPropertyValue('--js-font-size')) < before * .7, 'smaller');
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'typing into an editable one refits it', async () => {
    const el = fixture('<u2-textfit contenteditable style="width:400px">ab</u2-textfit>');
    const before = await until(() => parseFloat(el.style.getPropertyValue('--js-font-size')));
    await user.click(el);
    await user.press('End');
    await user.type('cdef');
    await until(() => parseFloat(el.style.getPropertyValue('--js-font-size')) < before * .6, 'smaller');
});
