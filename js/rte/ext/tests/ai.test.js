import {aiView} from '../ai.js';
import {Editor, NativeSanitizer, Rte} from '../../rte.js';
import {equal, same, test, throws, truthy, withFixture} from '../../tests/harness.js';

test('ai client module: validates its composition and builds independent modules', () => {
    const request = () => '';
    throws(() => aiView(), TypeError);
    throws(() => aiView({request: 'ask'}), TypeError);
    throws(() => aiView({request, diff: 'diff'}), TypeError);
    throws(() => aiView({request, prompts: 'shorten'}), TypeError);
    throws(() => aiView({request, prompts: [1]}), TypeError);
    throws(() => aiView({request, label: ' '}), TypeError);
    truthy(aiView({request}) !== aiView({request}));
    equal(aiView({request}).name, 'ai');
});

test('ai client module: asks with the surface content and applies the answer', () => withAi(
    async ({client, surface, asked, answer}) => {
        getSelection().collapse(surface.element.querySelector('p').firstChild, 1);
        surface.core.sync();
        client.toolbar.element.querySelector('[data-command=ai]').click();
        const dialog = await appears(() => client.chrome.root.querySelector('#ai[open]'));
        truthy(dialog.open);
        equal(dialog.querySelector('.pane div').innerHTML, '<p>one</p>\n<p>two</p>');

        answer.value = '<h2>edited</h2>';
        dialog.querySelector('[name=prompt]').value = 'shorten';
        dialog.querySelector('button[type=button]').click();
        await answer.done;
        equal(asked.at(-1).prompt, 'shorten');
        equal(asked.at(-1).html, '<p>one</p>\n<p>two</p>', 'The prompt is answered against the whole field');
        // The surface itself: what the field allows, and whatever else the application reads off it.
        // An unset element list is null — no restriction to state.
        same(asked.at(-1).surface, surface);
        equal(asked.at(-1).surface.config.block, 'p');
        equal(asked.at(-1).surface.config.elements, null);
        equal(asked.at(-1).surface.config.classes, ['lead']);

        const closed = closes(dialog);
        dialog.close('apply');
        await closed;
        equal(surface.element.innerHTML, '<h2>edited</h2>');
    }
));

test('ai client module: an answer is sanitized before it is shown', () => withAi(
    async ({client, surface, answer}) => {
        getSelection().collapse(surface.element.querySelector('p').firstChild, 1);
        surface.core.sync();
        client.toolbar.element.querySelector('[data-command=ai]').click();
        const dialog = await appears(() => client.chrome.root.querySelector('#ai[open]'));
        answer.value = '<p onclick="alert(1)">safe</p><img src="x" onerror="alert(2)"><script>alert(3)<\/script>';
        dialog.querySelector('[name=prompt]').value = 'go';
        dialog.querySelector('button[type=button]').click();
        await answer.done;
        const shown = dialog.querySelectorAll('.pane div')[1];
        equal(shown.querySelector('script'), null);
        equal(shown.querySelector('[onclick], [onerror]'), null);
        truthy(shown.textContent.includes('safe'));
        const closed = closes(dialog);
        dialog.close('cancel');
        await closed;
    }
));

test('ai client module: cancelling leaves the surface untouched', () => withAi(
    async ({client, surface, answer}) => {
        const text = surface.element.querySelector('p').firstChild;
        getSelection().collapse(text, 2);
        surface.core.sync();
        client.toolbar.element.querySelector('[data-command=ai]').click();
        const dialog = await appears(() => client.chrome.root.querySelector('#ai[open]'));
        answer.value = '<h2>edited</h2>';
        dialog.querySelector('[name=prompt]').value = 'shorten';
        dialog.querySelector('button[type=button]').click();
        await answer.done;

        const closed = closes(dialog);
        dialog.close('cancel');
        await closed;
        equal(surface.element.innerHTML, '<p>one</p><p>two</p>');
        same(surface.selection.range().startContainer, text, 'and leaves the caret where it was');
    }
));

test('ai client module: escape closes without emptying the field', () => withAi(
    async ({client, surface}) => {
        getSelection().collapse(surface.element.querySelector('p').firstChild, 1);
        surface.core.sync();
        client.toolbar.element.querySelector('[data-command=ai]').click();
        const dialog = await appears(() => client.chrome.root.querySelector('#ai[open]'));
        const closed = closes(dialog);
        dialog.close(); // what escape does: no return value at all
        await closed;
        equal(surface.element.innerHTML, '<p>one</p><p>two</p>');
    }
));

test('ai client module: a failing request is reported instead of thrown', () => withAi(
    async ({client, surface, answer}) => {
        getSelection().collapse(surface.element.querySelector('p').firstChild, 1);
        surface.core.sync();
        client.toolbar.element.querySelector('[data-command=ai]').click();
        const dialog = await appears(() => client.chrome.root.querySelector('#ai[open]'));
        answer.fail = new Error('no model');
        dialog.querySelector('[name=prompt]').value = 'shorten';
        dialog.querySelector('button[type=button]').click();
        const alert = await appears(() => client.chrome.root.querySelector('dialog.u2x-modal'));
        truthy(alert?.textContent.includes('no model'), 'The failure comes as an alert');
        equal(dialog.querySelectorAll('.pane div')[1].textContent, '', 'Not shown as an answer');
        equal(dialog.querySelector('[value=apply]').disabled, true, 'Nothing to apply');
        const dismissed = closes(alert);
        alert.close();
        await dismissed;
        const closed = closes(dialog);
        dialog.close('cancel');
        await closed;
    },
));

test('ai client module: the diff pane is optional and follows edits to the answer', () => withAi(
    async ({client, surface, answer, diffs}) => {
        getSelection().collapse(surface.element.querySelector('p').firstChild, 1);
        surface.core.sync();
        client.toolbar.element.querySelector('[data-command=ai]').click();
        const dialog = await appears(() => client.chrome.root.querySelector('#ai[open]'));
        equal(dialog.querySelectorAll('.pane').length, 3);

        answer.value = '<p>changed</p>';
        dialog.querySelector('[name=prompt]').value = 'shorten';
        dialog.querySelector('button[type=button]').click();
        await answer.done;
        equal(diffs.at(-1).edited, '<p>changed</p>');

        const pane = dialog.querySelectorAll('.pane div')[1];
        pane.innerHTML = '<p>by hand</p>';
        pane.dispatchEvent(new Event('input', {bubbles: true}));
        await Promise.resolve();
        equal(diffs.at(-1).edited, '<p>by hand</p>');
        const closed = closes(dialog);
        dialog.close('cancel');
        await closed;
    },
    {diff: true},
));

test('ai client module: a surface that is gone before the dialog has loaded opens nothing', () => withAi(
    async ({client, core, surface}) => {
        getSelection().collapse(surface.element.querySelector('p').firstChild, 1);
        core.sync();
        client.toolbar.element.querySelector('[data-command=ai]').click();
        core.delete(surface);
        await import('../ai-dialog.js');
        await new Promise(resolve => setTimeout(resolve));
        equal(client.chrome.root.querySelector('#ai'), null);
    }
));

// close() queues its close event on the DOM manipulation task source, which is not ordered against
// timers. Waiting for the event itself is the only deterministic way to observe what closing did.
function closes(dialog) {
    return new Promise(resolve => dialog.addEventListener('close', () => resolve(), {once: true}));
}

// The dialog and the alert are modules loaded on first use, so they show up after some tasks, not
// microtasks.
async function appears(find, tries = 100) {
    for (let i = 0; i < tries && !find(); i++) await new Promise(resolve => setTimeout(resolve, 10));
    return find();
}

function withAi(run, {diff = false, capture = null} = {}) {
    return withFixture('<div contenteditable style="--u2-rte-toolbar:ai; --u2-rte-classes:lead"><p>one</p><p>two</p></div>', root => {
        if (!NativeSanitizer.supported()) return;
        const core = new Rte(document, {auto: false});
        const client = new Editor(core);
        const asked = [];
        const diffs = [];
        // The answer is settled by the test: `done` resolves once the dialog has taken it in.
        const answer = {value: '', fail: null, done: Promise.resolve()};
        const request = supplied => {
            asked.push(supplied);
            capture?.(supplied.html);
            answer.done = new Promise(resolve => queueMicrotask(() => queueMicrotask(resolve)));
            if (answer.fail) return Promise.reject(answer.fail);
            return Promise.resolve(answer.value);
        };
        const done = () => {
            client.dispose();
            core.dispose();
        };
        try {
            client.add(aiView({
                request,
                prompts: ['shorten', 'expand'],
                diff: diff ? (original, edited) => { diffs.push({original, edited}); return '<ins>diff</ins>'; } : null,
            }));
            const surface = core.add(root.firstElementChild);
            const result = run({client, core, surface, asked, diffs, answer, document});
            return result?.then ? result.finally(done) : (done(), result);
        } catch (error) {
            done();
            throw error;
        }
    });
}
