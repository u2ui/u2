import {Commands} from '../commands.js';
import {PendingMarks} from '../pending-marks.js';
import {InputPipeline} from '../../input/input-pipeline.js';
import {MarkAdapter} from '../../mark/dom-adapter.js';
import {MarkType} from '../../mark/mark.js';
import {Rte} from '../../core/core.js';
import {equal, same, test, throws, truthy, withFixture} from '../../../tests/harness.js';

test('pending marks: toggle at a caret formats the next native text input', () => withPending(
    '<div contenteditable><p>text</p></div>', ({commands, document, host}) => {
        caret(document, host.querySelector('p').firstChild, 2);
        equal(commands.run('toggleX'), true);
        equal(commands.state('toggleX'), true);
        const event = beforeInput(document, 'x');
        host.dispatchEvent(event);
        truthy(event.defaultPrevented);
        equal(host.innerHTML, '<p>te<span class="x">x</span>xt</p>');
        equal(document.getSelection().isCollapsed, true);
        equal(commands.state('toggleX'), true);
    }
));

test('pending marks: inactive override splits inherited formatting around input', () => withPending(
    '<div contenteditable><p><span class=x>text</span></p></div>', ({commands, document, host}) => {
        caret(document, host.querySelector('span').firstChild, 2);
        equal(commands.state('toggleX'), true);
        equal(commands.run('toggleX'), false);
        const event = beforeInput(document, 'x');
        host.dispatchEvent(event);
        truthy(event.defaultPrevented);
        equal(host.innerHTML, '<p><span class="x">te</span>x<span class="x">xt</span></p>');
        equal(commands.state('toggleX'), false);
    }
));

test('pending marks: native composition receives an active caret override after IME ends', () => withPending(
    '<div contenteditable><p>text</p></div>', async ({commands, document, host}) => {
        const text = host.querySelector('p').firstChild;
        caret(document, text, 2);
        commands.run('toggleX');
        host.dispatchEvent(composition(document, 'compositionstart'));
        const before = compositionInput(document, 'beforeinput', 'あ');
        host.dispatchEvent(before);
        equal(before.defaultPrevented, false, 'Native composition must not be prevented');
        text.insertData(2, 'あ');
        caret(document, text, 3);
        host.dispatchEvent(compositionInput(document, 'input', 'あ'));
        host.dispatchEvent(composition(document, 'compositionend', 'あ'));
        await Promise.resolve();
        equal(host.innerHTML, '<p>te<span class="x">あ</span>xt</p>');
        equal(document.getSelection().isCollapsed, true);
        equal(commands.state('toggleX'), true);
    }
));

test('pending marks: native composition receives an inactive override after IME ends', () => withPending(
    '<div contenteditable><p><span class=x>text</span></p></div>', async ({commands, document, host}) => {
        const text = host.querySelector('span').firstChild;
        caret(document, text, 2);
        commands.run('toggleX');
        host.dispatchEvent(composition(document, 'compositionstart'));
        host.dispatchEvent(compositionInput(document, 'beforeinput', 'あ'));
        text.insertData(2, 'あ');
        caret(document, text, 3);
        host.dispatchEvent(compositionInput(document, 'input', 'あ'));
        host.dispatchEvent(composition(document, 'compositionend', 'あ'));
        await Promise.resolve();
        equal(host.innerHTML, '<p><span class="x">te</span>あ<span class="x">xt</span></p>');
        equal(commands.state('toggleX'), false);
    }
));

test('pending marks: a final post-composition input supplies the finished native text', () => withPending(
    '<div contenteditable><p>text</p></div>', async ({commands, document, host}) => {
        const text = host.querySelector('p').firstChild;
        caret(document, text, 2);
        commands.run('toggleX');
        host.dispatchEvent(composition(document, 'compositionstart'));
        host.dispatchEvent(compositionInput(document, 'beforeinput', 'a'));
        text.insertData(2, 'a');
        caret(document, text, 3);
        host.dispatchEvent(compositionInput(document, 'input', 'a'));
        host.dispatchEvent(composition(document, 'compositionend', 'a'));
        const composed = host.querySelector('.x').firstChild;
        composed.replaceData(0, 1, 'ä');
        caret(document, composed, 1);
        host.dispatchEvent(new document.defaultView.InputEvent('input', {
            bubbles: true,
            inputType: 'insertText',
            data: 'ä',
        }));
        await Promise.resolve();
        equal(host.innerHTML, '<p>te<span class="x">ä</span>xt</p>');
        equal(document.getSelection().isCollapsed, true);
    }
));

test('pending marks: canceled composition keeps the caret override for ordinary input', () => withPending(
    '<div contenteditable><p>text</p></div>', ({commands, document, host}) => {
        const text = host.querySelector('p').firstChild;
        caret(document, text, 2);
        commands.run('toggleX');
        host.dispatchEvent(composition(document, 'compositionstart'));
        host.dispatchEvent(composition(document, 'compositionend'));
        const event = beforeInput(document, 'x');
        host.dispatchEvent(event);
        truthy(event.defaultPrevented);
        equal(host.innerHTML, '<p>te<span class="x">x</span>xt</p>');
    }
));

test('pending marks: moving the caret invalidates pending input without listeners', () => withPending(
    '<div contenteditable><p>one two</p></div>', ({commands, document, host, surface}) => {
        const text = host.querySelector('p').firstChild;
        caret(document, text, 1);
        commands.run('toggleX');
        caret(document, text, 5);
        surface.capture();
        equal(commands.state('toggleX'), false);
        equal(commands.enabled('insertText', {data: 'x'}), false);
        const event = beforeInput(document, 'x');
        host.dispatchEvent(event);
        equal(event.defaultPrevented, false);
        equal(host.innerHTML, '<p>one two</p>');
    }
));

test('pending marks: toggling twice returns to native input', () => withPending(
    '<div contenteditable><p>text</p></div>', ({commands, document, host}) => {
        caret(document, host.querySelector('p').firstChild, 2);
        equal(commands.run('toggleX'), true);
        equal(commands.run('toggleX'), false);
        equal(commands.enabled('insertText', {data: 'x'}), false);
        const event = beforeInput(document, 'x');
        host.dispatchEvent(event);
        equal(event.defaultPrevented, false);
    }
));

test('pending marks: a disallowed wrapper is unavailable at the caret', () => withPending(
    '<div contenteditable style="--u2-rte-elements:p br"><p>text</p></div>', ({commands, document, host}) => {
        caret(document, host.querySelector('p').firstChild, 2);
        equal(commands.enabled('toggleX'), false);
        equal(commands.run('toggleX'), undefined);
        equal(host.innerHTML, '<p>text</p>');
    }
));

test('pending marks: stay bound to one rich-text surface', () => withFixture(
    '<div contenteditable>one</div><div contenteditable=plaintext-only>two</div>', root => {
        const core = new Rte(document, {auto: false});
        const one = core.add(root.children[0]);
        const two = core.add(root.children[1]);
        const pending = new PendingMarks(one);
        const toggle = pending.toggle(adapter());
        const commands = new Commands(two, {commands: {toggle}});
        caret(document, two.element.firstChild, 1);
        equal(commands.enabled('toggle'), false);
        throws(() => toggle.run({surface: two}), RangeError);
        core.dispose();
        equal(pending.connected, false);
    }
));

function withPending(html, run) {
    return withFixture(html, root => {
        const core = new Rte(document, {auto: false});
        const host = root.firstElementChild;
        const surface = core.add(host);
        const pending = new PendingMarks(surface);
        const commands = new Commands(surface, {commands: {
            toggleX: pending.toggle(adapter()),
            insertText: pending.insertText,
        }});
        const pipeline = new InputPipeline(surface, {commands});
        const done = () => {
            pipeline.dispose();
            core.dispose();
        };
        try {
            const result = run({commands, core, document, host, pending, pipeline, surface});
            return result?.then ? result.finally(done) : (done(), result); // an async test keeps its editor until it is done
        } catch (error) {
            done();
            throw error;
        }
    });
}

function adapter() {
    const type = new MarkType('x');
    return new MarkAdapter(type, {
        selector: '.x',
        tag: 'span',
        write: element => element.classList.add('x'),
        clear: element => element.classList.remove('x'),
    });
}

function caret(document, node, offset) {
    document.getSelection().setBaseAndExtent(node, offset, node, offset);
}

function beforeInput(document, data) {
    return new document.defaultView.InputEvent('beforeinput', {
        bubbles: true,
        cancelable: true,
        inputType: 'insertText',
        data,
    });
}

function composition(document, type, data = '') {
    return new document.defaultView.CompositionEvent(type, {bubbles: true, data});
}

function compositionInput(document, type, data) {
    return new document.defaultView.InputEvent(type, {
        bubbles: true,
        cancelable: type === 'beforeinput',
        inputType: 'insertCompositionText',
        data,
        isComposing: true,
    });
}

test('pending marks: a composition that ends before its start or with a selection formats nothing', () => withPending(
    '<div contenteditable><p>text</p></div>', ({commands, document, host}) => {
        const text = host.querySelector('p').firstChild;
        caret(document, text, 2);
        commands.run('toggleX');
        host.dispatchEvent(composition(document, 'compositionstart'));
        caret(document, text, 1); // the caret went back before the start
        host.dispatchEvent(composition(document, 'compositionend', 'a'));
        equal(host.innerHTML, '<p>text</p>');
        equal(commands.state('toggleX'), false, 'the pending mark is gone');
        caret(document, text, 2);
        commands.run('toggleX');
        host.dispatchEvent(composition(document, 'compositionstart'));
        document.getSelection().setBaseAndExtent(text, 0, text, 3); // a selection, not a caret
        host.dispatchEvent(composition(document, 'compositionend', 'a'));
        equal(host.innerHTML, '<p>text</p>');
        equal(commands.state('toggleX'), false);
    }
));

test('pending marks: a composition without pending marks is left alone', () => withPending(
    '<div contenteditable><p>text</p></div>', ({document, host}) => {
        const text = host.querySelector('p').firstChild;
        caret(document, text, 2);
        host.dispatchEvent(composition(document, 'compositionstart'));
        text.insertData(2, 'あ');
        caret(document, text, 3);
        host.dispatchEvent(composition(document, 'compositionend', 'あ'));
        equal(host.innerHTML, '<p>teあxt</p>');
    }
));

test('pending marks: needs a surface; dispose is once, also by using', () => withPending(
    '<div contenteditable><p>text</p></div>', ({surface}) => {
        throws(() => new PendingMarks({}), TypeError);
        throws(() => new PendingMarks(null), TypeError);
        const extra = new PendingMarks(surface);
        same(extra.surface, surface);
        {
            using scoped = extra;
        }
        equal(extra.connected, false);
        extra.dispose();
    }
));
