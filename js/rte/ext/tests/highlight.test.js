import {highlight, highlightHtml} from '../highlight.js';
import {Editor, Rte} from '../../rte.js';
import {equal, test, truthy, withFixture} from '../../tests/harness.js';

test('highlight: maps mark elements', () => {
    equal(highlightHtml.type.name, 'highlight');
    equal(highlightHtml.render(highlightHtml.type.create(), document).outerHTML, '<mark></mark>');
});

test('highlight: adding the module offers the command, deleting it takes it away', () => withFixture(
    '<div contenteditable><p>one</p></div>', root => {
        const core = new Rte(document);
        const editor = new Editor(core);
        const surface = core.add(root.firstElementChild);
        equal(editor.commands(surface).has('highlight'), false);
        editor.add(highlight);
        truthy(editor.commands(surface).has('highlight'));
        truthy(editor.delete(highlight));
        equal(editor.commands(surface).has('highlight'), false);
        core.dispose();
    }
));
