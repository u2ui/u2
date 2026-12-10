import { test, truthy, equal, fixture, until, watchConsole } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import * as alerts from '../alert.js';
customElements.define('u2-alert', alerts.default);

const icon = el => el.shadowRoot.querySelector('[name=icon] u2-ico')?.getAttribute('icon');
const role = el => el.shadowRoot.getElementById('container').role;

test('variants: icon and role follow the variant', () => {
    const root = fixture(['info', 'success', 'warning', 'error'].map(v => `<u2-alert variant=${v}>x</u2-alert>`).join('')).parentNode;
    equal([...root.children].map(icon), ['info', 'check', 'warning', 'error']);
    equal([...root.children].map(role), ['status', 'status', 'alert', 'alert']);
});

test('an icon attribute wins over the variant', () => {
    equal(icon(fixture('<u2-alert variant=error icon=bolt>x</u2-alert>')), 'bolt');
});

test('"warn" is read as "warning" and warned about once', () => {
    const calls = watchConsole('warn');
    const root = fixture('<u2-alert variant=warn>a</u2-alert><u2-alert variant=warn>b</u2-alert>').parentNode;
    equal([...root.children].map(role), ['alert', 'alert']);
    equal(calls.filter(c => c.text.includes('deprecated')).length, 1, 'once per page');
});

test('the close button hides it', () => {
    const el = fixture('<u2-alert open dismissable>x</u2-alert>');
    el.shadowRoot.getElementById('close').click();
    truthy(!el.hasAttribute('open'));
});

test('toast(): shown on top of the page, resolved when hidden', async () => {
    const el = document.createElement('u2-alert');
    el.textContent = 'saved';
    el.setAttribute('duration', '50');
    const done = el.toast();
    truthy(el.hasAttribute('open'), 'open');
    const stack = document.getElementById('u2NotificationStack');
    truthy(stack.matches(':popover-open') && stack.contains(el), 'in the notification stack');
    await done;
    truthy(!el.hasAttribute('open'), 'hidden after its duration');
    el.remove();
});

test('a toast with actions waits for them (alertdialog)', async () => {
    const el = document.createElement('u2-alert');
    el.innerHTML = 'delete? <button slot=action>undo</button>';
    el.setAttribute('duration', '30');
    let resolved = false;
    el.toast().then(() => resolved = true);
    await new Promise(r => setTimeout(r, 80));
    equal(el.role, 'alertdialog');
    truthy(!resolved, 'still open');
    el.hide();
    await until(() => resolved);
    el.remove();
});

test('info(), success(), warn(), error(): a toast with the text, removed after hiding', async () => {
    const shown = alerts.success('done <b>bold</b>', { icon: 'star' });
    const el = await until(() => [...document.querySelectorAll('#u2NotificationStack u2-alert')].at(0));
    equal(el.getAttribute('variant'), 'success');
    equal(el.textContent, 'done <b>bold</b>', 'text, not markup');
    equal(icon(el), 'star');
    el.hide();
    await shown;
    await until(() => !el.isConnected, 'removed', 2000);
});

test('accessible: every variant, dismissable, with actions', () => {
    const root = fixture(['info', 'success', 'warning', 'error'].map(v => `<u2-alert variant=${v} dismissable open>text <button slot=action>undo</button></u2-alert>`).join('')).parentNode;
    accessible(root);
});
