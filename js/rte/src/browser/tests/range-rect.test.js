import {rangeRect} from '../range-rect.js';
import {equal, same, test, throws, truthy, withFixture} from '../../../tests/harness.js';

test('range rect: validates native ranges and optional ownership roots', () => withFixture(
    '<div id=inside>text</div><div id=outside>other</div>', root => {
        const range = document.createRange();
        range.selectNodeContents(root.querySelector('#inside'));
        throws(() => rangeRect(null), TypeError);
        truthy(rangeRect(range, {root: root.querySelector('#inside')}));
        throws(() => rangeRect(range, {root: root.querySelector('#outside')}), RangeError);
        range.setEnd(root.querySelector('#outside').firstChild, 1);
        throws(() => rangeRect(range, {root: root.querySelector('#inside')}), RangeError);
    }
));

test('range rect: preserves a usable native caret rectangle', () => withFixture(
    '<div>text</div>', root => {
        const range = document.createRange();
        range.setStart(root.firstElementChild.firstChild, 2);
        range.collapse(true);
        const expected = rect(20, 10, 0, 18);
        range.getBoundingClientRect = () => expected;
        same(rangeRect(range), expected);
    }
));

test('range rect: a positioned zero-size caret rectangle is already usable', () => withFixture(
    '<div>text</div>', root => {
        const range = document.createRange();
        range.setStart(root.firstElementChild.firstChild, 2);
        range.collapse(true);
        const expected = rect(20, 10, 0, 0);
        range.getBoundingClientRect = () => expected;
        same(rangeRect(range), expected);
    }
));

test('range rect: empty-block caret positions use either edge of adjacent content', () => withFixture(
    '<p><br></p>', root => {
        const block = root.firstElementChild;
        const filler = block.firstElementChild;
        filler.getBoundingClientRect = () => rect(40, 20, 0, 0);
        for (const offset of [0, 1]) {
            const range = document.createRange();
            range.setStart(block, offset);
            range.collapse(true);
            range.getBoundingClientRect = () => rect(0, 0, 0, 0);
            const result = rangeRect(range, {root: block});
            equal(result.left, 40);
            equal(result.top, 20);
            equal(result.width, 0);
            equal(result.height, 0);
        }
    }
));

test('range rect: falls back through empty wrappers to the owned block', () => withFixture(
    '<p><span></span></p>', root => {
        const block = root.firstElementChild;
        const wrapper = block.firstElementChild;
        wrapper.getBoundingClientRect = () => rect(0, 0, 0, 0);
        block.getBoundingClientRect = () => rect(12, 30, 100, 20);
        const range = document.createRange();
        range.setStart(wrapper, 0);
        range.collapse(true);
        range.getBoundingClientRect = () => rect(0, 0, 0, 0);
        const result = rangeRect(range, {root: block});
        equal(result.left, 12);
        equal(result.top, 30);
        equal(result.height, 20);
    }
));

function rect(left, top, width, height) {
    return DOMRect.fromRect({x: left, y: top, width, height});
}

// Engines that report nothing for collapsed and one-character ranges: every range rectangle is empty here,
// so the caret has to come from the elements around it.
function withoutRangeRects(run) {
    const proto = Range.prototype, rect = proto.getBoundingClientRect, rects = proto.getClientRects;
    proto.getBoundingClientRect = () => new DOMRect(0, 0, 0, 0);
    proto.getClientRects = () => [];
    try { return run(); } finally { proto.getBoundingClientRect = rect; proto.getClientRects = rects; }
}

test('range rect: without range rectangles, every edge falls back to the element that holds the caret', () => withFixture(
    '<p id=p style="margin:20px">ab<span id=empty></span><!-- note --><i id=hidden style="display:none">x</i></p>', root => withoutRangeRects(() => {
        const p = root.querySelector('#p'), text = p.firstChild, span = p.querySelector('#empty');
        const at = (node, offset) => { const range = document.createRange(); range.setStart(node, offset); return rangeRect(range, {root: p}); };
        const left = el => el.getBoundingClientRect().left, right = el => el.getBoundingClientRect().right;
        for (const [node, offset, expect, what] of [[text, 2, left(p), 'the end of a text: the paragraph'], [text, 0, left(p), 'the start of a text: the paragraph'],
            [p, 1, left(span), 'before an empty span: the span, it has a place'], [p, 3, left(p), 'between a comment and a hidden element: the paragraph'],
            [p, 4, left(p), 'after a hidden element: the paragraph']]) {
            const rect = at(node, offset);
            equal([rect.left, rect.width], [expect, 0], what);
        }
        span.append(document.createTextNode(''));
        equal(at(p, 2).left, right(span), 'after a span with an empty text: its end');
    })
));

test('range rect: without DOMRect.fromRect, a plain frozen rectangle', () => withFixture(
    '<p id=p style="margin:20px">ab</p>', root => withoutRangeRects(() => {
        const fromRect = DOMRect.fromRect;
        DOMRect.fromRect = undefined;
        try {
            const p = root.querySelector('#p'), range = document.createRange();
            range.setStart(p.firstChild, 1);
            const rect = rangeRect(range, {root: p});
            truthy(Object.isFrozen(rect) && !(rect instanceof DOMRect), 'a plain object');
            equal([rect.left, rect.right, rect.width, rect.height], [p.getBoundingClientRect().left, p.getBoundingClientRect().left, 0, p.getBoundingClientRect().height]);
        } finally { DOMRect.fromRect = fromRect; }
    })
));
