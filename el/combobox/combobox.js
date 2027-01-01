import { ComboboxControl } from './ComboboxControl.js';

export default class U2Combobox extends HTMLElement {
    #control; #native; #source = null; #waiting;

    connectedCallback() {
        if (this.#setup()) return;
        // the children may still be parsed
        this.#waiting = new AbortController();
        const late = () => this.isConnected && !this.#control && this.#setup(true);
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', late, { once: true, signal: this.#waiting.signal });
        else setTimeout(late);
    }
    disconnectedCallback() {
        this.#waiting?.abort();
        this.#control?.destroy(); // moved: set up again, maybe in another root
        this.#control = null;
    }

    #setup(create) {
        let native = this.querySelector(':scope > :is(input, select)');
        if (!native && create) {
            native = document.createElement('input');
            for (const name of ['name', 'value', 'list', 'placeholder', 'required']) {
                if (this.hasAttribute(name)) native.setAttribute(name, this.getAttribute(name));
            }
            this.prepend(native);
        }
        if (!native) return false;
        this.#native = native;
        this.#control = new ComboboxControl(this, native);
        this.#control.source = this.#source;
        return true;
    }

    /** The value of the native field. */
    get value() { return this.#native?.value ?? this.getAttribute('value') ?? ''; }
    set value(value) {
        if (this.#control) this.#control.values = [value];
        else if (this.#native) this.#native.value = value;
        else this.setAttribute('value', value);
    }

    /** All values, for a <select multiple>; an array of strings. */
    get values() { return this.#control?.values ?? []; }
    set values(values) { if (this.#control) this.#control.values = values; }

    /** As a native field has it: the form it belongs to, or null. */
    get form() { return this.#native?.form ?? null; }

    focus(options) { this.#control?.field.focus(options); }

    /** A search of your own: (query, { signal }) => items, or a promise of them. */
    get source() { return this.#source; }
    set source(source) {
        this.#source = source;
        if (this.#control) this.#control.source = source;
    }

    open() { this.#control?.field.focus(); this.#control?.open(); }
    close() { this.#control?.close(); }
    /** After a script changed the selection of the native select, which nothing reports. */
    sync() { this.#control?.sync(); }
}
