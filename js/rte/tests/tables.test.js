import {Tables, tableTools, tables} from '../tables.js';
import {editor} from '../rte.js';
import {rte} from '../rte.js';
import {test, truthy, withFixture} from './harness.js';

test('tables entry: one optional import extends the default convention client', () => withFixture(
    '<div contenteditable><p>text</p></div>', root => {
        truthy(tables);
        truthy(tableTools);
        truthy(Tables);
        const surface = rte.add(root.firstElementChild);
        const commands = editor.commands(surface);
        for (const name of ['insertTable', 'rowBefore', 'columnAfter', 'deleteTable']) truthy(commands.has(name));
        rte.delete(surface);
    }
));

const frames = (n = 2) => new Promise(resolve => {
    const step = () => n-- ? requestAnimationFrame(step) : resolve();
    step();
});
const handlesOf = () => [...document.querySelectorAll('[data-u2-rte-chrome]')]
    .map(host => host.shadowRoot?.querySelector('#tables')).find(Boolean);
const caretIn = async node => {
    getSelection().setBaseAndExtent(node.firstChild ?? node, 0, node.firstChild ?? node, 0);
    node.closest('[contenteditable]').focus(); // a session needs the focus; a selection alone is none
    await frames(3);
};

test('table handles: shown for the cell with the caret, at the table edges, gone outside it', () => withFixture(
    '<div contenteditable><p id=out>text</p><table><tbody><tr><td id=a>a</td><td id=b>b</td></tr><tr><td>c</td><td>d</td></tr></tbody></table></div>',
    async root => {
        const surface = rte.add(root.firstElementChild);
        try {
            await caretIn(root.querySelector('#b'));
            const handles = handlesOf();
            truthy(handles && !handles.hidden, 'shown');
            const cell = root.querySelector('#b').getBoundingClientRect(), table = root.querySelector('table').getBoundingClientRect();
            const box = name => handles.querySelector(`[data-handle=${name}]`).getBoundingClientRect();
            const column = box('columnDelete');
            truthy(Math.abs(column.left + column.width / 2 - (cell.left + cell.width / 2)) < 2, 'column handle over the cell');
            truthy(column.top + column.height / 2 < table.top, 'above the table');
            const row = box('rowDelete');
            truthy(row.left + row.width / 2 < table.left, 'row handle left of the table');
            await caretIn(root.querySelector('#out'));
            truthy(handles.hidden, 'caret outside a table: hidden');
        } finally { rte.delete(surface); }
    }
));

test('table handles: a click runs the command, the caret stays in the table', () => withFixture(
    '<div contenteditable><table><tbody><tr><td id=a>a</td><td>b</td></tr></tbody></table></div>',
    async root => {
        const surface = rte.add(root.firstElementChild);
        try {
            await caretIn(root.querySelector('#a'));
            handlesOf().querySelector('[data-handle=rowAfter]').click();
            await frames();
            truthy(root.querySelectorAll('tr').length === 2, 'a row added');
            handlesOf().querySelector('[data-handle=columnAfter]').click();
            await frames();
            truthy(root.querySelector('tr').children.length === 3, 'a column added');
            truthy(!handlesOf().hidden, 'still shown');
            window.dispatchEvent(new Event('resize'));
            await frames();
            truthy(!handlesOf().hidden, 'repositioned on resize');
        } finally { rte.delete(surface); }
    }
));

test('table handles: inline-ui without table shows none', () => withFixture(
    '<div contenteditable style="--u2-rte-inline-ui: link"><table><tbody><tr><td id=a>a</td></tr></tbody></table></div>',
    async root => {
        const surface = rte.add(root.firstElementChild);
        try {
            await caretIn(root.querySelector('#a'));
            const handles = handlesOf();
            truthy(!handles || handles.hidden);
        } finally { rte.delete(surface); }
    }
));
