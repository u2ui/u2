import { test, truthy, equal, fixture, until, frame, key } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import '../calendar.js';

const rendered = async el => { await until(() => el.shadowRoot.querySelectorAll('.day').length === 42, '6 weeks rendered'); return el; };
const calendar = (attrs = '') => rendered(fixture(`<u2-calendar ${attrs}></u2-calendar>`));
const days = el => [...el.shadowRoot.querySelectorAll('.day')];
const head = el => [...el.shadowRoot.querySelectorAll('.header-day')].map(d => d.textContent);
const title = el => el.shadowRoot.querySelector('h2').textContent;

test('a month: always 6 weeks, the month in the title', async () => {
    const el = await calendar('lang=en date=2024-03-15');
    equal(days(el).length, 42);
    equal(title(el), 'March 2024');
    equal(days(el).filter(d => !d.classList.contains('other-month')).length, 31);
});

test('the week starts as in the language: Monday in German, Sunday in US English', async () => {
    const de = await calendar('lang=de date=2024-03-15');
    const weekday = (lang, date) => new Intl.DateTimeFormat(lang, { weekday: 'short' }).format(new Date(date + 'T12:00'));
    equal(head(de)[0], weekday('de', '2024-03-04'), 'a Monday');
    equal(days(de)[0].dataset.date, '2024-02-26', 'the Monday before March 1st');
    const us = await calendar('lang=en-US date=2024-03-15');
    equal(head(us)[0], weekday('en-US', '2024-03-03'), 'a Sunday');
    equal(days(us)[0].dataset.date, '2024-02-25');
});

test('next, prev and today', async () => {
    const el = await calendar('lang=en date=2024-01-31');
    el.next();
    await until(() => title(el) === 'February 2024', 'January 31st + 1 month is February, not March');
    el.prev(); el.prev();
    await until(() => title(el) === 'December 2023');
    el.shadowRoot.querySelector('[name=today]').click();
    const now = new Date();
    await until(() => title(el) === new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(now));
    truthy(el.shadowRoot.querySelector('[aria-current=date]').dataset.date.endsWith(String(now.getDate()).padStart(2, '0')), 'today marked');
});

test('range and rangechange: the visible days', async () => {
    const el = fixture('<u2-calendar lang=de date=2024-03-15></u2-calendar>');
    const event = await new Promise(r => el.addEventListener('rangechange', e => r(e.detail), { once: true }));
    equal(event, { start: '2024-02-26', end: '2024-04-08' });
    equal(el.range, event);
});

test('a grid for assistive technology, every day focusable', async () => {
    const el = await calendar('lang=en date=2024-03-15');
    equal(el.shadowRoot.querySelector('.grid').role, 'grid');
    const d = days(el)[8];
    equal([d.role, d.ariaRowIndex, d.ariaColIndex, d.tabIndex], ['gridcell', '2', '2', 0]);
});

test('arrow keys move between days, PageDown to the next month', async () => {
    const el = await calendar('lang=de date=2024-03-15');
    const cell = date => el.shadowRoot.querySelector(`[data-date="${date}"]`);
    cell('2024-03-13').focus();
    key(cell('2024-03-13'), 'ArrowRight');
    equal(el.shadowRoot.activeElement.dataset.date, '2024-03-14');
    key(cell('2024-03-14'), 'ArrowDown');
    equal(el.shadowRoot.activeElement.dataset.date, '2024-03-21');
    key(cell('2024-03-21'), 'PageDown');
    await until(() => title(el).startsWith('April'), 'next month');
});

test('items: a bar per week they cover, overlapping ones in tracks', async () => {
    const el = fixture(`<u2-calendar lang=de date=2024-03-15>
        <u2-calendar-item start=2024-03-05 end=2024-03-14>long</u2-calendar-item>
        <u2-calendar-item start=2024-03-06>one day</u2-calendar-item>
        <u2-calendar-item start=2024-05-01>not this month</u2-calendar-item></u2-calendar>`);
    await rendered(el);
    const [long, one, later] = el.querySelectorAll('u2-calendar-item');
    await until(() => long.shadowRoot.querySelectorAll('.bar').length, 'laid out');
    const bars = [...long.shadowRoot.querySelectorAll('.bar')].map(b => [b.style.gridColumn, b.style.gridRow]);
    equal(bars, [['2 / span 6', '2'], ['1 / span 3', '3']], 'Tuesday to Sunday, then Monday to Wednesday (end exclusive)');
    equal(one.shadowRoot.querySelector('.bar').style.gridColumn, '3 / span 1');
    truthy(one.shadowRoot.querySelector('.bar').style.marginBlockStart !== long.shadowRoot.querySelector('.bar').style.marginBlockStart, 'another track');
    equal(later.shadowRoot.querySelectorAll('.bar').length, 0, 'outside the view: no bar');
});

test('an item with a link: its bars are links', async () => {
    const el = fixture('<u2-calendar lang=de date=2024-03-15><u2-calendar-item start=2024-03-05><a href="#event">Event</a></u2-calendar-item></u2-calendar>');
    await rendered(el);
    const item = el.querySelector('u2-calendar-item');
    const bar = await until(() => item.shadowRoot.querySelector('a.bar'));
    equal(bar.hash, '#event');
});

test('an item with a time shows it, an all-day item not', async () => {
    const el = fixture('<u2-calendar lang=de date=2024-03-15><u2-calendar-item start=2024-03-05T09:30>meeting</u2-calendar-item></u2-calendar>');
    await rendered(el);
    const item = el.querySelector('u2-calendar-item');
    const bar = await until(() => item.shadowRoot.querySelector('.bar'));
    equal(bar.textContent.trim(), '09:30 meeting');
    truthy(!item.allDay);
});

test('items added later are laid out', async () => {
    const el = await calendar('lang=de date=2024-03-15');
    el.insertAdjacentHTML('beforeend', '<u2-calendar-item start=2024-03-20>new</u2-calendar-item>');
    const item = el.lastElementChild;
    await until(() => item.shadowRoot.querySelector('.bar'), 'laid out');
});

test('accessible, with items', async () => {
    const el = fixture('<u2-calendar lang=de date=2024-03-15><u2-calendar-item start=2024-03-05 end=2024-03-08>event</u2-calendar-item></u2-calendar>');
    await rendered(el);
    await until(() => el.querySelector('u2-calendar-item').shadowRoot.querySelector('.bar'));
    accessible(el, { ignore: ['name', 'context'] });
});

test.todo('accessible: a named grid of rows (gridcells need a row; the month could name it)', async () => {
    const el = await calendar('lang=de date=2024-03-15');
    accessible(el);
});
