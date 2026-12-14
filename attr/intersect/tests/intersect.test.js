import { test, truthy, equal, fixture, until, after } from '../../../u2/tests/harness.js';
import { customAttributes } from '../../../js/customAttribute/customAttribute.js';
import intersect from '../intersect.js';
customAttributes.define('u2-intersect', intersect); // the file only exports its definition

const spacer = h => `<div style="height:${h}"></div>`;
after(() => scrollTo(0, 0));

test('an element in view is marked: attribute, class and enter event', async () => {
    const box = fixture(`<div u2-intersect style="height:50px">x</div>`);
    let entered = 0;
    box.addEventListener('u2-intersect.enter', () => entered++);
    await until(() => box.classList.contains('u2-intersected'), 'u2-intersected');
    const values = box.getAttribute('u2-intersect').split(' ');
    truthy(values.includes('0') && values.includes('1'), `fully visible: "${values}"`);
    await until(() => entered, 'enter event');
});

test('an element far out of view is not marked and gets a leave event', async () => {
    const root = fixture(`${spacer('300vh')}<div u2-intersect style="height:50px">x</div>`).parentNode;
    const box = root.lastElementChild;
    const left = new Promise(r => box.addEventListener('u2-intersect.leave', r, { once: true }));
    await left;
    truthy(!box.classList.contains('u2-intersected'));
    equal(box.getAttribute('u2-intersect'), '', 'no thresholds, not above');
});

test('scrolled past: "above"', async () => {
    const root = fixture(`<div u2-intersect style="height:50px">x</div>${spacer('300vh')}`).parentNode;
    const box = root.firstElementChild;
    await until(() => box.classList.contains('u2-intersected'));
    scrollTo(0, box.getBoundingClientRect().top + scrollY + innerHeight * 2);
    await until(() => box.getAttribute('u2-intersect') === 'above', 'marked above, not intersecting');
    scrollTo(0, 0);
});

test('--u2-intersect-threshold: intersected only once that much is visible', async () => {
    const root = fixture(`${spacer('150vh')}<div u2-intersect style="height:200px; --u2-intersect-threshold:.5">x</div>${spacer('150vh')}`).parentNode;
    const box = root.children[1];
    const show = px => scrollTo(0, box.getBoundingClientRect().top + scrollY - innerHeight + px); // px of it in view
    show(50);
    await until(() => box.getAttribute('u2-intersect')?.split(' ').includes('0'), '25% visible: intersecting');
    truthy(!box.classList.contains('u2-intersected'), 'but not enough for the threshold');
    show(150);
    await until(() => box.classList.contains('u2-intersected'), 'intersected at 75%');
    scrollTo(0, 0);
});

test('events only on a change: passing more thresholds sends no second enter', async () => {
    const root = fixture(`${spacer('150vh')}<div u2-intersect style="height:200px">x</div>${spacer('150vh')}`).parentNode;
    const box = root.children[1];
    const events = [];
    for (const type of ['enter', 'leave']) box.addEventListener('u2-intersect.' + type, () => events.push(type));
    await until(() => events.length, 'the start state');
    const show = px => scrollTo(0, box.getBoundingClientRect().top + scrollY - innerHeight + px);
    show(50);
    await until(() => box.getAttribute('u2-intersect')?.split(' ').includes('0'));
    show(150);
    await until(() => box.getAttribute('u2-intersect')?.split(' ').includes('0.5'));
    show(250);
    await until(() => box.getAttribute('u2-intersect')?.split(' ').includes('1'));
    equal(events, ['leave', 'enter']);
    scrollTo(0, 0);
});

test('a threshold outside 0..1 is clamped instead of throwing', async () => {
    const box = fixture(`<div u2-intersect style="height:50px; --u2-intersect-threshold:2">x</div>`);
    await until(() => box.classList.contains('u2-intersected'), 'clamped to 1: fully visible counts');
});

test('removed: the observer is disconnected', async () => {
    const box = fixture(`<div u2-intersect>x</div>`);
    await until(() => box.u2IntersectionObserver);
    const observer = box.u2IntersectionObserver;
    let disconnected = false;
    const original = observer.disconnect;
    observer.disconnect = function () { disconnected = true; return original.call(this); };
    box.remove();
    await until(() => disconnected, 'disconnect() called');
});

test('removed and added again: the old observer goes, a new one starts', async () => {
    const box = fixture(`<div u2-intersect style="height:50px">x</div>`);
    await until(() => box.u2IntersectionObserver, 'observing');
    box.removeAttribute('u2-intersect');
    await until(() => !box.u2IntersectionObserver, 'disconnected and forgotten');
    box.classList.remove('u2-intersected');
    box.setAttribute('u2-intersect', '');
    await until(() => box.classList.contains('u2-intersected'), 'observed again');
});
