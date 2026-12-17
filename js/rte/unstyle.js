import {editor} from './rte.js';
import {unstyle} from './ext/unstyle.js';

export {unstyle, unstyles} from './ext/unstyle.js';
export {Unstyle, defaultUnstyle, defaultUnstyleLevels, unstyleCommand} from './rte.js';

editor.add(unstyle);
