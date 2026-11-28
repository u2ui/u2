import { test, truthy, equal, fixture, until } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import '../qrcode.js';

// the encoder comes from a CDN: these tests need the network
const svg = el => until(() => el.shadowRoot.querySelector('svg'), 'rendered (needs the network for the encoder)', 6000);

test('its text as a QR code svg, square, labelled', async () => {
    const el = fixture('<u2-qrcode>https://example.com</u2-qrcode>');
    const code = await svg(el);
    const [, , w, h] = code.getAttribute('viewBox').split(' ').map(Number);
    equal(w, h);
    truthy(w >= 21, 'at least version 1 (21 modules)');
    equal(el.shadowRoot.getElementById('container').ariaLabel, 'QR-Code: https://example.com');
});

test('more text, more modules', async () => {
    const root = fixture('<u2-qrcode>a</u2-qrcode><u2-qrcode>' + 'long text '.repeat(20) + '</u2-qrcode>').parentNode;
    const [small, big] = await Promise.all([...root.children].map(svg));
    truthy(big.viewBox.baseVal.width > small.viewBox.baseVal.width);
});

test('one path, a square per dark module', async () => {
    const code = await svg(fixture('<u2-qrcode>x</u2-qrcode>'));
    const d = code.querySelector('path').getAttribute('d');
    truthy(/^(M\d+,\d+h1v1h-1z)+$/.test(d));
});

test('accessible: the code is an image with its text as name', async () => {
    const el = fixture('<u2-qrcode>https://example.com</u2-qrcode>');
    await svg(el);
    accessible(el);
});
