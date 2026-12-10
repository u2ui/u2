import { test, truthy, equal, fixture, until, key, after, watchConsole } from '../../../u2/tests/harness.js';
import U2System from '../system.js';
customElements.define('u2-system', U2System);

test('a popover with the styler, toggled by the "s" key', async () => {
    const el = document.body.appendChild(new (customElements.get('u2-system'))()); // the constructor sets popover: not via createElement
    try {
        await until(() => el.shadowRoot.querySelector('u2-system-styler'), 'styler inside');
        equal(el.popover, 'auto');
        key(document.body, 's');
        truthy(el.matches(':popover-open'), 'opened');
        key(document.body, 's');
        truthy(!el.matches(':popover-open'), 'closed');
    } finally { el.remove(); }
});

test('"s" typed into a field is just a letter', async () => {
    const el = document.body.appendChild(new (customElements.get('u2-system'))());
    const input = fixture('<input>');
    try {
        key(input, 's');
        truthy(!el.matches(':popover-open'));
    } finally { el.remove(); }
});

test('the styler: controls that set css variables on the document', async () => {
    const styler = await until(() => customElements.get('u2-system-styler'), 'defined');
    const el = document.body.appendChild(new styler());
    try {
        const input = await until(() => el.shadowRoot.querySelector('input[type=color]'), 'has a color input');
        const name = input.name || input.dataset.name || input.id;
        truthy(name, 'named after its variable');
    } finally { el.remove(); }
});

/* the styler: controls for the design tokens, written to its target */
async function styler(target) {
    await until(() => customElements.get('u2-system-styler'), 'defined');
    const el = fixture(`<u2-system-styler ${target ? `target="${target}"` : ''}></u2-system-styler>`); // as markup: target is read on creation
    await until(() => el.shadowRoot?.querySelector('input'), 'rendered');
    return el;
}
const fire = (input, value) => { input.value = value; input.dispatchEvent(new Event('input')); };

test('a color control sets the token on the document', async () => {
    const el = await styler();
    after(() => document.documentElement.style.removeProperty('--color'));
    fire(el.shadowRoot.querySelector('input[name="--color"]'), '#112233');
    equal(document.documentElement.style.getPropertyValue('--color'), '#112233');
});

test('target: another element gets the tokens', async () => {
    const box = fixture('<div id=styler-target></div>');
    const el = await styler('#styler-target');
    fire(el.shadowRoot.querySelector('input[name="--radius"]'), '1');
    equal(box.style.getPropertyValue('--radius'), '1rem', 'with the unit of the control');
    truthy(!document.documentElement.style.getPropertyValue('--radius'), 'not the document');
});

test('a range shows its value with the unit', async () => {
    const box = fixture('<div id=styler-range></div>');
    const el = await styler('#styler-range');
    fire(el.shadowRoot.querySelector('input[name="--gap"]'), '2');
    equal(el.shadowRoot.getElementById('gap-value').textContent, '2rem');
});

test('the controls start at the values the target has', async () => {
    const box = fixture('<div id=styler-initial style="--radius: 0.5rem; --color: rgb(0, 128, 255)"></div>');
    const el = await styler('#styler-initial');
    equal(el.shadowRoot.querySelector('input[name="--radius"]').value, '0.5');
    equal(el.shadowRoot.querySelector('input[name="--color"]').value, '#0080ff');
});

test('a font sets its stack and loads it once', async () => {
    const box = fixture('<div id=styler-font></div>');
    const el = await styler('#styler-font');
    const select = el.shadowRoot.querySelector('select[name="--font-1"]');
    const font = [...select.options].map(o => o.value).find(v => v !== 'system');
    select.value = font;
    select.dispatchEvent(new Event('change'));
    truthy(box.style.getPropertyValue('--font-1'), 'the font stack');
    equal(document.querySelectorAll(`#vf-${font}`).length, 1, 'one <link> for the font');
    select.dispatchEvent(new Event('change'));
    equal(document.querySelectorAll(`#vf-${font}`).length, 1, 'not twice');
    document.getElementById(`vf-${font}`)?.remove();
});

test('disabling a control removes its token (back to the default)', async () => {
    const box = fixture('<div id=styler-off></div>');
    const el = await styler('#styler-off');
    const toggle = el.shadowRoot.querySelector('.disable-toggle');
    if (!toggle) return; // no optional control
    const name = toggle.dataset.for;
    toggle.checked = true; toggle.dispatchEvent(new Event('change'));
    truthy(box.style.getPropertyValue(name), 'set when enabled');
    toggle.checked = false; toggle.dispatchEvent(new Event('change'));
    equal(box.style.getPropertyValue(name), '', 'removed');
});

test('demo(): the demo page beside the styler, with a table of contents', async () => {
    const el = document.body.appendChild(new (customElements.get('u2-system'))());
    after(() => { el.remove(); document.getElementById('u2SystemHtmlDemo')?.remove(); });
    el.shadowRoot.getElementById('demoHtml').click();
    const errors = watchConsole('error');
    const state = () => { const d = document.getElementById('u2SystemHtmlDemo'); return `shown (element: ${!!d}, open: ${d?.matches(':popover-open')}, children: ${d?.children.length}, errors: ${errors.map(e => e.text).join(' | ')})`; };
    const demo = await until(() => document.getElementById('u2SystemHtmlDemo')?.matches(':popover-open') && document.getElementById('u2SystemHtmlDemo'), state, 7000);
    truthy(demo.querySelector('u2-toc') && demo.children.length > 3, 'with its content');
    truthy(el.matches(':popover-open'), 'u2-system stays open');
    truthy(el.shadowRoot.getElementById('styler').matches(':popover-open'), 'and the styler');
    el.demo();
    equal(document.querySelectorAll('#u2SystemHtmlDemo').length, 1, 'shown again, not made twice');
});
