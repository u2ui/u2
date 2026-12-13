import { useAttr } from '../../u2/Element.js';

export default class U2Menubutton extends HTMLElement {
    connectedCallback() {
        useAttr(this, 'focusgroup');
        this.#setup() || setTimeout(() => this.#setup()); // children still being parsed: once more after them
    }
    #setup() {
        if (this.menu) return true; // listeners live on the element itself, so setup runs once, not per reconnect
        const menu = this.querySelector(':scope > menu');
        if (!menu) return; // nothing to open (yet): try again on the next connect

        menu.setAttribute('u2-focusgroup', '');
        menu.popover = 'auto';

        let button = this.querySelector(':scope > button');
        if (!button) {
            button = document.createElement('button');
            button.textContent = '⋮'; // other variants: '⯆', '⯈', '⯇', '⠇'
            this.prepend(button);
        }

        button.type = 'button';
        button.ariaHasPopup = 'menu';
        button.popoverTargetElement = menu; // the invoker: a click on it toggles, and it is not "outside" for light dismiss
        button.addEventListener('keydown', e => { // keyup?
            const at = { ArrowDown: 0, ArrowUp: -1 }[e.key]; // the first or the last focusable
            if (at === undefined) return;
            this.open();
            [...menu.querySelectorAll(':where(button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])):not([disabled],[hidden])')].at(at)?.focus();
            e.preventDefault();
        });
        menu.addEventListener('toggle', e => button.ariaExpanded = e.newState === 'open'); // popovertarget implies it: drop once all screen readers read that
        this.addEventListener('focusout', e => !this.contains(e.relatedTarget) && this.close()); // popovers do not close on focus loss

        const openby = v => this.getAttribute('openby')?.split(' ').includes(v);
        let hover = 0; // the open timer while hovered
        this.addEventListener('pointerenter', e => {
            if (e.pointerType === 'touch' || !openby('hover')) return; // fingers do not hover: a tap stays a click
            hover = setTimeout(() => this.open(), 140);
        });
        this.addEventListener('pointerleave', () => {
            if (!hover) return;
            clearTimeout(hover);
            hover = 0;
            this.contains(document.activeElement) || this.close(); // keyboard focus inside keeps it open
        });
        this.addEventListener('focusin', () => openby('focus') && this.open());
        button.addEventListener('click', e => (hover || openby('focus')) && menu.matches(':popover-open') && e.preventDefault()); // open while hovered or focused: a click only opens, never toggles it closed

        this.menu = menu;
        this.button = button;
        return true;
    }
    open() { this.menu?.showPopover({ source: this.button }); } // the source anchors it, as a click on the button does
    close() { this.menu?.hidePopover(); }
    toggle() { this.menu?.togglePopover({ source: this.button }); }
}
