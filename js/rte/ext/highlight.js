import {MarkAdapter, MarkType} from '../rte.js';

export const highlightHtml = new MarkAdapter(new MarkType('highlight'), {
    selector: 'mark',
    tag: 'mark',
    clear: () => true,
});

// Text set apart for its relevance. Not one of the ready marks, so an editor
// offers it only where it was added.
export const highlight = Object.freeze({
    name: 'highlight',
    commands: ({pending}) => ({
        highlight: {...pending.toggle(highlightHtml), shortcut: 'ctrl+shift+h'},
    }),
    toolbar: Object.freeze([Object.freeze({
        command: 'highlight',
        label: 'Highlight',
        text: 'H',
        state: true,
        shortcut: 'ctrl+shift+h',
    })]),
});
