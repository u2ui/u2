import { test, truthy, equal, fixture, until, frame } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import U2Breadcrumb from '../breadcrumb.js';
customElements.define('u2-breadcrumb', U2Breadcrumb);

const here = location.href.split('#')[0].split('?')[0];
const markup = `<u2-breadcrumb><a href="/">Home</a><a href="/docs/">Docs</a><a href="${here}">This page</a></u2-breadcrumb>`;
const ld = el => JSON.parse(el.querySelector('script[type="application/ld+json"]').textContent);

test('a list of the links with separators, in a labelled nav', async () => {
    const el = fixture(markup);
    const nav = el.shadowRoot.querySelector('nav');
    equal(nav.ariaLabel, 'Breadcrumb');
    const lis = nav.querySelectorAll('ol > li');
    equal(lis.length, 3);
    truthy([...lis].every(li => li.querySelector('[part=separator]')), 'a separator per item');
    await frame();
    equal([...lis].map(li => li.querySelector('slot').assignedElements()[0]?.textContent), ['Home', 'Docs', 'This page']);
});

test('the link to the current page is marked and no longer a link', () => {
    const el = fixture(markup);
    const current = el.querySelector('[aria-current]');
    equal(current.textContent, 'This page');
    equal(current.ariaCurrent, 'page');
    truthy(!current.hasAttribute('href') && current.dataset.href, 'href kept in data-href');
});

test('BreadcrumbList as JSON-LD for search engines', () => {
    const data = ld(fixture(markup));
    equal(data['@type'], 'BreadcrumbList');
    equal(data.itemListElement.map(i => [i.position, i.name]), [[1, 'Home'], [2, 'Docs'], [3, 'This page']]);
    equal(data.itemListElement[1].item, new URL('/docs/', location.origin).href, 'absolute urls');
});

test('a link added later is listed', async () => {
    const el = fixture(markup);
    el.insertBefore(Object.assign(document.createElement('a'), { href: '/x/', textContent: 'X' }), el.querySelector('script'));
    await until(() => el.shadowRoot.querySelectorAll('li').length === 4);
    equal(ld(el).itemListElement.length, 4);
    equal(ld(el).itemListElement[2].item, here, 'rendered again: the current page keeps its url');
});

test('auto: built from the path of the url', () => {
    const el = fixture('<u2-breadcrumb auto></u2-breadcrumb>');
    const links = [...el.querySelectorAll('a')];
    const parts = location.pathname.split('/').filter(Boolean);
    equal(links.length, parts.length + 1, 'home plus one per path segment');
    equal(links[0].textContent, 'Home');
    equal(links[1].textContent, parts[0].replaceAll('-', ' ').replace(/\b\w/g, l => l.toUpperCase()));
});

test('accessible', async () => {
    const el = fixture(markup);
    await frame();
    accessible(el);
});
