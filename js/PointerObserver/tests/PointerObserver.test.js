import { test, truthy, equal, fixture, after } from '../../../u2/tests/harness.js';
import { PointerObserver } from '../PointerObserver.js';
import { PointerObserver as NoScroll } from '../PointerObserver-no-scroll.js'; // an unused copy without the scroll handling

const mouse = (target, type, x, y, button = 0) => target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button, clientX: x, clientY: y }));
function observer(el, options, Observer = PointerObserver) {
    const o = new Observer(el, options);
    const log = [];
    o.onstart = () => log.push('start');
    o.onmove = () => log.push(['move', o.startDiff.x, o.startDiff.y, o.diff.x]);
    o.onstop = () => log.push('stop');
    after(() => o.running && o.stop(new MouseEvent('mouseup')));
    return [o, log];
}


for (const [suffix, Observer] of [['', PointerObserver], [' (no-scroll copy)', NoScroll]]) {
    test(`mouse: start, moves relative to the start and the last position, stop${suffix}`, () => {
        const el = fixture('<div style="width:100px;height:100px"></div>');
        const [o, log] = observer(el, undefined, Observer);
        mouse(el, 'mousedown', 10, 10);
        mouse(document, 'mousemove', 15, 12);
        mouse(document, 'mousemove', 25, 20);
        mouse(document, 'mouseup', 25, 20);
        equal(log, ['start', ['move', 5, 2, 5], ['move', 15, 10, 10], 'stop']);
        truthy(!o.running);
    });

    test(`the time since the start and since the last move${suffix}`, () => {
        const el = fixture('<div></div>');
        const [o] = observer(el, undefined, Observer);
        mouse(el, 'mousedown', 0, 0);
        mouse(document, 'mousemove', 5, 5);
        truthy(o.startDiff.time >= 0 && o.diff.time >= 0, 'a number, not NaN');
    });

    test(`moves after the stop are ignored${suffix}`, () => {
        const el = fixture('<div></div>');
        const [, log] = observer(el, undefined, Observer);
        mouse(el, 'mousedown', 0, 0);
        mouse(document, 'mouseup', 0, 0);
        mouse(document, 'mousemove', 50, 50);
        equal(log, ['start', 'stop']);
    });

    test(`a move without a change of position is no move${suffix}`, () => {
        const el = fixture('<div></div>');
        const [, log] = observer(el, undefined, Observer);
        mouse(el, 'mousedown', 5, 5);
        mouse(document, 'mousemove', 5, 5);
        equal(log, ['start']);
    });

    test(`only the left button, and only with mouse enabled${suffix}`, () => {
        const el = fixture('<div></div>');
        const [, log] = observer(el, undefined, Observer);
        mouse(el, 'mousedown', 0, 0, 2);
        equal(log, []);
        const other = fixture('<div></div>');
        const [, log2] = observer(other, { mouse: false }, Observer);
        mouse(other, 'mousedown', 0, 0);
        equal(log2, []);
    });


    test(`a drag start (native drag and drop) stops it${suffix}`, () => {
        const el = fixture('<div></div>');
        const [o, log] = observer(el, undefined, Observer);
        mouse(el, 'mousedown', 0, 0);
        document.dispatchEvent(new DragEvent('dragstart'));
        equal(log, ['start', 'stop']);
    });

    /* touch: plain events with touches (TouchEvent cannot be made in every desktop browser) */
    function touch(target, type, points, changed = points) {
        const e = new Event(type, { bubbles: true, cancelable: true });
        const list = ps => ps.map(([identifier, x, y]) => ({ identifier, pageX: x, pageY: y, clientX: x - scrollX, clientY: y - scrollY }));
        Object.defineProperties(e, { touches: { value: list(points) }, changedTouches: { value: list(changed) } });
        target.dispatchEvent(e);
    }

    test(`touch: the first finger only, and only with touch enabled${suffix}`, () => {
        const el = fixture('<div></div>');
        const [, off] = observer(el, { touch: false }, Observer);
        touch(el, 'touchstart', [[1, 0, 0]]);
        equal(off, [], 'touch: false');
        const [, log] = observer(el, undefined, Observer);
        touch(el, 'touchstart', [[1, 0, 0], [2, 50, 50]]);
        equal(log, [], 'two fingers at the start: nothing');
        touch(el, 'touchstart', [[1, 10, 10]]);
        touch(document, 'touchmove', [[1, 14, 13]]);
        touch(document, 'touchmove', [[2, 90, 90]]);
        touch(document, 'touchend', [], [[2, 90, 90]]);
        equal(log, ['start', ['move', 4, 3, 4]], 'another finger neither moves nor stops it');
        touch(document, 'touchend', [], [[1, 14, 13]]);
        equal(log.at(-1), 'stop');
    });
}

test('scrolling while dragging counts as a move of the page position', () => {
    const el = fixture('<div style="height:300vh"></div>');
    const [o, log] = observer(el);
    mouse(el, 'mousedown', 10, 10);
    scrollTo({ top: 100, behavior: 'instant' });
    document.dispatchEvent(new Event('scroll'));
    equal(log.at(-1), ['move', 0, 100, 0]);
    scrollTo({ top: 0, behavior: 'instant' });
});
