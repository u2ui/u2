import { test, truthy, equal, fixture, until, after } from '../../../u2/tests/harness.js';
import { customAttributes } from '../../../js/customAttribute/customAttribute.js';
import scrollspy from '../scrollspy.js';
customAttributes.define('u2-scrollspy', scrollspy); // the file only exports its definition

after(() => scrollTo(0, 0));
const active = nav => [...nav.querySelectorAll('a.active')].map(a => a.hash);

function page(sections = ['s1', 's2', 's3']) {
    const root = fixture(`
        <nav u2-scrollspy style="position:fixed; top:0; right:0">${sections.map(id => `<a href="#${id}">${id}</a>`).join('')}<a href="https://example.com/#s1">foreign</a></nav>
        ${sections.map(id => `<section id=${id} style="height:150vh">${id}</section>`).join('')}`).parentNode;
    return [root.querySelector('nav'), root];
}

test('the link of the section in view is active', async () => {
    const [nav] = page();
    await until(() => active(nav).length, 'a link becomes active');
    equal(active(nav), ['#s1']);
});

test('scrolling moves the active class along', async () => {
    const [nav, root] = page();
    await until(() => active(nav).length);
    root.querySelector('#s2').scrollIntoView();
    await until(() => active(nav).join() === '#s2', 'second section');
    root.querySelector('#s3').scrollIntoView();
    await until(() => active(nav).join() === '#s3', 'third section');
});

test('links to other pages are ignored', async () => {
    const [nav] = page();
    await until(() => active(nav).length);
    truthy(!nav.querySelector('a[href^="https"]').classList.contains('active'));
});

test('links added later are picked up', async () => {
    const [nav, root] = page(['s1']);
    root.insertAdjacentHTML('beforeend', '<section id=late style="height:150vh">late</section>');
    nav.insertAdjacentHTML('beforeend', '<a href="#late">late</a>');
    root.querySelector('#late').scrollIntoView();
    await until(() => active(nav).join() === '#late', 'the new link becomes active');
});

test('a link to an encoded id', async () => {
    const root = fixture(`<nav u2-scrollspy><a href="#gr%C3%BCn">grün</a></nav><section id="grün" style="height:50vh">x</section>`).parentNode;
    const nav = root.querySelector('nav');
    await until(() => active(nav).length, 'decoded id is found');
});
