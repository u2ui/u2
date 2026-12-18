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
        this.slotsEl = document.createElement('div');
        this.slotsEl.id = 'slots';
        root.append(this.slotsEl);

        const isDivider = el => el.parentElement === this.slotsEl && el.tabIndex === 0;
        root.addEventListener('pointerdown', event => {
            const divider = event.target;
            if (event.button || !isDivider(divider)) return;
            let resize;
            const axis = this.#vertical ? 'clientY' : 'clientX';
            divider.setPointerCapture(event.pointerId);
            divider.onpointermove = move => {
                if (move.pointerId !== event.pointerId) return;
                const delta = move[axis] - event[axis];
                if (!delta && !resize) return;
                resize ??= this.#prepare(divider);
                resize?.(delta);
            };
            //this.shadowRoot.addEventListener('pointerup', () => this.isDragging = false ); not needed?
            divider.onlostpointercapture = () => divider.onpointermove = null;
        });

        root.addEventListener('focusin', ({target}) => {
            if (isDivider(target) && target.matches(':focus-visible')) this.#range(target);
        });

        root.addEventListener('keydown', event => {
            const divider = event.target;
            if (!isDivider(divider) || event.altKey || event.metaKey) return;
            const keys = this.#vertical ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
            const jump = !event.ctrlKey && (event.key === 'Home' || event.key === 'End');
            if (!jump && !keys.includes(event.key)) return;
            event.preventDefault();
            const total = this.#extent();
            const step = event.ctrlKey ? 1 : total / (event.shiftKey ? 10 : 100);
            const resize = this.#prepare(divider, total);
            if (!resize) return;
            if (event.key === 'Home') resize(-Infinity);
            else if (event.key === 'End') resize(Infinity);
            else resize(event.key === keys[0] ? -step : step);
        });

        this.observer = new MutationObserver(() => this.assignChildren());
    }

    get #vertical() {
        return this.hasAttribute('vertical');
    }

    get #size() {
        return this.#vertical ? 'height' : 'width';
    }

    #extent() {
        const css = getComputedStyle(this);
        return this.#vertical
            ? this.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom)
            : this.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    }

    #range(divider, total = this.#extent(), sizes) {
        const size = this.#size;
        const i = Number(divider.previousElementSibling?.name);
        const prev = this.children[i - 1], next = this.children[i];
        if (!prev || !next || !total) return;

        const start = sizes?.[i - 1] ?? prev.getBoundingClientRect()[size];
        const pair = start + (sizes?.[i] ?? next.getBoundingClientRect()[size]);
        const [prevMin, prevMax] = limits(prev, size, total);
        const [nextMin, nextMax] = limits(next, size, total);
        const min = Math.max(prevMin, pair - nextMax);
        const max = Math.min(prevMax, pair - nextMin);

        const percent = value => value / total * 100;
        divider.ariaValueMin = Math.round(percent(min));
        divider.ariaValueMax = Math.round(percent(max));
        divider.ariaValueNow = Math.round(percent(start));
        return {prev, next, min, max, start, pair, percent};
    }

    #prepare(divider, total = this.#extent()) {
        const size = this.#size;
        const sizes = Array.from(this.children, panel => panel.getBoundingClientRect()[size]);
        const range = this.#range(divider, total, sizes);
        if (!range) return;
        const {prev, next, min, max, start, pair, percent} = range;
        const rtl = !this.#vertical && getComputedStyle(this).direction === 'rtl';
        // set flex-basis for all children
        sizes.forEach((value, i) => this.children[i].style.flexBasis = percent(value) + '%');
        return delta => {
            if (rtl && Number.isFinite(delta)) delta = -delta;
            const value = Math.max(min, Math.min(max, start + delta));
            prev.style.flexBasis = percent(value) + '%';
            next.style.flexBasis = percent(pair - value) + '%';
            divider.ariaValueNow = Math.round(percent(value));
        };
    }

    #observedExtent;
    #sizes = new ResizeObserver(entries => {
        const size = this.#size;
        const host = entries.find(entry => entry.target === this);
        if (host) this.#observedExtent = host.contentRect[size];
        const total = this.#observedExtent;
        if (!total) return;

        const update = (panel, value) => {
            const divider = panel.assignedSlot?.nextElementSibling;
            if (divider?.tabIndex === 0) divider.ariaValueNow = Math.round(value / total * 100);
        };
        if (host) {
            // Fixed-size panels also change their percentage when the container resizes.
            const focused = this.shadowRoot.activeElement;
            if (focused) this.#range(focused, total);
            for (const panel of this.children) update(panel, panel.getBoundingClientRect()[size]);
            return;
        }
        for (const {target, borderBoxSize} of entries) {
            const horizontal = getComputedStyle(target).writingMode === 'horizontal-tb';
            const box = borderBoxSize[0];
            update(target, horizontal === (size === 'width') ? box.inlineSize : box.blockSize);
        }
    });

    connectedCallback() {
        // create a slot for each child and direct that child to the slot
        this.assignChildren();
        this.observer.observe(this, {childList: true, attributes: true, attributeFilter: ['vertical']});
    }
    disconnectedCallback() {
        this.observer.disconnect();
        this.#sizes.disconnect();
    }
    assignChildren() {
        const separator = '<div role="separator" part="divider"></div>';
        this.slotsEl.innerHTML = separator + ('<slot></slot>' + separator).repeat(this.children.length);
        this.#sizes.disconnect();
        this.#observedExtent = 0;
        this.#sizes.observe(this);
        let divider = this.slotsEl.firstElementChild;
        divider.className = 'divider-0';
        let nr = 0;
        for (const panel of this.children) {
            this.#sizes.observe(panel, {box: 'border-box'});
            const slot = divider.nextElementSibling;
            nr++;
            slot.name = nr;
            panel.slot = nr;
            divider = slot.nextElementSibling;
            divider.className = 'divider-' + nr;
            if (!divider.nextElementSibling) continue;
            divider.tabIndex = 0;
            divider.ariaOrientation = this.#vertical ? 'horizontal' : 'vertical';
            divider.ariaLabel = panel.ariaLabel;
        }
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
