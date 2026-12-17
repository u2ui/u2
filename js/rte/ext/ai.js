// Optional assistant view: a prompt over the surface's content, the answer beside the original, and
// an apply that writes it back through the source path — so an answer is external input like any
// other and meets the sanitizer.
//
// What answers, in which language, at which cost is application policy, so `request` is required and
// carries no default. `diff` is an enhancement: given one, the dialog shows a third pane comparing
// the original with the answer, which is otherwise left out rather than pulled in.
export function aiView({request, diff = null, prompts = [], label = 'Assistant', ...options} = {}) {
    if (typeof request !== 'function') throw new TypeError('An assistant view requires a request function');
    if (diff !== null && typeof diff !== 'function') throw new TypeError('An assistant diff must be a function');
    if (!Array.isArray(prompts) || prompts.some(prompt => typeof prompt !== 'string')) {
        throw new TypeError('Assistant prompts must be an array of strings');
    }
    if (typeof label !== 'string' || !label.trim()) throw new TypeError('An assistant label must be a non-empty string');
    const suggestions = Object.freeze([...prompts]);
    const editors = new WeakMap();
    return Object.freeze({
        name: 'ai',
        setup({editor, root, chrome}) {
            const state = {
                chrome,
                document: root.nodeType === Node.DOCUMENT_NODE ? root : root.ownerDocument,
                options,
                request,
                diff,
                suggestions,
                label: label.trim(),
                dialog: null,
                pending: null,
            };
            editors.set(editor, state);
            let connected = true;
            return {dispose() {
                if (!connected) return;
                state.dialog?.remove();
                editors.delete(editor);
                connected = false;
            }};
        },
        commands({editor, surface}) {
            const state = editors.get(editor);
            if (!state) throw new DOMException('The assistant extension is not set up', 'InvalidStateError');
            return {ai: {
                shortcut: 'ctrl+m',
                // The dialog edits nothing by itself; applying runs as its own transaction.
                transaction: false,
                enabled: edit => !!edit.range,
                run: async () => {
                    const {show} = await import('./ai-dialog.js');
                    if (surface.connected) show(state, surface);
                },
            }};
        },
        toolbar: Object.freeze([Object.freeze({command: 'ai', label, text: '✦', shortcut: 'ctrl+m'})]),
    });
}
