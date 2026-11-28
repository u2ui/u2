import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../unstyle.css', import.meta.url).href);

test('a button that looks like its text', () => {
    fixture('<style>button { border:3px solid red; padding:9px; background:red }</style>'); // as a stylesheet of the page would
    const button = fixture('<p style="color:rgb(10, 20, 30)"><button class=u2-unstyle>x</button></p>').firstElementChild;
    const s = getComputedStyle(button);
    equal([s.borderTopWidth, s.paddingTop, s.backgroundColor, s.color], ['0px', '0px', 'rgba(0, 0, 0, 0)', 'rgb(10, 20, 30)']);
});

test('stronger than ordinary styles (a class twice is not enough to win)', () => {
    fixture('<style>button.x.y { padding: 9px }</style>');
    equal(getComputedStyle(fixture('<button class="u2-unstyle x y">x</button>')).paddingTop, '0px');
});

test('also on hover and focus, and for links and inputs', () => {
    fixture('<style>a:focus { background: red } input { border: 2px solid red; padding: 5px }</style>');
    const a = fixture('<a href="#x" class=u2-unstyle>x</a>');
    a.focus();
    equal(getComputedStyle(a).backgroundColor, 'rgba(0, 0, 0, 0)');
    const input = getComputedStyle(fixture('<input class=u2-unstyle>'));
    equal([input.borderTopWidth, input.paddingLeft], ['0px', '0px']);
});
