import { test, truthy, equal, fixture, key } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import '../video.js';

const $ = (el, id) => el.shadowRoot.getElementById(id);

test('a <video> inside is used, native controls replaced by its own', () => {
    const el = fixture('<u2-video controls><video controls muted></video></u2-video>');
    const video = el.querySelector('video');
    equal(el._video, video);
    truthy(!video.hasAttribute('controls'), 'native controls off');
    truthy($(el, 'controls').style.display !== 'none', 'own controls on');
});

test('without a <video> one is created from src and the attributes', () => {
    const el = fixture('<u2-video src="movie.mp4" poster="p.jpg" loop muted playsinline preload=none></u2-video>');
    const video = el._video;
    truthy(video.src.endsWith('movie.mp4'));
    equal(['poster', 'preload'].map(a => video.getAttribute(a)), ['p.jpg', 'none']);
    truthy(['loop', 'muted', 'playsinline'].every(a => video.hasAttribute(a)), 'boolean attributes');
});

test('muted really mutes, also when set later (the attribute alone is only the default)', () => {
    const el = fixture('<u2-video muted></u2-video>');
    truthy(el._video.muted, 'muted from the start');
    el.removeAttribute('muted');
    truthy(!el._video.muted);
    el.setAttribute('muted', '');
    truthy(el._video.muted);
});

test('without the controls attribute no controls', () => {
    equal($(fixture('<u2-video></u2-video>'), 'controls').style.display, 'none');
});

test('attribute changes reach the video', () => {
    const el = fixture('<u2-video controls></u2-video>');
    el.setAttribute('loop', '');
    el.setAttribute('poster', 'x.jpg');
    truthy(el._video.loop);
    equal(el._video.getAttribute('poster'), 'x.jpg');
    el.removeAttribute('loop');
    truthy(!el._video.loop);
});

test('the video api on the element (mirrored)', () => {
    const el = fixture('<u2-video controls></u2-video>');
    equal(el.paused, true);
    el.muted = true;
    truthy(el._video.muted, 'setter forwards');
    el.playbackRate = 1.5;
    equal(el._video.playbackRate, 1.5);
    equal(typeof el.canPlayType('video/mp4'), 'string', 'methods forward');
});

test('speed menu: one button per rate, choosing one sets it', () => {
    const el = fixture('<u2-video controls></u2-video>');
    const options = [...$(el, 'speedMenu').querySelectorAll('.speed-option')];
    equal(options.map(o => o.textContent), ['0.25x', '0.5x', '0.75x', '1x', '1.25x', '1.5x', '1.75x', '2x']);
    options[5].click();
    equal(el._video.playbackRate, 1.5);
    equal($(el, 'speedToggle').textContent, '1.5x');
    equal(options.filter(o => o.classList.contains('active')).length, 1);
});

test('keys: m mutes, arrows change the volume, an overlay shows it', () => {
    const el = fixture('<u2-video controls></u2-video>');
    key(el, 'm');
    truthy(el._video.muted, 'muted');
    key(el, 'm');
    el._video.volume = .5;
    key(el, 'ArrowUp');
    equal(Math.round(el._video.volume * 10), 6);
    key(el, 'ArrowDown'); key(el, 'ArrowDown');
    equal(Math.round(el._video.volume * 10), 4);
    truthy($(el, 'overlay').textContent.includes('40%'));
    truthy($(el, 'overlay').classList.contains('show'));
});

test('keyboard focusable, the time display starts at zero', () => {
    const el = fixture('<u2-video controls></u2-video>');
    equal(el.tabIndex, 0);
    equal($(el, 'timeDisplay').textContent, '0:00 / 0:00');
});

test('mute button and its icon follow the video, from the start', () => {
    const root = fixture('<u2-video controls></u2-video><u2-video controls muted></u2-video>').parentNode;
    const [el, muted] = root.children;
    truthy($(el, 'muteToggle').innerHTML !== $(muted, 'muteToggle').innerHTML, 'audible and muted look different');
    const before = $(el, 'muteToggle').innerHTML;
    $(el, 'muteToggle').click();
    el._video.dispatchEvent(new Event('volumechange'));
    truthy(el._video.muted);
    truthy($(el, 'muteToggle').innerHTML !== before, 'another icon');
});

test.todo('moved in the document: one listener per key, not two', () => {
    const box = fixture('<div><u2-video controls></u2-video></div>');
    const el = box.firstElementChild;
    el.remove(); box.append(el);
    key(el, 'm'); // toggled twice by two listeners
    truthy(el._video.muted);
});

test('accessible: every control has a name', () => {
    accessible(fixture('<u2-video controls></u2-video>'));
});
