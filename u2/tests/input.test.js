/* the real input of the harness (user.*): trusted events, performed by the runner */
import { test, truthy, equal, fixture, user } from './harness.js';
const noInput = !user.available;
test.skip(noInput, 'click, typing and keys with modifiers are trusted input', async () => {
    const b = fixture('<button>b</button><input>');
    const got = [];
    b.addEventListener('click', e => got.push('click' + e.isTrusted));
    await user.click(b);
    const input = b.nextElementSibling;
    await user.click(input);
    await user.type('hi');
    await user.press('ArrowLeft', { shift: true });
    equal([got.join(), input.value, input.selectionStart, input.selectionEnd], ['clicktrue', 'hi', 1, 2]);
});
test.skip(noInput, 'hover matches :hover', async () => {
    const d = fixture('<div style="width:100px;height:50px">x</div>');
    fixture('<style>[data-u2-fixture] div:hover { color: rgb(1, 2, 3) }</style>');
    await user.hover(d);
    equal(getComputedStyle(d).color, 'rgb(1, 2, 3)');
});
test.skip(!user.drops, 'a native drag and drop: dragstart, dragover, drop', async () => {
    const root = fixture('<div draggable=true id=src style="width:60px;height:30px;background:#ccc">drag</div><div id=dst style="width:100px;height:60px;margin-top:40px;background:#eee">drop</div>').parentNode;
    const got = [];
    root.querySelector('#src').addEventListener('dragstart', e => got.push('dragstart'));
    root.querySelector('#dst').addEventListener('dragover', e => { e.preventDefault(); if (!got.includes('over')) got.push('over'); });
    root.querySelector('#dst').addEventListener('drop', e => { e.preventDefault(); got.push('drop'); });
    await user.drag(root.querySelector('#src'), root.querySelector('#dst'));
    equal(got, ['dragstart', 'over', 'drop']);
});
test.skip(noInput, 'pointer capture works with a real pointer', async () => {
    const el = fixture('<div style="width:60px;height:30px;background:#ccc">x</div>');
    let captured = false, moves = 0;
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); captured = el.hasPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', () => moves++);
    await user.drag(el, [400, 300]);
    truthy(captured && moves > 3, `captured ${captured}, moves ${moves}`);
});
