import { test, truthy, equal, fixture, until, frame, watchConsole } from '../../../u2/tests/harness.js';
import { customAttributes } from '../../../js/customAttribute/customAttribute.js';
import ambience from '../ambience.js';
customAttributes.define('u2-ambience', ambience); // the file only exports its definition

/** A same-origin image of vertical stripes: [[color, width], …], at most 64px wide: not scaled, no blended edges */
function image(stripes) {
    const canvas = document.createElement('canvas');
    canvas.width = stripes.reduce((sum, [, w]) => sum + w, 0);
    canvas.height = 10;
    const ctx = canvas.getContext('2d');
    let x = 0;
    for (const [color, w] of stripes) { ctx.fillStyle = color; ctx.fillRect(x, 0, w, 10); x += w; }
    return canvas.toDataURL();
}
const RED = image([['#ff0000', 10]]);
const BLUE = image([['#0000ff', 10]]);
const prop = (el, name) => el.style.getPropertyValue('--u2-ambience-' + name);

test('shares the palette of the first image, by area and colorfulness', async () => {
    // the red covers half the gray's area, but catches the eye: first
    const el = fixture(`<div u2-ambience><img src="${image([['#808080', 30], ['#ff0000', 15], ['#000080', 5]])}"></div>`);
    await until(() => prop(el, '1'), 'colors are set');
    equal(prop(el, '1'), '#ff0000');
    equal(prop(el, '2'), '#808080');
    equal(prop(el, '3'), '#000080');
    equal(prop(el, '5'), '#000080', 'fewer than five colors: the last repeats');
});

test('too few distinct colors: the similar ones fill up before one repeats', async () => {
    // red and orange: apart enough to be two colors, too close to count as distinct
    const el = fixture(`<div u2-ambience><img src="${image([['#ff0000', 20], ['#ff7000', 15], ['#0000ff', 10]])}"></div>`);
    await until(() => prop(el, '1'));
    const values = ['1', '2', '3'].map(n => prop(el, n));
    equal(new Set(values).size, 3, `three different: ${values}`);
});

test('a colorless image: by area', async () => {
    const el = fixture(`<div u2-ambience><img src="${image([['#202020', 30], ['#e0e0e0', 15]])}"></div>`);
    await until(() => prop(el, '1'));
    equal(prop(el, '1'), '#202020');
    equal(prop(el, '2'), '#e0e0e0');
    equal(prop(el, '5'), '#e0e0e0', 'two colors: the last repeats');
});

test('an area spread over nearby shades counts as one color', async () => {
    // two greens in neighbouring buckets, a third each: apart each would trail the red, together they lead
    const el = fixture(`<div u2-ambience><img src="${image([['#208020', 10], ['#20a020', 10], ['#ff0000', 10]])}"></div>`);
    await until(() => prop(el, '1'));
    truthy(prop(el, '1') !== '#ff0000', `a green first: ${prop(el, '1')}`);
    equal(prop(el, '2'), '#ff0000');
});

test('accent is the most vivid', async () => {
    const el = fixture(`<div u2-ambience><img src="${image([['#808080', 30], ['#ff0000', 6], ['#ffffff', 7], ['#000000', 7]])}"></div>`);
    await until(() => prop(el, 'accent'));
    equal(prop(el, 'accent'), '#ff0000');
});

test('a hidden image and one in a hidden part are skipped', async () => {
    const el = fixture(`<div u2-ambience><img hidden src="${BLUE}"><div aria-hidden=true><img src="${BLUE}"></div><img src="${RED}"></div>`);
    await until(() => prop(el, '1'));
    equal(prop(el, '1'), '#ff0000');
});

test('the source follows the visible slide', async () => {
    const el = fixture(`<div u2-ambience><div aria-hidden=false><img src="${RED}"></div><div aria-hidden=true><img src="${BLUE}"></div></div>`);
    await until(() => prop(el, '1') === '#ff0000');
    const [a, b] = el.children;
    a.ariaHidden = 'true';
    b.ariaHidden = 'false';
    await until(() => prop(el, '1') === '#0000ff', 'the second slide gives the colors');
});

test('the source follows the visible slide, when the slides are the images', async () => {
    const el = fixture(`<div u2-ambience><img aria-hidden=false src="${RED}"><img aria-hidden=true src="${BLUE}"></div>`);
    await until(() => prop(el, '1') === '#ff0000');
    const [a, b] = el.children;
    a.ariaHidden = 'true';
    b.ariaHidden = 'false';
    await until(() => prop(el, '1') === '#0000ff', 'the second image gives the colors');
});

test('a new src reads again', async () => {
    const el = fixture(`<div u2-ambience><img src="${RED}"></div>`);
    await until(() => prop(el, '1') === '#ff0000');
    el.querySelector('img').src = BLUE;
    await until(() => prop(el, '1') === '#0000ff');
});

test('the value selects the source', async () => {
    const el = fixture(`<div u2-ambience=".cover"><img src="${RED}"><img class=cover src="${BLUE}"></div>`);
    await until(() => prop(el, '1'));
    equal(prop(el, '1'), '#0000ff');
});

test('a canvas is a source too', async () => {
    const el = fixture(`<div u2-ambience><canvas width=4 height=4></canvas></div>`);
    const canvas = el.querySelector('canvas');
    canvas.getContext('2d').fillStyle = '#00ff00';
    canvas.getContext('2d').fillRect(0, 0, 4, 4);
    el.setAttribute('u2-ambience', 'canvas'); // read again: a canvas has no load event
    await until(() => prop(el, '1'));
    equal(prop(el, '1'), '#00ff00');
});

test('fires u2-ambience.change with the colors', async () => {
    const el = fixture(`<div u2-ambience></div>`);
    let detail;
    el.addEventListener('u2-ambience.change', e => detail = e.detail);
    el.innerHTML = `<img src="${RED}">`;
    await until(() => detail, 'the event fired');
    equal(detail.palette.length, 5);
    equal(detail.accent.color, '#ff0000');
    equal(detail.palette[0].share, 1);
});

test('removing the attribute removes the properties', async () => {
    const el = fixture(`<div u2-ambience><img src="${RED}"></div>`);
    await until(() => prop(el, '1'));
    el.removeAttribute('u2-ambience');
    await frame();
    equal(prop(el, '1'), '');
    equal(prop(el, 'accent'), '');
});

test('an invalid selector warns', async () => {
    const warns = watchConsole('warn');
    fixture(`<div u2-ambience="::invalid("><img src="${RED}"></div>`);
    await frame();
    truthy(warns.some(call => call.text.includes('invalid selector')), 'a warning');
});
