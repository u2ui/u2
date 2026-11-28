import {Source, source, sourceView} from '../source.js';
import {editor} from '../rte.js';
import {rte} from '../rte.js';
import {test, truthy, withFixture} from './harness.js';

test('source entry: one optional import extends the default convention client', () => withFixture(
    '<div contenteditable><p>text</p></div>', root => {
        truthy(source);
        truthy(sourceView);
        truthy(Source);
        const surface = rte.add(root.firstElementChild);
        truthy(editor.commands(surface).has('source'));
        rte.delete(surface);
    }
));

test('source entry: the dialog loads <u2-code> on first open and edits through it', () => withFixture(
    '<div contenteditable><p>text</p></div>', async root => {
        const surface = rte.add(root.firstElementChild);
        try {
            root.firstElementChild.focus();
            await editor.commands(surface).run('source');
            truthy(customElements.get('u2-code'), 'u2-code is defined');
            const dialog = editor.chrome.root.getElementById('source');
            truthy(dialog.open, 'open');
            const code = dialog.querySelector('u2-code');
            truthy(typeof code.setSelectionRange === 'function', 'upgraded: the editor is u2-code');
            truthy(code.value.includes('<p>text</p>'), 'with the html');
            dialog.close('cancel');
        } finally { rte.delete(surface); }
    }
));
