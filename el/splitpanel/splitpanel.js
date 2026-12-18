
export default class U2Splitpanel extends HTMLElement {
    constructor() {
        super();

        this.attachShadow({mode: 'open'});
        this.shadowRoot.innerHTML = `
            <style>
            #slots {
                display: contents;
            }
            #slots > :is(:first-child, :last-child) {
                display: none;
            }
            [role=separator] {
                display:flex;
                align-items:center;
                justify-content:center;
                position:relative;
                --size: .3em;
                min-height: var(--size);
                min-width: var(--size);
                flex: 0 0 auto;
                background: currentColor;
                cursor: col-resize;
                z-index:1;
                touch-action: none;
            }
            [role=separator]::after {
                display:flex;
                justify-content:center;
                align-items:center;
                margin:-20rem;
            }
            [role=separator]:hover {
                z-index:2;
            }
            :host([vertical]) [role=separator] {
                cursor: row-resize;
            }
            </style>
            <div id=slots></div>
        `;
        this.slotsEl = this.shadowRoot.getElementById('slots');

        this.shadowRoot.addEventListener('pointerdown', event => {
            const divider = event.target;
            if (!divider.part.contains('divider')) return;
            divider.setPointerCapture(event.pointerId);
            const prev = divider.previousElementSibling.assignedNodes()[0];
            const next = divider.nextElementSibling.assignedNodes()[0];
            const vertical = this.hasAttribute('vertical');
            const size = vertical ? 'clientHeight' : 'clientWidth';

            // set flex-basis for all children
            const children = [...this.children];
            const sizes = children.map(child => child[size]);
            const total = sizes.reduce((a, b) => a + b, 0);
            requestAnimationFrame(() => {
                children.forEach((child, i) => child.style.flexBasis = `${sizes[i] / total * 100}%`);
            });

            divider.onpointermove = event => {
                const rect = prev.getBoundingClientRect();
                const offset = vertical ? event.clientY - rect.top : event.clientX - rect.left;
                const sum = prev[size] + next[size];
                const percent = parseFloat(prev.style.flexBasis) + parseFloat(next.style.flexBasis);
                const share = offset / sum * percent;
                prev.style.flexBasis = `${share.toFixed(2)}%`;
                next.style.flexBasis = `${(percent - share).toFixed(2)}%`;
            };
            //this.shadowRoot.addEventListener('pointerup', () => this.isDragging = false ); not needed?
    divider.onlostpointercapture = () => divider.onpointermove = null;
        });

        this.observer = new MutationObserver(() => this.assignChildren());
    }
    
    connectedCallback() {
        // create a slot for each child and direct that child to the slot
        this.assignChildren();
        this.observer.observe(this, {childList: true});
    }
    disconnectedCallback() {
        this.observer.disconnect();
    }
    assignChildren() {
        let html = '<div role="separator" part="divider" class="divider-0"></div>';
        [...this.children].forEach((child, index) => {
            const nr = index + 1;
            child.slot = nr;
            html += `<slot name="${nr}"></slot><div role="separator" part="divider" class="divider-${nr}"></div>`;
        });
        this.slotsEl.innerHTML = html;
    }
}

