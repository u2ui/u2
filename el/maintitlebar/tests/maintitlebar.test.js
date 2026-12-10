import { test, truthy, equal, fixture, after } from '../../../u2/tests/harness.js';
import U2Maintitlebar from '../maintitlebar.js';
customElements.define('u2-maintitlebar', U2Maintitlebar);

test('hidden unless the app draws the title bar itself (window controls overlay)', () => {
    const el = fixture('<u2-maintitlebar>title</u2-maintitlebar>');
    equal(el.hidden, !navigator.windowControlsOverlay?.visible);
});

test.skip(!navigator.windowControlsOverlay, 'shown when the overlay becomes visible (geometrychange)', () => {
    const overlay = navigator.windowControlsOverlay;
    const visible = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(overlay), 'visible');
    after(() => Object.defineProperty(overlay, 'visible', { configurable: true, get: visible.get }) && delete overlay.visible);
    const el = fixture('<u2-maintitlebar>title</u2-maintitlebar>');
    Object.defineProperty(overlay, 'visible', { configurable: true, get: () => true });
    overlay.dispatchEvent(new Event('geometrychange'));
    truthy(!el.hidden);
});
