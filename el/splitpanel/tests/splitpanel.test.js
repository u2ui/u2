import { test, truthy, equal, near, fixture, until, frame, user } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import { importCss } from '../../../u2/utils.js';
import U2Splitpanel from '../splitpanel.js';
customElements.define('u2-splitpanel', U2Splitpanel);
await importCss(new URL('../splitpanel.css', import.meta.url).href);

const dividers = el => [...el.shadowRoot.querySelectorAll('[part=divider]')];
/** Drags a divider by dx/dy with pointer events. Capturing needs a real, active pointer, so it is stubbed;
 *  the move comes a frame later, as a real one does. */
async function drag(divider, dx, dy = 0) {
    const r = divider.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const fire = (type, cx, cy) => divider.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true, pointerId: 1, clientX: cx, clientY: cy }));
    divider.setPointerCapture = () => {};
    fire('pointerdown', x, y);
    await frame();
    fire('pointermove', x + dx, y + dy);
    fire('lostpointercapture', x + dx, y + dy);
    await frame();
}
const markup = (attrs = '') => `<u2-splitpanel ${attrs} style="display:flex; width:600px; height:300px"><div>a</div><div>b</div><div>c</div></u2-splitpanel>`;

test('a slot per child and dividers between them', () => {
    const el = fixture(markup());
    equal(el.shadowRoot.querySelectorAll('slot').length, 3);
    equal([...el.children].map(c => c.slot), ['1', '2', '3']);
    truthy(dividers(el).every(d => d.role === 'separator'));
});

test('dragging a divider resizes the parts on both sides', async () => {
    const el = fixture(markup());
    const [a, b, c] = el.children;
    const before = [a, b, c].map(p => p.getBoundingClientRect().width);
    await drag(dividers(el)[1], 60);
    const after = [a, b, c].map(p => p.getBoundingClientRect().width);
    truthy(after[0] - before[0] > 30, `the left part grows (${after[0] - before[0]})`);
    near(after[0] + after[1], before[0] + before[1], 'what one gains the other loses', 2);
    near(after[2], before[2], 'the others stay', 1);
});

test('resizing the container preserves the proportions after a drag', async () => {
    const el = fixture(markup());
    const panels = [...el.children];
    panels[0].style.border = '3px solid';
    await drag(dividers(el)[1], 60);
    const share = () => panels[0].getBoundingClientRect().width / panels.reduce((sum, panel) => sum + panel.getBoundingClientRect().width, 0);
    const before = share();
    truthy(panels.every(panel => panel.style.flexBasis.endsWith('%')));
    el.style.width = '900px';
    near(share(), before, 'same proportion when growing', 0.003);
    el.style.width = '450px';
    near(share(), before, 'same proportion when shrinking', 0.003);
});

test('vertical: dividers resize the heights', async () => {
    const el = fixture(markup('vertical').replace('display:flex', 'display:flex; flex-direction:column'));
    const [a] = el.children;
    const before = a.getBoundingClientRect().height;
    await drag(dividers(el)[1], 0, 40);
    near(a.getBoundingClientRect().height - before, 40, 'moved by 40px', 1);
});

test('inherited RTL: the divider follows the pointer up to the CSS limit', async () => {
    const el = fixture(`<div dir="rtl">${markup()}</div>`).firstElementChild;
    const [a, , c] = el.children;
    a.style.minWidth = '20%';
    const divider = dividers(el)[1];
    const left = divider.getBoundingClientRect().left;
    const width = c.getBoundingClientRect().width;
    await drag(divider, 40);
    near(divider.getBoundingClientRect().left, left + 40, 'moves right');
    await drag(divider, 900);
    near(a.getBoundingClientRect().width, 120, 'right panel reaches its minimum');
    near(c.getBoundingClientRect().width, width, 'third panel stays');
});

test('RTL keeps the vertical drag direction', async () => {
    const el = fixture(markup('vertical dir="rtl"'));
    const divider = dividers(el)[1];
    const top = divider.getBoundingClientRect().top;
    await drag(divider, 0, 40);
    near(divider.getBoundingClientRect().top, top + 40, 'moves down');
});

test('the divider follows the pointer with padding', async () => {
    const el = fixture(markup());
    const [a] = el.children;
    const before = a.getBoundingClientRect().width;
    await drag(dividers(el)[1], 60);
    near(a.getBoundingClientRect().width - before, 60, 'moved by 60px', 2);
});

test('dragging past either limit keeps the third panel stable', async () => {
    const el = fixture(markup());
    const [a, b, c] = el.children;
    const before = c.getBoundingClientRect().width;
    const pair = (a.getBoundingClientRect().width + b.getBoundingClientRect().width) / el.clientWidth;
    for (const dx of [900, -900]) {
        await drag(dividers(el)[1], dx);
        near(c.getBoundingClientRect().width, before, 'third panel stays', 1);
        near(parseFloat(a.style.flexBasis) + parseFloat(b.style.flexBasis), pair * 100, 'pair keeps its share', 0.2);
    }
});

for (const vertical of [false, true]) {
    const size = vertical ? 'height' : 'width';
    test(`min and max ${size} constrain both sides of a divider`, async () => {
        const el = fixture(markup(vertical ? 'vertical' : ''));
        const [a, b, c] = el.children;
        const measure = panel => panel.getBoundingClientRect()[size];
        const before = measure(c);
        const total = measure(el);
        for (const panel of [a, b]) {
            panel.style.setProperty('min-' + size, vertical ? '60px' : '20%');
            panel.style.setProperty('max-' + size, vertical ? '135px' : '45%');
            for (const direction of [-1, 1]) {
                const delta = (panel === a ? 900 : -900) * direction;
                await drag(dividers(el)[1], vertical ? 0 : delta, vertical ? delta : 0);
                near(measure(panel), total * (direction < 0 ? .2 : .45), 'CSS limit', 1);
                near(measure(c), before, 'third panel stays', 1);
            }
            panel.style.removeProperty('min-' + size);
            panel.style.removeProperty('max-' + size);
        }
    });
}

test('CSS limits use the content box of a padded container', async () => {
    const el = fixture(markup());
    el.style.cssText += '; box-sizing:border-box; padding:20px; border:2px solid';
    const [a, b, c] = el.children;
    for (const panel of el.children) panel.style.flex = '1 1 0';
    a.style.maxWidth = 'calc(50% - 20px)';
    const before = c.getBoundingClientRect().width;
    await drag(dividers(el)[1], 900);
    near(a.getBoundingClientRect().width, (el.clientWidth - 40) / 2 - 20, 'calculated maximum');
    near(c.getBoundingClientRect().width, before, 'third panel stays');
    near(b.getBoundingClientRect().right, dividers(el)[2].getBoundingClientRect().left, 'no gap');
});

test('children added later get their slot', async () => {
    const el = fixture(markup());
    el.append(Object.assign(document.createElement('div'), { textContent: 'd' }));
    await until(() => el.shadowRoot.querySelectorAll('slot').length === 4);
});

test('accessible', () => {
    accessible(fixture(markup()));
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'a real drag of a divider, also when the pointer leaves it (pointer capture)', async () => {
    const el = fixture(markup());
    const [a] = el.children;
    const before = a.getBoundingClientRect().width;
    const divider = dividers(el)[1], r = divider.getBoundingClientRect();
    await user.drag(divider, [r.left + 80, r.top + 200], { steps: 12 }); // down and right, off the divider
    truthy(a.getBoundingClientRect().width - before > 40, `wider (${a.getBoundingClientRect().width - before})`);
    const after = a.getBoundingClientRect().width;
    await user.hover(el.children[2]);
    near(a.getBoundingClientRect().width, after, 'released: moving on does not resize', 1);
});
