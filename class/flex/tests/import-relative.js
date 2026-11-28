/* for u2/tests/core.test.js: a module that asks importCss() for a sheet by a path relative to itself */
import { importCss } from '../../../u2/utils.js';
export const load = () => importCss('./../flex.css');
