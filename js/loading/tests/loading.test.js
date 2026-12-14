import { test, truthy, equal, fixture, until, tick } from '../../../u2/tests/harness.js';
import { mark, done } from '../loading.js';

test('mark(): busy at once, the loading look after the delay; done() ends it', async () => {
    const el = fixture('<div>content</div>');
    const finish = mark(el, { delay: 30 });
    equal(el.ariaBusy, 'true');
    truthy(!el.classList.contains('u2Loading'), 'not yet: short tasks do not flicker');
    await until(() => el.classList.contains('u2Loading'), 'after the delay');
    finish();
    truthy(!el.classList.contains('u2Loading') && !el.hasAttribute('aria-busy'));
});

test('a done() before the delay shows nothing', async () => {
    const el = fixture('<div>content</div>');
    const finish = mark(el, { delay: 30 });
    finish();
    await tick(60);
    truthy(!el.classList.contains('u2Loading'));
});

test('several tasks: loading until the last one is done', () => {
    const el = fixture('<div></div>');
    const a = mark(el), b = mark(el);
    a();
    equal(el.ariaBusy, 'true', 'one is still running');
    b();
    equal(el.ariaBusy, null);
});

test('its inline style is restored', async () => {
    const el = fixture('<div style="color: red">x</div>');
    const finish = mark(el);
    await until(() => el.classList.contains('u2Loading'));
    truthy(el.style.backgroundImage, 'the spinner as a background');
    finish();
    equal(el.getAttribute('style'), 'color: red;');
});

test('new content ends it (the thing that was loading arrived)', async () => {
    const el = fixture('<div></div>');
    mark(el);
    el.append('loaded');
    await until(() => !el.hasAttribute('aria-busy'));
});

test('an image: until it has loaded or failed', async () => {
    const img = fixture('<img>');
    mark(img);
    img.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
    await until(() => !img.hasAttribute('aria-busy'), 'loaded');
    const broken = fixture('<img>');
    mark(broken);
    broken.src = 'data:image/png;base64,broken';
    await until(() => !broken.hasAttribute('aria-busy'), 'failed');
});

test('ended twice (new content, then the image load): its inline style stays', async () => {
    const img = fixture(`<img style="width:10px">`);
    mark(img);
    img.append(document.createTextNode('')); // ends it through the mutation observer
    await new Promise(r => setTimeout(r));
    img.dispatchEvent(new Event('load'));
    equal(img.style.width, '10px');
});

test('a list of elements, one function to end all', () => {
    const root = fixture('<i></i><i></i>').parentNode;
    const finish = mark(root.querySelectorAll('i'));
    truthy([...root.children].every(i => i.ariaBusy === 'true'));
    finish();
    truthy([...root.children].every(i => !i.ariaBusy));
});

test('styles go into the root of the element, also a shadow root', () => {
    const host = fixture('<div></div>');
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<p>x</p>';
    const finish = mark(shadow.firstElementChild);
    truthy(shadow.adoptedStyleSheets.length);
    finish();
});

test('a finish function called twice does not end another task', () => {
    const el = fixture('<div></div>');
    const a = mark(el), b = mark(el);
    a(); a();
    equal(el.ariaBusy, 'true', 'b is still running');
    b();
    equal(el.ariaBusy, null);
});

test('a select is one element, not a list of its options', () => {
    const el = fixture('<select><option>a<option>b</select>');
    const finish = mark(el);
    equal(el.ariaBusy, 'true');
    finish();
});
