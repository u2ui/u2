import {editor} from './rte.js';
import {sourceView} from './ext/source.js';

export {sourceView} from './ext/source.js';
export {Source} from './rte.js';

// Syntax highlighting is an enhancement: the dialog wraps its text area in
// <u2-code> and works without it. This entry loads that element on first use,
// so the composable `sourceView()` stays free of any dependency.
// The element only exports its class, so it is defined here.
export const source = sourceView({highlight: () => import('../../el/code/code.js').then(({default: U2Code}) => {
    customElements.get('u2-code') || customElements.define('u2-code', U2Code);
})});

editor.add(source);
