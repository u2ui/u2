import { test, truthy, equal, fixture, until } from '../../../u2/tests/harness.js';
import U2Copy from '../copy.js';
customElements.define('u2-copy', U2Copy);

test('a copy of the content of the element with the id in "for"', async () => {
    const root = fixture('<div id=copy-src><p>hello</p></div><u2-copy for=copy-src></u2-copy>').parentNode;
    const copy = root.lastElementChild;
    await until(() => copy.querySelector('p')?.textContent === 'hello');
});

test('ids in the copy are unique, labels point to the copied fields', async () => {
    const root = fixture('<div id=copy-form><label for=copy-name>Name</label><input id=copy-name></div><u2-copy for=copy-form></u2-copy>').parentNode;
    const copy = root.lastElementChild;
    const input = await until(() => copy.querySelector('input'));
    truthy(input.id && input.id !== 'copy-name', 'a new id');
    equal(copy.querySelector('label').htmlFor, input.id, 'the label follows');
    equal(document.querySelectorAll('#copy-name').length, 1);
});

test('the source may come later', async () => {
    const copy = fixture('<u2-copy for=copy-late></u2-copy>');
    fixture('<div id=copy-late>late</div>');
    await until(() => copy.textContent === 'late');
});

test('sync: follows changes of the source, without sync it does not', async () => {
    const root = fixture('<div id=copy-live>a</div><u2-copy for=copy-live sync></u2-copy><u2-copy for=copy-live></u2-copy>').parentNode;
    const [source, synced, once] = root.children;
    await until(() => synced.textContent === 'a' && once.textContent === 'a');
    source.textContent = 'b';
    await until(() => synced.textContent === 'b', 'synced');
    equal(once.textContent, 'a');
});

test('a disconnected copy stops syncing', async () => {
    const root = fixture('<div id=copy-stop>a</div><u2-copy for=copy-stop sync></u2-copy>').parentNode;
    const [source, copy] = root.children;
    await until(() => copy.textContent === 'a');
    copy.remove();
    source.textContent = 'b';
    await new Promise(r => setTimeout(r, 30));
    equal(copy.textContent, 'a');
});

test('for changed while the old target is still missing: the old one does not win when it comes', async () => {
    const copy = fixture('<u2-copy for=copy-race-a></u2-copy>');
    copy.setAttribute('for', 'copy-race-b');
    fixture('<div id=copy-race-b><p>b</p></div>');
    await until(() => copy.querySelector('p')?.textContent === 'b');
    fixture('<div id=copy-race-a><p>a</p></div>');
    await new Promise(r => setTimeout(r, 50));
    equal(copy.querySelector('p').textContent, 'b');
});
