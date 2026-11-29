import {Editor} from '../editor.js';
import {Rte} from '../../core/core.js';
import {equal, same, test, throws, truthy, withFixture} from '../../../tests/harness.js';

test('editor client: validates its core and creates no UI before activation', () => withFixture(
    '<div contenteditable style="--u2-rte-toolbar:bold"><p>onetwo</p></div>', root => {
        throws(() => new Editor(null), TypeError);
        const core = new Rte(document, {auto: false});
        const client = new Editor(core);
        throws(() => new Editor(core), RangeError);
        const surface = core.add(root.firstElementChild);
        truthy(client.commands(surface)?.has('enter'));
        equal(client.commands(surface)?.input('deleteContentBackward'), 'deleteBackward');
        equal(client.commands(surface)?.input('deleteContentForward'), 'deleteForward');
        truthy(client.commands(surface)?.has('bold'));
        equal(client.toolbar, null);
        equal(client.chrome.root.getElementById('toolbar'), null);

        const text = surface.element.querySelector('p').firstChild;
        getSelection().setBaseAndExtent(text, 0, text, 3);
        core.sync();
        truthy(client.toolbar);
        const element = client.chrome.root.getElementById('toolbar');
        truthy(element);
        equal(element.hidden, false);
        if (typeof element.showPopover === 'function') {
            equal(client.chrome.element.popover, 'manual', 'The chrome carries the top layer, not each piece');
            truthy(client.chrome.element.matches(':popover-open'));
        }
        element.querySelector('[data-command=bold]').click();
        equal(surface.element.innerHTML, '<p><strong>one</strong>two</p>');

        client[Symbol.dispose]();
        client.dispose();
        equal(client.connected, false);
        equal(client.commands(surface), null);
        equal(client.chrome.root.getElementById('toolbar'), null);
        equal(client.chrome.element.isConnected, false, 'Disposing takes the whole chrome with it');
        const error = throws(() => client.add({name: 'late', commands: () => ({})}), DOMException);
        equal(error.name, 'InvalidStateError');
        const replacement = new Editor(core);
        truthy(replacement.commands(surface));
        replacement.dispose();
        core.dispose();
    }
));

test('editor client: CSS opt-in lazily installs the standard input path', () => withFixture(
    '<div contenteditable style="--u2-rte:true; --u2-rte-toolbar:bold"><p>onetwo</p></div>', root => {
        const core = new Rte(document);
        const client = new Editor(core);
        const host = root.firstElementChild;
        equal(core.get(host), null);
        equal(client.toolbar, null);
        const text = host.querySelector('p').firstChild;
        getSelection().collapse(text, 3);
        host.dispatchEvent(new FocusEvent('focusin', {bubbles: true, composed: true}));
        document.dispatchEvent(new Event('selectionchange'));
        const surface = core.get(host);
        truthy(surface);
        same(core.active, surface);
        truthy(client.commands(surface));
        const input = new InputEvent('beforeinput', {
            bubbles: true,
            cancelable: true,
            inputType: 'insertParagraph',
        });
        host.dispatchEvent(input);
        truthy(input.defaultPrevented);
        equal(host.innerHTML, '<p>one</p><p>two</p>');
        getSelection().collapse(host.lastElementChild.firstChild, 0);
        const backspace = new InputEvent('beforeinput', {
            bubbles: true,
            cancelable: true,
            inputType: 'deleteContentBackward',
        });
        host.dispatchEvent(backspace);
        truthy(backspace.defaultPrevented);
        equal(host.innerHTML, '<p>onetwo</p>');
        client.dispose();
        core.dispose();
    }
));

test('editor client: places its toolbar from an empty continuation caret', () => withFixture(
    '<div contenteditable style="--u2-rte:true; --u2-rte-toolbar:bold"><h1>title</h1></div>', root => {
        const core = new Rte(document);
        const client = new Editor(core);
        const host = root.firstElementChild;
        getSelection().collapse(host.querySelector('h1').firstChild, 5);
        host.dispatchEvent(new FocusEvent('focusin', {bubbles: true, composed: true}));
        document.dispatchEvent(new Event('selectionchange'));
        const input = new InputEvent('beforeinput', {
            bubbles: true,
            cancelable: true,
            inputType: 'insertParagraph',
        });
        host.dispatchEvent(input);
        truthy(input.defaultPrevented);
        equal(host.innerHTML, '<h1>title</h1><p><br></p>');
        truthy(/^-?[\d.]+px$/.test(client.toolbar.element.style.left));
        truthy(/^-?[\d.]+px$/.test(client.toolbar.element.style.top));
        client.dispose();
        core.dispose();
    }
));

test('editor client: plaintext surfaces remain native and allocate no toolbar', () => withFixture(
    '<div contenteditable=plaintext-only style="--u2-rte:true">text</div>', root => {
        const core = new Rte(document);
        const client = new Editor(core);
        const host = root.firstElementChild;
        host.dispatchEvent(new FocusEvent('focusin', {bubbles: true, composed: true}));
        const surface = core.get(host);
        truthy(surface);
        equal(client.commands(surface), null);
        equal(client.toolbar, null);
        const input = new InputEvent('beforeinput', {
            bubbles: true,
            cancelable: true,
            inputType: 'insertParagraph',
        });
        host.dispatchEvent(input);
        equal(input.defaultPrevented, false);
        core.dispose();
        equal(client.connected, false, 'Core disposal must dispose its convention client');
    }
));

test('editor client: the convention toolbar stays in its ShadowRoot top layer', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = host.attachShadow({mode: 'open'});
    const editable = document.createElement('div');
    editable.contentEditable = 'true';
    editable.style.setProperty('--u2-rte-toolbar', 'bold');
    editable.textContent = 'text';
    root.append(editable);
    const core = new Rte(root, {auto: false});
    const client = new Editor(core);
    try {
        const surface = core.add(editable);
        core.activate(surface);
        const chrome = root.querySelector('[data-u2-rte-chrome=editor]');
        truthy(chrome, 'The chrome belongs to the core it was made for');
        same(chrome.getRootNode(), root);
        const toolbar = client.chrome.root.getElementById('toolbar');
        truthy(toolbar);
        truthy(client.chrome.root.getElementById('toolbar-style'));
        if (typeof chrome.showPopover === 'function') truthy(chrome.matches(':popover-open'));
        client.dispose();
        equal(root.querySelector('[data-u2-rte-chrome=editor]'), null);
        equal(client.chrome.root.getElementById('toolbar'), null);
    } finally {
        client.dispose();
        core.dispose();
        host.remove();
    }
});

test('editor client: its chrome enters a modal surface without losing activation', async () => {
    if (typeof HTMLDialogElement === 'undefined') return;
    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.contentEditable = 'true';
    dialog.style.setProperty('--u2-rte-toolbar', 'bold');
    dialog.innerHTML = '<p>text</p>';
    const core = new Rte(document, {auto: false});
    const client = new Editor(core);
    try {
        const surface = core.add(dialog);
        dialog.showModal();
        getSelection().collapse(dialog.querySelector('p').firstChild, 2);
        core.sync();
        same(client.chrome.element.parentNode, dialog);
        const button = client.toolbar.element.querySelector('[data-command=bold]');
        button.focus();
        same(core.active, surface);
        same(client.chrome.root.activeElement, button);
        const closed = new Promise(resolve => dialog.addEventListener('close', resolve, {once: true}));
        dialog.close();
        await closed;
        same(client.chrome.element.parentNode, document.body);
    } finally {
        client.dispose();
        core.dispose();
        dialog.close();
        dialog.remove();
    }
});

test('editor client: modules reach current and future surfaces and own their controls', () => withFixture(`
    <div contenteditable style="--u2-rte-toolbar:action">one</div>
    <div contenteditable style="--u2-rte-toolbar:action">two</div>
`, root => {
    const core = new Rte(document, {auto: false});
    const client = new Editor(core);
    const first = core.add(root.firstElementChild);
    const contexts = [];
    let runs = 0;
    const module = {
        name: 'optional',
        commands(context) {
            contexts.push(context);
            return {action: {
                enabled: () => true,
                state: () => false,
                run: () => runs++,
            }};
        },
        toolbar: [{command: 'action', label: 'Action', text: 'A', state: true, shortcut: 'a'}],
    };

    getSelection().collapse(first.element.firstChild, 1);
    core.sync();
    truthy(client.toolbar);
    same(client.add(module), client);
    same(client.add(module), client, 'Adding the identical module must be idempotent');
    equal(contexts.length, 1);
    same(contexts[0].surface, first);
    truthy(contexts[0].pending);
    truthy(client.commands(first).has('action'));
    const button = client.toolbar.element.querySelector('[data-command=action]');
    truthy(button);
    equal(button.hidden, false);
    equal(button.getAttribute('aria-pressed'), 'false');
    button.click();
    equal(runs, 1);

    module.name = 'changed';
    module.commands = () => ({changed: {run() {}}});
    module.toolbar.push({command: 'changed', label: 'Changed', text: 'C'});
    const second = core.add(root.lastElementChild);
    equal(contexts.length, 2);
    same(contexts[1].surface, second);
    truthy(client.commands(second).has('action'));
    equal(client.commands(second).has('changed'), false, 'Registration must snapshot the module declaration');
    equal(client.toolbar.element.querySelector('[data-command=changed]'), null);
    getSelection().collapse(first.element.firstChild, 1);
    first.capture();
    equal(client.commands(first).run('bold'), true);
    truthy(client.commands(first).enabled('insertText', {data: 'x'}));
    equal(client.delete(module), true);
    equal(client.commands(first).has('action'), false);
    equal(client.commands(second).has('action'), false);
    equal(client.commands(first).enabled('insertText', {data: 'x'}), false,
        'Changing module topology must cancel transient caret formatting');
    equal(client.toolbar.element.querySelector('[data-command=action]'), null);
    equal(client.delete('optional'), false);
    client.dispose();
    core.dispose();
}));

test('editor client: extension lifecycles cover the editor and each surface', () => withFixture(`
    <div contenteditable>one</div><div contenteditable>two</div>
`, root => {
    const core = new Rte(document, {auto: false});
    const client = new Editor(core);
    const first = core.add(root.firstElementChild);
    const events = [];
    const extension = {
        name: 'lifecycle',
        setup({editor, core: target, root: targetRoot}) {
            same(editor, client);
            same(target, core);
            same(targetRoot, document);
            events.push('setup');
            return {dispose() { events.push('dispose setup'); }};
        },
        attach({editor, surface, commands, pending}) {
            same(editor, client);
            truthy(commands.has('enter'));
            truthy(pending);
            events.push(`attach ${surface.element.textContent}`);
            return {dispose() { events.push(`dispose ${surface.element.textContent}`); }};
        },
    };

    same(client.add(extension), client);
    const second = core.add(root.lastElementChild);
    equal(events, ['setup', 'attach one', 'attach two']);
    core.delete(first);
    equal(events, ['setup', 'attach one', 'attach two', 'dispose one']);
    truthy(client.delete(extension));
    equal(events, ['setup', 'attach one', 'attach two', 'dispose one', 'dispose two', 'dispose setup']);
    core.delete(second);
    equal(events.length, 6, 'Deleting the module must remove its surface lifecycle');
    client.dispose();
    core.dispose();
}));

test('editor client: module validation and conflicts leave registries unchanged', () => withFixture(`
    <div contenteditable>one</div><div contenteditable>two</div>
`, root => {
    const core = new Rte(document, {auto: false});
    const client = new Editor(core);
    const first = core.add(root.firstElementChild);
    const second = core.add(root.lastElementChild);
    throws(() => client.add(null), TypeError);
    throws(() => client.add({name: '', commands() { return {}; }}), TypeError);
    throws(() => client.add({name: 'empty'}), TypeError);
    throws(() => client.add({name: 'empty', setup: true}), TypeError);
    throws(() => client.add({name: 'empty', attach: true}), TypeError);
    throws(() => client.add({name: 'empty', commands() { return {}; }, toolbar: {}}), TypeError);
    throws(() => client.add({
        name: 'empty',
        commands() { return {}; },
        toolbar: [{command: '', label: 'Empty', text: 'E'}],
    }), TypeError);
    throws(() => client.add({
        name: 'empty', commands() { return {}; },
        toolbar: [{type: 'select', name: 'block', label: 'Block', options: []}],
    }), TypeError);
    throws(() => client.add({
        name: 'empty', commands() { return {}; },
        toolbar: [{type: 'menu'}],
    }), TypeError);
    throws(() => client.add({name: 'nothing', commands() { return null; }}), TypeError);
    throws(() => client.add({name: 'bad-setup', setup: () => ({})}), TypeError);
    throws(() => client.add({name: 'bad-attach',
        commands: () => ({temporary: {run() {}}}),
        attach: () => ({}),
    }), TypeError);
    equal(client.commands(first).has('temporary'), false, 'A failed attachment must roll back its commands');
    throws(() => client.add({name: 'marks', commands() { return {}; }}), RangeError);
    throws(() => client.add({
        name: 'input-conflict',
        commands: () => ({paragraph: {inputTypes: ['insertParagraph'], run() {}}}),
    }), RangeError);
    equal(client.commands(first).input('insertParagraph'), 'enter');

    let calls = 0;
    const conflict = {
        name: 'conflict',
        commands() {
            return calls++ ? {enter: {run() {}}} : {temporary: {run() {}}};
        },
    };
    throws(() => client.add(conflict), RangeError);
    equal(client.commands(first).has('temporary'), false, 'A partial installation must roll back');
    equal(client.commands(second).has('temporary'), false);

    const replacement = {name: 'conflict', commands: () => ({temporary: {run() {}}})};
    client.add(replacement);
    truthy(client.commands(first).has('temporary'));
    throws(() => client.add({name: 'conflict', commands: () => ({})}), RangeError);
    client.delete('conflict');
    client.dispose();
    core.dispose();
}));

// A button answers Space and Enter by activating itself: the text inside it never
// sees them, and no `beforeinput` arrives at all. There the editor puts in what
// the key meant — and nowhere else, so ordinary typing stays the browser's.
test('editor client: a button host still takes spaces and line breaks', () => withFixture(`
    <button id=button contenteditable style="--u2-rte:true">two words</button>
    <div id=plain contenteditable style="--u2-rte:true">two words</div>
`, root => {
    const core = new Rte(document, {auto: false});
    const client = new Editor(core);
    try {
        const key = (surface, value) => surface.element.dispatchEvent(new KeyboardEvent('keydown',
            {bubbles: true, composed: true, cancelable: true, key: value}));
        const caretAtEnd = surface => {
            const text = surface.element.firstChild;
            getSelection().collapse(text, text.length);
            core.sync();
        };
        const button = core.add(root.querySelector('#button'));
        caretAtEnd(button);
        equal(key(button, ' '), false, 'The key is answered by the editor');
        equal(key(button, ' '), false);
        // A space with nothing after it, or after another space, collapses away:
        // the browser types a non-breaking one there and so does this. Both land
        // where the caret was — one after the other, not back at the start.
        equal(button.element.textContent, 'two words\u00a0\u00a0');
        equal(key(button, 'Enter'), false);
        truthy(button.element.querySelector('br'), 'An inline host breaks the line');

        const plain = core.add(root.querySelector('#plain'));
        caretAtEnd(plain);
        equal(key(plain, ' '), true, 'Anywhere else the browser types');
        equal(plain.element.textContent, 'two words');
    } finally {
        client.dispose();
        core.dispose();
    }
}));

// Focus moving into the chrome is retargeted to its shadow host, and that host
// is retained: reaching for a control of the editor's own must not read as focus
// leaving and take the toolbar away mid-click.
test('editor client: reaching into the chrome does not end the session', () => withFixture(
    '<div contenteditable style="--u2-rte-toolbar:bold"><p>one two</p></div>', root => {
        const core = new Rte(document, {auto: false});
        const client = new Editor(core);
        try {
            const surface = core.add(root.firstElementChild);
            const text = surface.element.querySelector('p').firstChild;
            getSelection().setBaseAndExtent(text, 0, text, 3);
            core.sync();
            const toolbar = client.toolbar.element;
            equal(toolbar.hidden, false);
            surface.element.dispatchEvent(new FocusEvent('focusout', {
                bubbles: true, composed: true, relatedTarget: client.chrome.element,
            }));
            equal(toolbar.hidden, false, 'Focus went into the toolbar, not away from it');
            surface.element.dispatchEvent(new FocusEvent('focusout', {
                bubbles: true, composed: true, relatedTarget: document.body,
            }));
            equal(toolbar.hidden, true, 'Focus that really left still dismisses it');
            equal(getComputedStyle(toolbar).display, 'none', 'Dismissed means not drawn');
        } finally {
            client.dispose();
            core.dispose();
        }
    }
));

test('editor client: a module failing on a new surface leaves that surface without a record, the others intact', () => withFixture(`
    <div contenteditable id=good>one</div><div contenteditable id=bad>two</div>
`, root => {
    const core = new Rte(document, {auto: false});
    const client = new Editor(core);
    const good = core.add(root.querySelector('#good'));
    client.add({name: 'picky', commands: ({surface}) => {
        if (surface.element.id === 'bad') throw new Error('picky module refuses');
        return {picky: {run() {}}};
    }});
    truthy(client.commands(good).has('picky'));
    const errors = [];
    const report = event => { errors.push(event.error?.message); event.preventDefault(); };
    addEventListener('error', report);
    let bad;
    try { bad = core.add(root.querySelector('#bad')); } finally { removeEventListener('error', report); }
    equal(errors, ['picky module refuses'], 'the failure is reported');
    equal(client.commands(bad), null, 'rolled back: no half-installed surface');
    truthy(client.commands(good).has('picky') && client.commands(good).has('enter'), 'the other surface keeps everything');
    client.dispose();
    core.dispose();
}));

test('editor client: a toolbar menu opens and closes by its button, Escape and a press elsewhere', () => withFixture(
    '<div contenteditable style="--u2-rte-toolbar:bold, shades, size"><p>onetwo</p></div>', root => {
        const core = new Rte(document, {auto: false});
        const client = new Editor(core);
        const ran = [];
        client.add({
            name: 'shades',
            commands: () => ({shade: {run: value => ran.push(value)}, size: {run: value => ran.push(value)}}),
            toolbar: [
                {type: 'menu', name: 'shades', command: 'shade', label: 'Shades', text: 'S',
                    groups: () => [{label: 'Warm', values: ['red', 'orange']}, {label: '', values: ['grey']}]},
                {type: 'select', name: 'size', command: 'size', label: 'Size',
                    options: [{value: 'small', label: 'Small'}, {value: 'large', label: 'Large'}]},
            ],
        });
        const surface = core.add(root.firstElementChild);
        const text = surface.element.querySelector('p').firstChild;
        getSelection().setBaseAndExtent(text, 0, text, 3);
        core.sync();
        const toolbar = client.chrome.root.getElementById('toolbar');
        const button = toolbar.querySelector('[data-command-menu=shade]');
        const panel = toolbar.querySelector('[data-menu=shade]');
        truthy(button && panel.hidden, 'a closed menu');
        equal([...panel.querySelectorAll('b')].map(b => b.textContent), ['Warm'], 'a group caption, none for an unnamed group');
        equal([...panel.querySelectorAll('button')].map(b => b.dataset.value), ['red', 'orange', 'grey']);
        button.click();
        equal([panel.hidden, button.getAttribute('aria-expanded')], [false, 'true'], 'opened by its button');
        truthy(panel.style.insetBlockStart, 'placed beside the toolbar');
        button.click();
        truthy(panel.hidden, 'its button closes it again');
        button.click();
        document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
        equal([panel.hidden, button.getAttribute('aria-expanded')], [true, 'false'], 'Escape closes it');
        button.click();
        panel.querySelector('button').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, composed: true}));
        truthy(!panel.hidden, 'a press inside keeps it');
        document.body.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, composed: true}));
        truthy(panel.hidden, 'a press outside the toolbar closes it');
        button.click();
        toolbar.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, composed: true}));
        truthy(panel.hidden, 'a press elsewhere in the toolbar too');
        const select = toolbar.querySelector('select[data-command-value=size]');
        equal([...select.options].map(o => [o.value, o.textContent, o.disabled]), [['', 'Size', true], ['small', 'Small', false], ['large', 'Large', false]], 'a placeholder, then the options');
        client.dispose();
        core.dispose();
    }
));

test('editor client: toolbar controls are validated', () => {
    const core = new Rte(document, {auto: false});
    const client = new Editor(core);
    const add = control => () => client.add({name: 'checked', commands: () => ({x: {run() {}}}), toolbar: [control]});
    throws(add(null), TypeError);
    throws(add({type: 'select', name: 's', command: 'x', label: 'S', options: [null]}), TypeError);
    throws(add({type: 'select', name: 's', command: 'x', label: 'S', options: [{value: 'a', label: ''}]}), TypeError);
    throws(add({type: 'menu', name: 'm', command: 'x', label: 'M', text: 'M'}), TypeError, 'a menu without groups');
    throws(add({type: 'slider', command: 'x', label: 'X', text: 'X'}), TypeError);
    throws(add({command: 'x', label: 'X', text: 'X', shortcut: ' '}), TypeError);
    throws(add({command: 'x', label: 'X', text: 'X', name: ''}), TypeError);
    throws(add({command: 'x', label: 'X', text: 'X', state: 'yes'}), TypeError);
    client.add({name: 'checked', commands: () => ({x: {run() {}}}), toolbar: [{command: 'x', label: 'X', text: 'X', shortcut: 'Ctrl+K', name: 'xx', state: true}]});
    client.dispose();
    core.dispose();
});
