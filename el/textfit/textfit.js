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
            const w = contentBoxSize[0].inlineSize;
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
    #width = 0;
    #flips = 0;
    #lastDelta = 0;
    #lastResize = 0;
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
        document.fonts.addEventListener('loadingdone', this.schedule);
        U2Textfit.#ro.observe(this);
        this.#mo.observe(this, { characterData: true, childList: true, subtree: true });
        this.render();
    }

    disconnectedCallback() {
        removeEventListener('load', this.schedule);
        document.fonts.removeEventListener('loadingdone', this.schedule);
        U2Textfit.#ro.unobserve(this);
        this.#mo.disconnect();
    }

    schedule = () => {
        this.#raf ||= requestAnimationFrame(() => {
            this.#raf = 0;
            this.render();
        });
    };

    render() {
        this.#width = 0; // not fitted: any later width triggers a render
        const width = this.clientWidth;
        if (!width) return; // hidden or removed
        const text = this.innerText;
        const style = getComputedStyle(this);
        const read = () => ['paddingLeft', 'paddingRight', 'letterSpacing', 'wordSpacing'].map(p => parseFloat(style[p]) || 0);

        // fixed lengths stay, em lengths grow with the font: reading at 0 and 100px tells them apart
        const probe = this.animate({ fontSize: ['0px', '100px'] }, { duration: 1, fill: 'both' });
        probe.pause();
        const [l0, r0, letter0, word0] = read();
        probe.currentTime = 1;
        const [l, r, letter, word] = read();
        probe.cancel();

        c2d ??= Object.assign(document.createElement('canvas').getContext('2d'), { direction: 'ltr' });
        c2d.font = `${style.fontStyle} ${style.fontWeight} 100px ${style.fontFamily}`;
        c2d.fontVariantCaps = style.fontVariantCaps;
        const measure = (letter, word) => {
            c2d.letterSpacing = letter + 'px';
            c2d.wordSpacing = word + 'px';
            const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right } = c2d.measureText(text);
            return [left, left + right];
        };
        const [left, ink] = measure(letter - letter0, word - word0);
        const fixed = measure(letter, word)[1] - ink;
        const space = width - l0 - r0;
        const pad = l + r - l0 - r0;
        const fontSize = (space - fixed) / (ink + pad) * 100;
        if (!(ink > 0 && fontSize > 0)) return; // empty or no space

        this.#width = space - pad * fontSize / 100;
        this.#slot.style.marginLeft = left / 100 + 'em';
        this.style.setProperty('--js-font-size', fontSize + 'px');
    }
}
