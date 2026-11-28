import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../base.css', import.meta.url).href);

test('border-box everywhere', () => {
    const el = fixture('<div style="width:100px; padding:10px; border:2px solid"><p style="padding:5px">x</p></div>');
    equal([el.offsetWidth, getComputedStyle(el.firstElementChild).boxSizing], [100, 'border-box']);
});

test('media stay inside their container', () => {
    const box = fixture('<div style="width:100px"><img width=500 height=100 src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></div>');
    truthy(box.firstElementChild.getBoundingClientRect().width <= 100);
});

test('hidden is hidden, also with a display set by a class', () => {
    fixture('<style>.shown { display:flex }</style>');
    equal(getComputedStyle(fixture('<div class=shown hidden>x</div>')).display, 'none');
});

test('form controls take the font of their surroundings', () => {
    const box = fixture('<div style="font: italic 23px serif"><button>b</button><input><select></select><textarea></textarea></div>');
    for (const el of box.children) equal([getComputedStyle(el).fontSize, getComputedStyle(el).fontStyle], ['23px', 'italic'], el.localName);
});
