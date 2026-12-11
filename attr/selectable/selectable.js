import { SelectionManager } from './SelectionManager.js';

export default {
    connected(el, items) {
        el.role ||= 'listbox';
        el.querySelectorAll(items || ':scope > *').forEach(item => {
            item.role ||= 'option';
            item.ariaSelected ||= 'false';
        });
        const manager = new SelectionManager(el);
        return () => manager.destroy();
    },
};
