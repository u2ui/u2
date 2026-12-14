import { test, equal, fixture, user } from '../../../u2/tests/harness.js';
import { listen } from '../shortcut.js';

/** Presses the keys one after another, holding them, then releases them in reverse. */
function press(target, ...keys) {
    for (const key of keys) target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    for (const key of keys.reverse()) target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));
}
const target = () => fixture('<div tabindex=0></div>');

test('a combination fires when its keys are pressed in order', () => {
    const el = target();
    let n = 0;
    listen('Control+s', () => n++, { target: el });
    press(el, 'Control', 's');
    equal(n, 1);
    press(el, 's');
    equal(n, 1, 's alone is not enough');
});

test('aliases: ctrl, cmd, esc, arrows', () => {
    const el = target();
    const got = [];
    listen('ctrl+↑', () => got.push('up'), { target: el });
    listen('cmd+k', () => got.push('k'), { target: el });
    listen('esc', () => got.push('esc'), { target: el });
    press(el, 'Control', 'ArrowUp');
    press(el, 'Meta', 'k');
    press(el, 'Escape');
    equal(got, ['up', 'k', 'esc']);
});

test('case and spaces do not matter', () => {
    const el = target();
    let n = 0;
    listen(' Shift + A ', () => n++, { target: el });
    press(el, 'Shift', 'A');
    equal(n, 1);
});

test('another key in between breaks it', () => {
    const el = target();
    let n = 0;
    listen('Control+s', () => n++, { target: el });
    press(el, 'Control', 'x', 's');
    equal(n, 0);
});

test('held modifier: the last key again fires again', () => {
    const el = target();
    let n = 0;
    listen('Control+z', () => n++, { target: el });
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', bubbles: true }));
    for (let i = 0; i < 3; i++) {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', bubbles: true }));
        el.dispatchEvent(new KeyboardEvent('keyup', { key: 'z', bubbles: true }));
    }
    equal(n, 3);
});

test('auto repeat does not fire again', () => {
    const el = target();
    let n = 0;
    listen('Control+z', () => n++, { target: el });
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', bubbles: true, repeat: true }));
    equal(n, 1);
});

test('the callback gets the event, this is the target', () => {
    const el = target();
    let args;
    listen('x', function (e) { args = [this, e.key]; }, { target: el });
    press(el, 'x');
    equal(args, [el, 'x']);
});

/* real input (trusted events, by the runner) */
test.skip(!user.available, 'real key presses', async () => {
    const el = fixture('<input>');
    let n = 0;
    listen('Control+k', () => n++, { target: el });
    el.focus();
    await user.press('k', { ctrl: true });
    equal(n, 1);
    await user.press('k');
    equal(n, 1, 'k alone');
});

test('listen() returns an unsubscribe function', () => {
    const el = target();
    let n = 0;
    const off = listen('Control+s', () => n++, { target: el });
    off();
    press(el, 'Control', 's');
    equal(n, 0);
});

test('a lost keyup (window blur) does not leave the combination half pressed', () => {
    const el = target();
    let n = 0;
    listen('Control+s', () => n++, { target: el });
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', bubbles: true }));
    dispatchEvent(new Event('blur'));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true }));
    equal(n, 0);
});
