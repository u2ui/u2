export default class U2Splitpanel extends HTMLElement {
    constructor() {
        super();

        const root = this.attachShadow({ mode: 'open' });
        root.innerHTML = `
        <style>
        #slots { display:contents }
        #slots > :is(:first-child, :last-child) { display:none }
        [role=separator], [role=separator]::after {
            display:flex;
            align-items:center;
            justify-content:center;
        }
        [role=separator] {
            position:relative;
            --size:.3em;
            min-height:var(--size);
            min-width:var(--size);
            flex:none;
            background:currentColor;
            cursor:col-resize;
            z-index:1;
            touch-action:none;
        }
        [role=separator]::after { margin:-20rem }
        [role=separator]:hover { z-index:2 }
        :host([vertical]) [role=separator] { cursor:row-resize }
        </style>
        <div id=slots></div>
        `;
        this.slotsEl = root.getElementById('slots');

        root.addEventListener('pointerdown', event => {
            const divider = event.target;
            if (event.button || !divider.part.contains('divider')) return;
            const vertical = this.hasAttribute('vertical');
            const axis = vertical ? 'clientY' : 'clientX';
            const size = vertical ? 'height' : 'width';
            const children = [...this.children];
            const measure = panel => panel.getBoundingClientRect()[size];
            const sizes = children.map(measure);
            const css = getComputedStyle(this);
            const rtl = !vertical && css.direction === 'rtl';
            const sides = vertical ? ['Top', 'Bottom'] : ['Left', 'Right'];
            const total = sides.reduce((space, side) => space - parseFloat(css['padding' + side]),
                vertical ? this.clientHeight : this.clientWidth);
            const i = Number(divider.previousElementSibling?.name);
            const prev = children[i - 1], next = children[i];
            if (!prev || !next || !total) return;

            const pair = sizes[i - 1] + sizes[i];
            // Let CSS resolve both limits, including percentages, calc(), padding and borders.
            const panels = [prev, next];
            const styles = panels.map(panel => panel.style.cssText);
            prev.style.flex = next.style.flex = '0 0 0%';
            const prevMin = measure(prev), nextMin = measure(next);
            prev.style.flex = next.style.flex = '0 0 100%';
            const min = Math.max(prevMin, pair - measure(next));
            const max = Math.min(pair - nextMin, measure(prev));
            panels.forEach((panel, i) => panel.style.cssText = styles[i]);

            const basis = value => `${value / total * 100}%`;
            const start = event[axis];
            divider.setPointerCapture(event.pointerId);

            // set flex-basis for all children
            children.forEach((child, i) => child.style.flexBasis = basis(sizes[i]));
            divider.onpointermove = move => {
                if (move.pointerId !== event.pointerId) return;
                const delta = rtl ? start - move[axis] : move[axis] - start;
                const value = Math.max(min, Math.min(max, sizes[i - 1] + delta));
                prev.style.flexBasis = basis(value);
                next.style.flexBasis = basis(pair - value);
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
        const divider = nr => `<div role="separator" part="divider" class="divider-${nr}"></div>`;
        let html = divider(0);
        [...this.children].forEach((child, index) => {
            const nr = index + 1;
            child.slot = nr;
            html += `<slot name="${nr}"></slot>` + divider(nr);
        });
        this.slotsEl.innerHTML = html;
    }
}
