import {editor} from './rte.js';
import {link} from './ext/link.js';

export {link, linkEditor} from './ext/link.js';
export {linkHtml} from './rte.js';
export {valueMark} from './rte.js';

editor.add(link);
