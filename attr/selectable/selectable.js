import { SelectionManager } from './SelectionManager.js';
import { SelectorObserver } from '../../js/SelectorObserver/SelectorObserver.js';


const managers = new WeakMap();

function create(el) {
    el.role ||= 'listbox';
    el.querySelectorAll(el.getAttribute('u2-selectable') || ':scope > *').forEach(item => {
        item.role ||= 'option';
        item.ariaSelected ||= 'false';
    });
    const manager = new SelectionManager(el);
    managers.set(el, manager);
    return manager;
}

function destroy(el) {
    managers.get(el)?.destroy();
    managers.delete(el);
}

function init(el) {
    return managers.get(el) ?? create(el);
}

new SelectorObserver({ on: init, off: destroy }).observe('[u2-selectable]');
