// todo: shadowrootreferencetarget

import U2Element from '../../u2/Element.js';

const template = document.createElement('label');
template.innerHTML = '<slot part=label></slot><slot part=input></slot>';

const sheet = new CSSStyleSheet();
sheet.replaceSync(`
:host {
    margin-block:.5rem;
    white-space:nowrap;
}
#container { /* out-specify responsive.css, which useEl now adopts */
    display: grid;
    align-items:baseline;
    grid-template-columns: auto 1fr;
    gap:.5rem 1rem;

    label { display: contents; }
    label.-choice > slot { align-self:center; }
    slot[part=label] { display:block; }
    slot[part=input] {
        display:flex;
        &::slotted(*) { flex:1 0 auto; }
    }
    &:state(forceTop) {
        text-align:left;
        grid-template-columns: 1fr;
        label { display: block; min-width: 0; }
        [part=label] { text-align: start !important; }
        &::slotted(*) { flex:1 1 auto; }
    }
}
`);

export default class U2Fields extends U2Element {
    constructor() {
        super();
        const root = this.attachShadow({ mode: 'open', slotAssignment: 'manual' });
        root.adoptedStyleSheets = [sheet];
        this.useEl('responsive');
        root.innerHTML = '<u2-responsive strategies="forceTop" id=container></u2-responsive>';
        this.container = root.firstElementChild;
        this.container.addEventListener('click', event => {
            if (event.defaultPrevented) return;
            const path = event.composedPath();
            const label = path.find(el => el.parentElement === this.container);
            if (!label || (event.target !== label && !path.includes(label.firstElementChild))) return;
            if (event.target.closest('a[href], button, input, select, textarea, label[for], [contenteditable]')) return;
            const input = label.lastElementChild.assignedElements()[0];
            if (!input || input.matches(':disabled')) return;
            input.focus();
            input.click();
        });
        this.observer = new MutationObserver(records => {
            // Ignore accessible names written by processChildren itself.
            if (records.every(({attributeName, target}) =>
                attributeName === 'aria-label' && this.#names.get(target) === target.getAttribute(attributeName)
            )) return;
            this.processChildren();
        });
    }

    connectedCallback() {
        // the observer listens to all child nodes of the component
        this.observer.observe(this, {
            childList: true, characterData: true, subtree: true,
            attributeFilter: ['type', 'name', 'title', 'aria-label', 'aria-labelledby']
        });
        this.processChildren();
    }

    #names = new Map();

    disconnectedCallback() {
        this.observer.disconnect();
        this.#clearNames();
    }

    #clearNames(names = this.#names) {
        for (const [input, name] of names) {
            if (input.getAttribute('aria-label') === name) input.removeAttribute('aria-label');
        }
        names.clear();
    }

    processChildren() {
        const rows = [...this.container.children];
        const previous = this.#names;
        this.#names = new Map();
        let index = 0;
        let content = [];
        for (const node of [...this.childNodes]) {
            if (node.nodeType === Node.COMMENT_NODE) continue;
            if (node.nodeType === Node.TEXT_NODE && !node.data.trim()) continue;

            const isField = node.nodeType === Node.ELEMENT_NODE && node.tagName !== 'LABEL' &&
                (node.form !== undefined || node.hasAttribute('name'));
            if (!isField) {
                content.push(node);
                continue;
            }

            const label = rows[index++] ?? this.container.appendChild(template.cloneNode(true));
            label.classList.toggle('-choice', node.matches('input:is([type=checkbox], [type=radio])'));
            const slot = label.firstElementChild;
            const aria = node.getAttribute('aria-label');
            const generated = previous.get(node) === aria;
            const text = content.length ? '' :
                (generated ? null : aria) ?? node.getAttribute('title') ??
                node.getAttribute('name') ?? node.getAttribute('type') ?? '';
            if (slot.textContent !== text) slot.textContent = text;
            slot.assign(...content);
            // node.ariaLabelledByElements = [label]; // not working... why?
            // The light DOM cannot reference the label inside the shadow root.
            if (node.matches('input:not([type=hidden]), select, textarea') &&
                (generated || aria === null) && !node.hasAttribute('aria-labelledby') &&
                !node.ariaLabelledByElements?.length && !node.labels?.length) {
                const name = content.length ? content.map(n => n.textContent).join('').trim() : text;
                if (name) {
                    previous.delete(node);
                    this.#names.set(node, name);
                    if (name !== aria) node.setAttribute('aria-label', name);
                }
            }
            content = [];
            label.lastElementChild.assign(node);
        }
        this.#clearNames(previous);
        while (index < rows.length) rows[index++].remove();
    }

    get values() {
        const result = {};
        for (const input of this.querySelectorAll('[name]')) {
            const name = input.name;
            if (!name || input.form === undefined || input.disabled) continue;
            const type = input.type;
            if (type === 'radio' && !input.checked) continue;
            if (type === 'checkbox') result[name] = input.checked;
            else if (type === 'file') result[name] = input.files;
            else if (input.tagName === 'SELECT' && input.multiple) result[name] = [...input.selectedOptions].map(opt => opt.value);
            else result[name] = input.value;
        }
        return result;
    }
}
