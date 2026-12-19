import { test, truthy, equal, near, fixture, until, frame, key, user } from '../../../u2/tests/harness.js';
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

test('instances share the divider stylesheet and keep their own orientation', () => {
    const row = fixture(markup());
    const column = fixture(markup('vertical'));
    const [sheet] = row.shadowRoot.adoptedStyleSheets;
    truthy(sheet && sheet === column.shadowRoot.adoptedStyleSheets[0]);
    equal(getComputedStyle(dividers(row)[1]).cursor, 'col-resize');
    equal(getComputedStyle(dividers(column)[1]).cursor, 'row-resize');
});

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

test('keyboard resizing respects CSS limits and reports percentages', async () => {
    const el = fixture(markup());
    const [a, , c] = el.children;
    a.style.minWidth = '20%';
    a.style.maxWidth = '45%';
    const divider = dividers(el)[1];
    await until(() => divider.ariaValueNow === '33');
    equal(divider.ariaOrientation, 'vertical');
    divider.focus();
    equal(divider.ariaValueMin, '20');
    equal(divider.ariaValueMax, '45');
    const before = c.getBoundingClientRect().width;
    truthy(!key(divider, 'ArrowDown').defaultPrevented);
    truthy(key(divider, 'Home').defaultPrevented);
    equal(a.clientWidth, 120);
    equal(divider.ariaValueNow, '20');
    equal(divider.ariaValueMin, '20');
    key(divider, 'End');
    equal(a.clientWidth, 270);
    equal(divider.ariaValueMax, '45');
    key(divider, 'ArrowLeft');
    equal(divider.ariaValueNow, '44');
    near(c.getBoundingClientRect().width, before);
    truthy(a.style.flexBasis.endsWith('%'));
});

test('focus refreshes the percentage of a fixed panel after a resize', async () => {
    const el = fixture(markup());
    el.firstElementChild.style.flex = '0 0 150px';
    const divider = dividers(el)[1];
    await until(() => divider.ariaValueNow === '25');
    el.style.width = '750px';
    divider.focus();
    equal(divider.ariaValueNow, '20');
});

test('focus reports the physical border box for vertical text', async () => {
    const el = fixture(markup());
    const panel = el.firstElementChild;
    panel.style.cssText = 'writing-mode:vertical-rl; border:4px solid; flex:0 0 120px';
    const divider = dividers(el)[1];
    await until(() => divider.ariaValueNow === '20');
    panel.style.flexBasis = '180px';
    divider.focus();
    equal(divider.ariaValueNow, '30');
});

test('keyboard input refreshes the range after a container resize', async () => {
    const el = fixture(markup());
    el.firstElementChild.style.minWidth = '120px';
    const divider = dividers(el)[1];
    divider.focus();
    await until(() => divider.ariaValueMin === '20');
    el.style.width = '800px';
    key(divider, 'Home');
    equal(divider.ariaValueMin, '15');
    equal(divider.ariaValueNow, '15');
});

test('dragging updates both affected percentages without a resize notification', async () => {
    const el = fixture(markup());
    await frame();
    await drag(dividers(el)[1], 60);
    for (const i of [0, 1]) {
        const share = el.children[i].getBoundingClientRect().width / el.clientWidth;
        equal(dividers(el)[i + 1].ariaValueNow, String(Math.round(share * 100)));
    }
});

test('arrows follow the divider in RTL and vertical layouts', () => {
    for (const vertical of [false, true]) {
        const el = fixture(markup(vertical ? 'vertical dir=rtl' : 'dir=rtl'));
        const divider = dividers(el)[1];
        equal(divider.ariaOrientation, vertical ? 'horizontal' : 'vertical');
        const position = () => divider.getBoundingClientRect()[vertical ? 'top' : 'left'];
        const start = position();
        key(divider, vertical ? 'ArrowDown' : 'ArrowRight');
        near(position() - start, vertical ? 3 : 6);
        key(divider, vertical ? 'ArrowUp' : 'ArrowLeft');
        near(position(), start);
        key(divider, vertical ? 'ArrowDown' : 'ArrowRight', { shiftKey: true });
        const large = vertical ? 30 : 60;
        near(position() - start, large);
        truthy(key(divider, vertical ? 'ArrowUp' : 'ArrowLeft', { ctrlKey: true }).defaultPrevented);
        near(position() - start, large - 1);
        truthy(el.firstElementChild.style.flexBasis.endsWith('%'));
        truthy(!key(divider, 'Home', { ctrlKey: true }).defaultPrevented);
    }
});

test.skip(!user.available, 'Tab reaches each visible divider in order', async () => {
    const wrapper = fixture(`<div><button>Start</button>${markup()}<button>Finish</button></div>`);
    const el = wrapper.querySelector('u2-splitpanel');
    wrapper.firstElementChild.focus();
    for (const divider of dividers(el).slice(1, -1)) {
        await user.press('Tab');
        truthy(el.shadowRoot.activeElement === divider);
        truthy(divider.matches(':focus-visible'));
    }
    await user.press('Tab');
    truthy(document.activeElement === wrapper.lastElementChild);
});

test('clicking a divider leaves the original sizing intact', async () => {
    const el = fixture(markup());
    await drag(dividers(el)[1], 0);
    truthy([...el.children].every(panel => !panel.style.flexBasis));
});

test('a nested control with its own divider part keeps its keys', () => {
    const el = fixture(markup());
    const input = document.createElement('input');
    input.part.add('divider');
    el.firstElementChild.append(input);
    truthy(!key(input, 'ArrowLeft').defaultPrevented);
});

test('changing orientation and removing a panel updates the dividers', async () => {
    const el = fixture(markup());
    el.setAttribute('vertical', '');
    await until(() => dividers(el)[1].ariaOrientation === 'horizontal');
    el.lastElementChild.remove();
    await until(() => dividers(el).length === 3);
    equal(dividers(el).map(d => d.tabIndex), [-1, 0, -1]);
    await until(() => dividers(el)[1].ariaValueNow !== null);
});

test('measuring limits on focus preserves horizontal scrolling', () => {
    const el = fixture(markup());
    const a = el.firstElementChild;
    a.style.flexBasis = '200px';
    a.style.maxWidth = 'calc(100% - 10px)';
    a.innerHTML = '<div style="width:450px">wide content</div>';
    a.scrollLeft = 100;
    equal(a.scrollLeft, 100);
    dividers(el)[1].focus();
    equal(a.scrollLeft, 100);
});

test('an intrinsic minimum keeps the third panel stable', async () => {
    const el = fixture(markup());
    const [a, , c] = el.children;
    a.style.minWidth = 'min-content';
    a.innerHTML = '<div style="width:100px"></div>';
    const before = c.getBoundingClientRect().width;
    await drag(dividers(el)[1], -900);
    near(c.getBoundingClientRect().width, before, 'third panel stays', 1);
});

test('accessible', () => {
    accessible(fixture(markup()));
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'a real drag of a divider, also when the pointer leaves it (pointer capture)', async () => {
    const el = fixture(markup());
    const [a] = el.children;
    const before = a.getBoundingClientRect().width;
    el.scrollIntoView({block: 'center', behavior: 'instant'});
    const divider = dividers(el)[1], r = divider.getBoundingClientRect();
    await user.drag(divider, [r.left + 80, r.top + 200], { steps: 12 }); // down and right, off the divider
    truthy(a.getBoundingClientRect().width - before > 40, `wider (${a.getBoundingClientRect().width - before})`);
    const after = a.getBoundingClientRect().width;
    await user.hover(el.children[2]);
    near(a.getBoundingClientRect().width, after, 'released: moving on does not resize', 1);
});
