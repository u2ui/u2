import { test, truthy, equal, near, fixture } from '../../../u2/tests/harness.js';
import { importCss } from '../../../u2/utils.js';
await importCss(new URL('../width.css', import.meta.url).href);

test('centered at --width, with padding at the sides', () => {
    const box = fixture('<div style="width:1000px"><div class=u2-width style="--width:400px">x</div></div>');
    const el = box.firstElementChild;
    equal(getComputedStyle(el).maxWidth, '400px');
    near(el.getBoundingClientRect().left - box.getBoundingClientRect().left, (1000 - 400 - 32) / 2, 'centered', 1);
});

test('narrower than --width: the full width minus the padding', () => {
    const box = fixture('<div style="width:300px"><div class=u2-width style="--width:400px">x</div></div>');
    near(box.firstElementChild.getBoundingClientRect().width, 300, 'full width', 1);
});

test('nested: no second padding', () => {
    const outer = fixture('<div class=u2-width><div class=u2-width>x</div></div>');
    equal(getComputedStyle(outer.firstElementChild).paddingLeft, '0px');
});
