const sheet = new CSSStyleSheet();
sheet.replaceSync(`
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
[role=separator]:focus-visible { outline:2px solid Highlight; outline-offset:2px; z-index:2 }
:host([vertical]) [role=separator] { cursor:row-resize }
`);

export default class U2Splitpanel extends HTMLElement {
    constructor() {
        super();

        const root = this.attachShadow({ mode: 'open' });
        root.adoptedStyleSheets = [sheet];
        root.innerHTML = '<div id=slots></div>';
        this.slotsEl = root.firstElementChild;

        const isDivider = el => el.parentElement === this.slotsEl && el.tabIndex === 0;
        root.addEventListener('pointerdown', event => {
            const {target: divider, button, pointerId} = event;
            if (button || !isDivider(divider)) return;
            let resize;
            const axis = this.#vertical ? 'clientY' : 'clientX';
            divider.setPointerCapture(pointerId);
            divider.onpointermove = move => {
                if (move.pointerId !== pointerId) return;
                const delta = move[axis] - event[axis];
                if (!delta && !resize) return;
                resize ??= this.#prepare(divider);
                resize?.(delta);
            };
            //this.shadowRoot.addEventListener('pointerup', () => this.isDragging = false ); not needed?
            divider.onlostpointercapture = () => divider.onpointermove = null;
        });

        root.addEventListener('focusin', ({target}) => {
            if (isDivider(target)) this.#prepare(target, this.#extent(), true);
        });

        root.addEventListener('keydown', event => {
            const {target: divider, key, ctrlKey, altKey, metaKey, shiftKey} = event;
            if (!isDivider(divider) || altKey || metaKey) return;
            const keys = this.#vertical ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
            const jump = !ctrlKey && (key === 'Home' || key === 'End');
            if (!jump && !keys.includes(key)) return;
            event.preventDefault();
            const total = this.#extent();
            const step = ctrlKey ? 1 : total / (shiftKey ? 10 : 100);
            const resize = this.#prepare(divider, total);
            if (!resize) return;
            if (jump) resize(key === 'Home' ? -Infinity : Infinity);
            else resize(key === keys[0] ? -step : step);
        });

        this.observer = new MutationObserver(() => this.assignChildren());
    }

    get #vertical() {
        return this.hasAttribute('vertical');
    }

    #extent() {
        const css = getComputedStyle(this);
        return this.#vertical
            ? this.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom)
            : this.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    }

    #prepare(divider, total = this.#extent(), measureOnly = false) {
        const size = this.#vertical ? 'height' : 'width';
        const children = this.children;
        const measure = panel => panel.getBoundingClientRect()[size];
        const i = divider.previousElementSibling.name;
        const prev = children[i - 1], next = children[i];
        if (!prev || !next || !total) return;

        const sizes = measureOnly ? null : Array.from(children, measure);
        const start = sizes?.[i - 1] ?? measure(prev);
        const pair = start + (sizes?.[i] ?? measure(next));
        const [prevMin, prevMax] = limits(prev, size, total);
        const [nextMin, nextMax] = limits(next, size, total);
        const min = Math.max(prevMin, pair - nextMax);
        const max = Math.min(prevMax, pair - nextMin);

        const percent = value => value / total * 100;
        divider.ariaValueMin = Math.round(percent(min));
        divider.ariaValueMax = Math.round(percent(max));
        divider.ariaValueNow = Math.round(percent(start));
        if (measureOnly) return;

        const rtl = !this.#vertical && getComputedStyle(this).direction === 'rtl';
        const sibling = next.assignedSlot.nextElementSibling;
        // set flex-basis for all children
        sizes.forEach((value, i) => children[i].style.flexBasis = percent(value) + '%');
        return delta => {
            if (rtl && Number.isFinite(delta)) delta = -delta;
            const value = Math.max(min, Math.min(max, start + delta));
            prev.style.flexBasis = percent(value) + '%';
            next.style.flexBasis = percent(pair - value) + '%';
            divider.ariaValueNow = Math.round(percent(value));
            if (sibling.tabIndex === 0) sibling.ariaValueNow = Math.round(percent(pair - value));
        };
    }

    connectedCallback() {
        // create a slot for each child and direct that child to the slot
        this.assignChildren();
        this.observer.observe(this, {childList: true, attributes: true, attributeFilter: ['vertical']});
    }
    disconnectedCallback() {
        this.observer.disconnect();
    }
    assignChildren() {
        const divider = nr => `<div role=separator part=divider class=divider-${nr}></div>`;
        let html = divider(0);
        let nr = 0;
        for (const panel of this.children) {
            panel.slot = ++nr;
            html += `<slot name=${nr}></slot>` + divider(nr);
        }
        this.slotsEl.innerHTML = html;
        for (const panel of this.children) {
            const divider = panel.assignedSlot.nextElementSibling;
            if (!divider.nextElementSibling) continue;
            divider.tabIndex = 0;
            divider.ariaOrientation = this.#vertical ? 'horizontal' : 'vertical';
            divider.ariaLabel = panel.ariaLabel;
        }
        requestAnimationFrame(() => {
            if (!this.isConnected) return;
            const total = this.#extent();
            if (!total) return;
            const size = this.#vertical ? 'height' : 'width';
            for (const panel of this.children) {
                const divider = panel.assignedSlot?.nextElementSibling;
                if (divider?.tabIndex !== 0) continue;
                divider.ariaValueNow = Math.round(panel.getBoundingClientRect()[size] / total * 100);
            }
        });
    }
}

function limits(panel, size, total) {
    const css = getComputedStyle(panel);
    const sides = size === 'height' ? ['Top', 'Bottom'] : ['Left', 'Right'];
    const edges = sides.reduce((sum, side) =>
        sum + parseFloat(css['padding' + side]) + parseFloat(css['border' + side + 'Width']), 0);
    const limit = (value, fallback) => {
        if (value === 'auto' || value === 'none') return fallback;
        if (value.endsWith('px')) return parseFloat(value);
        if (value.endsWith('%')) return parseFloat(value) * total / 100;

        // Only CSS math and intrinsic sizes need a layout measurement.
        const {scrollLeft, scrollTop} = panel;
        const style = panel.getAttribute('style');
        panel.style.flex = fallback ? '0 0 100%' : '0 0 0%';
        const result = panel.getBoundingClientRect()[size];
        if (style === null) panel.removeAttribute('style');
        else panel.setAttribute('style', style);
        panel.scrollTo({left: scrollLeft, top: scrollTop, behavior: 'instant'});
        return result;
    };
    const min = Math.max(edges, limit(css['min-' + size], 0));
    const max = Math.max(min, limit(css['max-' + size], total));
    return [min, max];
}
