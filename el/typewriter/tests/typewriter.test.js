import { test, truthy, equal, fixture, until, after } from '../../../u2/tests/harness.js';
import U2Typewriter from '../typewriter.js';
customElements.define('u2-typewriter', U2Typewriter);

const typed = el => [...el.querySelectorAll('.-Symbol.-Active')].map(s => s.firstChild.textContent).join('');

test('every character becomes its own symbol, markup is kept', () => {
    const el = fixture('<u2-typewriter>ab <b>cd</b></u2-typewriter>');
    equal(el.querySelectorAll('.-Symbol').length, 6, 'a, b, space, c, d and one for the caret');
    truthy(el.querySelector('b .-Symbol'), 'inside the <b>');
});

test('play types it character by character, then ends', async () => {
    const el = fixture('<u2-typewriter style="--u2-typewriter-speed:5">hello</u2-typewriter>');
    let ended = false;
    el.addEventListener('u2-typewriter-end', () => ended = true);
    el.play();
    await until(() => typed(el).length > 0 && typed(el).length < 5, 'partly typed');
    await until(() => ended, 'end event');
    equal(typed(el).trim(), 'hello');
});

test('the caret follows the typing', async () => {
    const el = fixture('<u2-typewriter style="--u2-typewriter-speed:5">ab</u2-typewriter>');
    const caret = el.querySelector('.-Caret');
    truthy(caret, 'there is a caret');
    el.play();
    await until(() => caret.parentNode === el.querySelectorAll('.-Symbol')[2], 'at the end');
});

test('pause stops, reset starts over', async () => {
    const el = fixture('<u2-typewriter style="--u2-typewriter-speed:20">abcdefghijkl</u2-typewriter>');
    el.play();
    await until(() => typed(el).length >= 2);
    el.pause();
    const count = typed(el).length;
    await new Promise(r => setTimeout(r, 100));
    equal(typed(el).length, count, 'paused');
    el.reset();
    equal(typed(el), '');
});

test('autoplay: starts when in view', async () => {
    const el = fixture('<u2-typewriter autoplay style="--u2-typewriter-speed:5">go</u2-typewriter>');
    await until(() => typed(el).length, 'typing');
});

test('characters that look like markup stay text', () => {
    const el = fixture('<u2-typewriter>a&lt;b&amp;</u2-typewriter>');
    equal([...el.querySelectorAll('.-Char')].map(c => c.textContent).join(''), 'a<b& ', 'the last one is the space for the caret');
});

test('loop: starts over after a pause', async () => {
    const el = fixture('<u2-typewriter loop style="--u2-typewriter-speed:2">ab</u2-typewriter>');
    let ends = 0;
    el.addEventListener('u2-typewriter-end', () => ends++);
    el.play();
    await until(() => ends === 1, 'typed once');
    await until(() => ends === 2, 'after a pause, from the start again', 4000);
    el.pause();
});

test('audio: a sound while typing, paused with it', async () => {
    const el = fixture('<u2-typewriter audio style="--u2-typewriter-speed:30">abcdef</u2-typewriter>');
    const played = [], play = HTMLMediaElement.prototype.play, pause = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.play = function () { played.push(this.src); return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () { played.push('pause'); };
    after(() => { HTMLMediaElement.prototype.play = play; HTMLMediaElement.prototype.pause = pause; });
    el.play();
    truthy(played[0]?.endsWith('typewriter.mp3'), played[0]);
    el.pause();
    equal(played.at(-1), 'pause');
});
