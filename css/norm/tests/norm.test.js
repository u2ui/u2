import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../norm.css', import.meta.url).href);

test('h1 has the same size everywhere, also inside a section', () => {
    const box = fixture('<div><h1>a</h1><section><h1>b</h1></section></div>');
    const [a, b] = box.querySelectorAll('h1');
    equal(getComputedStyle(a).fontSize, getComputedStyle(b).fontSize);
});

test('a popover is hidden until shown', () => {
    const el = fixture('<div popover>p</div>');
    equal(getComputedStyle(el).display, 'none');
});

test('bold is bolder, small is 80%, nested lists have no margin', () => {
    const box = fixture('<div style="font-weight:300; font-size:20px"><b>b</b><small>s</small><ul><li><ul><li>x</ul></ul></div>');
    truthy(+getComputedStyle(box.querySelector('b')).fontWeight > 300, 'bolder than its parent');
    equal(getComputedStyle(box.querySelector('small')).fontSize, '16px');
    equal(getComputedStyle(box.querySelector('ul ul')).marginTop, '0px');
});

test('a line-height that gives whole pixels, text size not adjusted', () => {
    equal(getComputedStyle(document.documentElement).lineHeight, '19px', '16px × 1.1875');
});

test('form controls have no margin, summary is a list item, hr takes the text color', () => {
    const box = fixture('<div style="color:rgb(1, 2, 3)"><button>b</button><input><details><summary>s</summary></details><hr></div>');
    equal([getComputedStyle(box.querySelector('button')).marginTop, getComputedStyle(box.querySelector('input')).marginLeft], ['0px', '0px']);
    equal(getComputedStyle(box.querySelector('summary')).display, 'list-item');
    equal(getComputedStyle(box.querySelector('hr')).color, 'rgb(1, 2, 3)');
});

test('abbr with a title is underlined dotted', () => {
    const s = getComputedStyle(fixture('<abbr title="HyperText Markup Language">HTML</abbr>'));
    truthy(s.textDecorationLine.includes('underline') && s.textDecorationStyle === 'dotted');
});
