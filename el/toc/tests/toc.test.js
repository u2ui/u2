import { test, truthy, equal, fixture, until } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import U2Toc from '../toc.js';
customElements.define('u2-toc', U2Toc);

/** The toc as nested text: "a(b,c),d" */
const outline = ul => [...ul.children].map(li => li.firstElementChild.textContent + (li.querySelector(':scope > ul') ? `(${outline(li.querySelector(':scope > ul'))})` : '')).join(',');
const tocOf = el => until(() => el.querySelector('nav > ul'), 'built');

test('the headings of the scope, nested by level', async () => {
    const root = fixture(`<u2-toc for=toc-doc></u2-toc><article id=toc-doc>
        <h2>A</h2><h3>A1</h3><h3>A2</h3><h2>B</h2><h4>B deep</h4><h2>C</h2></article>`).parentNode;
    const ul = await tocOf(root.firstElementChild);
    equal(outline(ul), 'A(A1,A2),B(B deep),C');
});

test('skipped and uneven levels', async () => {
    const root = fixture(`<u2-toc for=toc-uneven from=2></u2-toc><div id=toc-uneven>
        <h3>pre</h3><h2>A</h2><h4>a deep</h4><h3>a</h3><h2>B</h2><h3>b</h3></div>`).parentNode;
    equal(outline(await tocOf(root.firstElementChild)), 'pre,A(a deep,a),B(b)');
    equal(root.querySelectorAll('u2-toc nav > ul').length, 1, 'one top list');
    equal(root.querySelectorAll('u2-toc nav > li').length, 0, 'every item in a list');
});

test('links to the headings, which get an id if they have none', async () => {
    const root = fixture(`<u2-toc for=toc-ids></u2-toc><div id=toc-ids><h2 id=own>Own</h2><h2>Second  Heading</h2><h2>x</h2></div>`).parentNode;
    const ul = await tocOf(root.firstElementChild);
    const links = [...ul.querySelectorAll('a')];
    equal(links.map(a => a.hash), ['#own', '#u2-toc-second-heading', '#u2-toc-x']);
    equal(root.querySelector('#u2-toc-second-heading').textContent, 'Second  Heading');
});

test('from/to limit the levels; auto starts at the first level with two headings', async () => {
    const root = fixture(`<u2-toc for=toc-lv></u2-toc><u2-toc for=toc-lv from=3 to=3></u2-toc>
        <div id=toc-lv><h1>Title</h1><h2>A</h2><h3>a</h3><h2>B</h2><h3>b</h3></div>`).parentNode;
    const [auto, three] = root.querySelectorAll('u2-toc');
    equal(outline(await tocOf(auto)), 'A(a),B(b)', 'a single h1 is the title, not part of the toc');
    equal(outline(await tocOf(three)), 'a,b');
});

test('heading text is text, not markup', async () => {
    const root = fixture(`<u2-toc for=toc-x></u2-toc><div id=toc-x><h2>&lt;img src=x onerror=alert(1)&gt;</h2><h2>b</h2></div>`).parentNode;
    const ul = await tocOf(root.firstElementChild);
    truthy(!ul.querySelector('img'));
    equal(ul.querySelector('a').textContent, '<img src=x onerror=alert(1)>');
});

test.todo('two headings with the same text get different ids', async () => {
    const root = fixture(`<u2-toc for=toc-dup></u2-toc><div id=toc-dup><h2>Same</h2><h2>Same</h2></div>`).parentNode;
    await tocOf(root.firstElementChild);
    const [a, b] = root.querySelectorAll('#toc-dup h2');
    truthy(a.id !== b.id);
});

test('a missing scope builds nothing', async () => {
    const el = fixture('<u2-toc for=nope></u2-toc>');
    await new Promise(r => requestAnimationFrame(r));
    equal(el.innerHTML, '');
});

test.todo('accessible: a named navigation (one nav among others needs a name)', async () => {
    const root = fixture(`<u2-toc for=toc-a11y></u2-toc><div id=toc-a11y><h2>A</h2><h2>B</h2></div>`).parentNode;
    const nav = await until(() => root.querySelector('u2-toc nav'));
    accessible(root.firstElementChild);
    truthy(nav.ariaLabel || nav.getAttribute('aria-labelledby'), 'one nav among others needs a name');
});
