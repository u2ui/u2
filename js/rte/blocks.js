import {editor} from './rte.js';
import {blocks} from './ext/blocks.js';

export {blocks, blockStyles, defaultBlockStyles} from './ext/blocks.js';
export {BlockStyles} from './rte.js';

editor.add(blocks);
