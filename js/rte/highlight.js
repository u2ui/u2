import {highlight} from './ext/highlight.js';
import {editor} from './rte.js';

export {highlight, highlightHtml} from './ext/highlight.js';

editor.add(highlight);
