const sheet = new CSSStyleSheet();
sheet.replaceSync(`
#slots { display:contents }
#slots > :is(:first-child, :last-child) { display:none }
[role=separator] {
    &, &::after {
        display:flex;
        align-items:center;
        justify-content:center;
    }
    &::after { margin:-20rem }
    position:relative;
    --size:.3em;
    min-height:var(--size);
    min-width:var(--size);
    flex:none;
    background:currentColor;
    cursor:col-resize;
    z-index:1;
    touch-action:none;
    &:hover, &:focus-visible { z-index:2 }
    &:focus-visible { outline:2px solid Highlight; outline-offset:2px }
}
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
            if (isDivider(target)) this.#prepare(target);
        });

        root.addEventListener('keydown', event => {
            const {target: divider, key, ctrlKey, altKey, metaKey, shiftKey} = event;
            if (!isDivider(divider) || altKey || metaKey) return;
            const back = this.#vertical ? 'ArrowUp' : 'ArrowLeft';
            const forward = this.#vertical ? 'ArrowDown' : 'ArrowRight';
            const jump = !ctrlKey && (key === 'Home' || key === 'End');
            if (!jump && key !== back && key !== forward) return;

            event.preventDefault();
            const total = this.#extent();
            const step = ctrlKey ? 1 : total / (shiftKey ? 10 : 100);
            const resize = this.#prepare(divider, total);
            if (!resize) return;
            if (jump) resize(key === 'Home' ? -Infinity : Infinity);
            else resize(key === back ? -step : step);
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

    /** Updates the divider's ARIA range and returns a function that moves it by a delta in px. */
    #prepare(divider, total = this.#extent()) {
        const size = this.#vertical ? 'height' : 'width';
        const children = this.children;
        const i = divider.previousElementSibling.name;
        const prev = children[i - 1], next = children[i];
        if (!prev || !next || !total) return;

        let sizes = Array.from(children, panel => panel.getBoundingClientRect()[size]);
        const start = sizes[i - 1];
        const pair = start + sizes[i];
        const [prevMin, prevMax] = limits(prev, size, total);
        const [nextMin, nextMax] = limits(next, size, total);
        const min = Math.max(prevMin, pair - nextMax);
        const max = Math.min(prevMax, pair - nextMin);

        const percent = value => Math.round(value / total * 100);
        divider.ariaValueMin = percent(min);
        divider.ariaValueMax = percent(max);
        divider.ariaValueNow = percent(start);

        const rtl = size === 'width' && getComputedStyle(this).direction === 'rtl';
        const sibling = next.assignedSlot.nextElementSibling;
        const basis = value => value / total * 100 + '%';
        return delta => {
            if (rtl && Number.isFinite(delta)) delta = -delta;
            const value = Math.max(min, Math.min(max, start + delta));
            // set flex-basis for all children
            if (sizes) {
                sizes.forEach((extent, index) => {
                    const panel = children[index];
                    if (panel !== prev && panel !== next) panel.style.flexBasis = basis(extent);
                });
                sizes = null;
            }
            prev.style.flexBasis = basis(value);
            next.style.flexBasis = basis(pair - value);
            divider.ariaValueNow = percent(value);
            if (sibling.tabIndex === 0) sibling.ariaValueNow = percent(pair - value);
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
            const total = this.#extent();
            if (!total) return; // hidden or disconnected
            const size = this.#vertical ? 'height' : 'width';
            for (const panel of this.children) {
                const divider = panel.assignedSlot?.nextElementSibling;
                if (divider) divider.ariaValueNow = Math.round(panel.getBoundingClientRect()[size] / total * 100);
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
