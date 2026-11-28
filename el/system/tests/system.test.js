import { test, truthy, equal, fixture, until, key } from '../../../u2/tests/harness.js';
import '../system.js';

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
