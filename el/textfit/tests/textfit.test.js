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

test('programmatic text changes refit without an input event', async () => {
    const el = fixture('<u2-textfit style="width:400px">ab</u2-textfit>');
    const before = parseFloat(el.style.getPropertyValue('--js-font-size'));
    truthy(before > 0, 'fitted synchronously on connect');
    el.textContent = 'abcd';
    await until(() => parseFloat(el.style.getPropertyValue('--js-font-size')) < before * .7, 'smaller');
});

test('respects horizontal padding and border', async () => {
    const root = fixture(
        '<u2-textfit style="width:400px; box-sizing:border-box; font-family:monospace">Hello</u2-textfit>' +
        '<u2-textfit style="width:400px; padding-inline:50px; box-sizing:border-box; font-family:monospace">Hello</u2-textfit>' +
        '<u2-textfit style="width:400px; border:20px solid; padding-inline:30px; box-sizing:border-box; font-family:monospace">Hello</u2-textfit>'
    ).parentNode;
    const [plain, padded, bordered] = root.children;
    const plainFs = await until(() => parseFloat(plain.style.getPropertyValue('--js-font-size')));
    const paddedFs = await until(() => parseFloat(padded.style.getPropertyValue('--js-font-size')));
    const borderedFs = await until(() => parseFloat(bordered.style.getPropertyValue('--js-font-size')));
    near(paddedFs / plainFs, 300 / 400, 'fits 300px content box, not 400px', .02);
    near(borderedFs / plainFs, 300 / 400, 'excludes border + padding (300px)', .02);
});

test('em padding converges without oscillating', async () => {
    const el = fixture('<u2-textfit style="width:240px; box-sizing:border-box; padding-inline:.4em">HI</u2-textfit>');
    await new Promise(r => setTimeout(r, 120));
    const fs1 = parseFloat(el.style.getPropertyValue('--js-font-size'));
    await new Promise(r => setTimeout(r, 120));
    const fs2 = parseFloat(el.style.getPropertyValue('--js-font-size'));
    truthy(Math.abs(fs1 - fs2) < .5, `stable font-size (${fs1} vs ${fs2})`);
    truthy(el.scrollWidth <= el.clientWidth + 2, `does not overflow (${el.scrollWidth} <= ${el.clientWidth})`);
});

test('empty text does not produce NaN or Infinity and recovers', async () => {
    const el = fixture('<u2-textfit style="width:400px"></u2-textfit>');
    truthy(!el.style.getPropertyValue('--js-font-size'), 'stays unset when empty');
    el.textContent = 'Hello';
    const fs = await until(() => parseFloat(el.style.getPropertyValue('--js-font-size')));
    truthy(Number.isFinite(fs) && fs > 0, 'valid font size after text arrives');
});

test('height change from refit does not re-trigger ResizeObserver loop', async () => {
    const el = fixture('<u2-textfit style="width:400px">Hello</u2-textfit>');
    await until(() => parseFloat(el.style.getPropertyValue('--js-font-size')));
    await new Promise(r => setTimeout(r, 80));
    let calls = 0;
    const orig = el.render.bind(el);
    el.render = () => { calls++; orig(); };
    el.textContent = 'Hello World';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 80));
    truthy(calls === 1, `expected 1 render, got ${calls}`);
});

test('continuous shrinking over many frames keeps refitting', async () => {
    const el = fixture('<u2-textfit style="width:400px">Hello</u2-textfit>');
    const startFs = parseFloat(el.style.getPropertyValue('--js-font-size'));
    for (let w = 380; w >= 200; w -= 20) {
        el.style.width = w + 'px';
        await new Promise(r => requestAnimationFrame(r));
    }
    await until(() => Math.abs(parseFloat(el.style.getPropertyValue('--js-font-size')) - startFs / 2) < 2, 'reached half size after 10 shrink steps');
});

const fontSize = el => parseFloat(getComputedStyle(el).fontSize);
// visible text width: the trailing letter-spacing is not ink
const textWidth = (el, trailing = 0) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect().width - trailing;
};

for (const [css, trailing] of [
    ['letter-spacing:.2em', fs => fs * .2],
    ['letter-spacing:-.05em', fs => fs * -.05],
    ['letter-spacing:10px', () => 10],
    ['word-spacing:1em'],
    ['word-spacing:40px'],
    ['font-variant-caps:small-caps'],
    ['letter-spacing:.1em; word-spacing:20px; padding-inline:.3em 10px; box-sizing:border-box', fs => fs * .1],
]) test('fits with ' + css, async () => {
    const el = fixture(`<u2-textfit style="width:400px; font-family:sans-serif; ${css}">Hello World</u2-textfit>`);
    const { paddingLeft, paddingRight } = getComputedStyle(el);
    const space = 400 - parseFloat(paddingLeft) - parseFloat(paddingRight);
    const fs = fontSize(el);
    near(textWidth(el, trailing?.(fs)), space, 'fills the width on the first render', fs * .2);
    el.render();
    near(fontSize(el), fs, 'a second render changes nothing', .1);
});

test('text changed while removed fits once shown again', async () => {
    const el = fixture('<u2-textfit style="width:400px">ab</u2-textfit>');
    const parent = el.parentNode;
    const before = fontSize(el);
    await new Promise(r => setTimeout(r, 50));
    el.remove();
    el.textContent = 'abcdef';
    el.style.display = 'none';
    parent.append(el);
    await new Promise(r => setTimeout(r, 50));
    el.style.display = '';
    await until(() => fontSize(el) < before * .6, 'smaller');
});

test('fits once padding no longer takes all the space', async () => {
    const el = fixture('<u2-textfit style="width:200px; box-sizing:border-box; padding-left:200px">Hello</u2-textfit>');
    await new Promise(r => setTimeout(r, 50));
    truthy(!el.style.getPropertyValue('--js-font-size'), 'no space, no size');
    el.style.paddingLeft = 0;
    await until(() => el.style.getPropertyValue('--js-font-size'), 'fitted');
});

test('measuring does not disturb a font-size transition', async () => {
    const el = fixture('<u2-textfit style="width:400px; transition:font-size 10s linear">Hello</u2-textfit>');
    await new Promise(r => setTimeout(r, 50));
    const before = fontSize(el);
    el.render();
    near(fontSize(el), before, 'no jump', 2);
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
