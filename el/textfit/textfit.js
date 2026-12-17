let c2d;
const sheet = new CSSStyleSheet();
sheet.replaceSync(`
:host {
    isolation: isolate;
    contain: inline-size;
    display: block;
    max-width: 100%;
}
slot {
    display: block;
}
`);

export default class U2Textfit extends HTMLElement {
    static #ro = new ResizeObserver(entries => {
        for (const { target: el, contentBoxSize } of entries) {
            const w = contentBoxSize?.[0]?.inlineSize ?? el.clientWidth;
            const d = w - el.#width;
            if (Math.abs(d) < .5) continue;
            const now = performance.now();
            el.#flips = now - el.#lastResize < 150 && d * el.#lastDelta < 0 ? el.#flips + 1 : 0;
            if (el.#flips > 3) continue; // stop oscillating feedback loops
            el.#lastResize = now;
            el.#lastDelta = d;
            el.#width = w;
            el.schedule();
        }
    });

    #raf = 0;
    #width = -1;
    #flips = 0;
    #lastDelta = 0;
    #lastResize = 0;
    #prev;
    #slot;
    #mo;

    constructor() {
        super();
        const root = this.attachShadow({ mode: 'open' });
        root.adoptedStyleSheets = [sheet];
        root.append(this.#slot = document.createElement('slot'));
        this.#mo = new MutationObserver(this.schedule);
    }

    connectedCallback() {
        if (document.readyState !== 'complete') addEventListener('load', this.schedule, { once: true });
        document.fonts?.addEventListener('loadingdone', this.schedule);
        U2Textfit.#ro.observe(this);
        this.#mo.observe(this, { characterData: true, childList: true, subtree: true });
        this.render();
    }

    disconnectedCallback() {
        removeEventListener('load', this.schedule);
        document.fonts?.removeEventListener('loadingdone', this.schedule);
        U2Textfit.#ro.unobserve(this);
        this.#mo.disconnect();
        cancelAnimationFrame(this.#raf);
        this.#width = -1;
        this.#raf = this.#flips = this.#lastDelta = 0;
        this.#prev = null;
    }

    schedule = () => {
        this.#raf ||= requestAnimationFrame(() => {
            this.#raf = 0;
            this.render();
        });
    };

    render() {
        if (!this.isConnected) return;
        const style = getComputedStyle(this);
        const clientW = this.clientWidth;
        const pad = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
        const curFs = parseFloat(style.fontSize) || 0;

        let pEm = 0;
        if (this.#prev && Math.abs(clientW - this.#prev[2]) < 1) {
            const dFs = curFs - this.#prev[0];
            const dPad = pad - this.#prev[1];
            if (Math.abs(dFs) > .5 && dPad * dFs > 0) pEm = dPad / dFs; // padding depends on em
        }
        const avail = clientW - (pad - pEm * curFs);
        if (!(avail > 0)) return;
        this.#width = Math.max(0, clientW - pad);
        this.#prev = [curFs, pad, clientW];

        c2d ??= Object.assign(document.createElement('canvas').getContext('2d'), { direction: 'ltr' });
        c2d.font = `${style.fontStyle} ${style.fontWeight} 100px ${style.fontFamily}`;
        const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right } = c2d.measureText(this.innerText);
        if (!(right + left > 0)) return;

        this.#slot.style.marginLeft = left / 100 + 'em';
        this.style.setProperty('--js-font-size', avail / ((right + left) / 100 + pEm) + 'px');
    }
}

