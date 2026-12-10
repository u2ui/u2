import { test, truthy, equal, fixture, until } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import U2Qrcode from '../qrcode.js';
customElements.define('u2-qrcode', U2Qrcode);

// the encoder comes from a CDN: offline these tests are skipped
const online = await fetch('https://cdn.jsdelivr.net/npm/nayuki-qr-code-generator@1.8.0/index.min.js', { method: 'HEAD' }).then(r => r.ok, () => false);
const it = (name, run) => test.skip(!online, name, run);
const svg = el => until(() => el.shadowRoot.querySelector('svg'), 'rendered (needs the network for the encoder)', 6000);

it('its text as a QR code svg, square, labelled', async () => {
    const el = fixture('<u2-qrcode>https://example.com</u2-qrcode>');
    const code = await svg(el);
    const [, , w, h] = code.getAttribute('viewBox').split(' ').map(Number);
    equal(w, h);
    truthy(w >= 21, 'at least version 1 (21 modules)');
    equal(el.shadowRoot.getElementById('container').ariaLabel, 'QR-Code: https://example.com');
});

it('more text, more modules', async () => {
    const root = fixture('<u2-qrcode>a</u2-qrcode><u2-qrcode>' + 'long text '.repeat(20) + '</u2-qrcode>').parentNode;
    const [small, big] = await Promise.all([...root.children].map(svg));
    truthy(big.viewBox.baseVal.width > small.viewBox.baseVal.width);
});

it('one path, a square per dark module', async () => {
    const code = await svg(fixture('<u2-qrcode>x</u2-qrcode>'));
    const d = code.querySelector('path').getAttribute('d');
    truthy(/^(M\d+,\d+h1v1h-1z)+$/.test(d));
});

it('accessible: the code is an image with its text as name', async () => {
    const el = fixture('<u2-qrcode>https://example.com</u2-qrcode>');
    await svg(el);
    accessible(el);
});

it('different texts, different codes; the same text, the same code', async () => {
    const root = fixture('<u2-qrcode>a</u2-qrcode><u2-qrcode>b</u2-qrcode><u2-qrcode>a</u2-qrcode>').parentNode;
    const paths = await Promise.all([...root.children].map(async el => (await svg(el)).querySelector('path').getAttribute('d')));
    truthy(paths[0] !== paths[1] && paths[0] === paths[2]);
});

it('unicode text is encoded', async () => {
    const code = await svg(fixture('<u2-qrcode>Grüezi 👋 Zürich</u2-qrcode>'));
    truthy(code.querySelector('path').getAttribute('d').length > 100);
});

test.todo('a changed text redraws the code', async () => {
    const el = fixture('<u2-qrcode>first</u2-qrcode>');
    const before = (await svg(el)).querySelector('path').getAttribute('d');
    el.textContent = 'second text';
    await until(() => el.shadowRoot.querySelector('path').getAttribute('d') !== before, 'redrawn', 3000);
});
