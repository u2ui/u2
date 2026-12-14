export default class U2Counter extends HTMLElement {
    constructor() {
        super();

        this._start = 0;
        const content = this.innerHTML.replaceAll("'",'').trim();
        this._end = Number(content);
        this._minDigits = (content.split('.')[1] ?? '').length; // as with the value attribute: 1234.5 keeps its decimal

        this.animatedValue = 0;

        this._observer = new IntersectionObserver((entries)=>{
            if (entries[0].isIntersecting) {
                this._animate(this._start, this._end);
                if (this.hasAttribute('once')) this._observer.disconnect();
            } else {
                this._reset();
            }
        });
    }
    static observedAttributes = ['value', 'from', 'no-grouping', 'once'];
    attributeChangedCallback(name, oldValue, newValue) {
        if (name === 'value') this.value = newValue;
        if (name === 'from') this._start = parseFloat(newValue) || 0;
        if (name === 'no-grouping') this.noGrouping = newValue!==null;
    }
    set value(value){
        value = String(value).trim();
        const [, digits = ''] = value.split('.');
        this._minDigits = digits.length;

        this._end = Number(value) || 0; // missing or invalid: 0, not NaN
        // todo: recalculate finalWidth
        this._animate(this.animatedValue, this._end);
    }

    connectedCallback() {
        // measure final-width
        this.innerHTML = format(this, this._end);
        const style = getComputedStyle(this);
        const vertical = style.writingMode.includes('vertical');
        const inlineSizePx = vertical ? this.offsetHeight : this.offsetWidth;
        const fontSizePx = parseFloat(style.fontSize);
        const em = inlineSizePx / fontSizePx;
        this.style.setProperty('--js-final-inline-size', em+'em');

        this._reset();
        this._observer.observe(this);
    }
    disconnectedCallback() {
        this._observer.disconnect();
        this._stop();
    }
    _animate(from, to) {
        const duration = 2000;
        let diff = to - from;
        this._stop();
        this.animatedValue = from;
        let start = performance.now();
        const step = () => { // one step per frame, not more often than painted
            let now = performance.now();
            let progress = Math.min((now - start) / duration, 1);
            this.animatedValue = from + diff * easeOutCubic(progress);
            if (progress >= 1) this.animatedValue = to;
            else this._frame = requestAnimationFrame(step);
            this._draw()
        };
        this._frame = requestAnimationFrame(step);
    }
    _stop() {
        cancelAnimationFrame(this._frame);
    }
    _reset() {
        this._stop();
        this.animatedValue = this._end;
        this._draw();
    }
    _draw(){
        requestAnimationFrame(()=> this.innerHTML = format(this, this.animatedValue) );
    }
}

// https://easings.net/de
function easeOutCubic(x) {
    return 1 - (1 - x) ** 3;
}

const formatters = new Map(); // creating a formatter per frame is expensive
function format(el, val){
    const digits = el._minDigits || 0;
    const lang = el.closest('[lang]')?.lang || undefined; // as u2-number: the language of the element
    const key = lang + digits + (el.noGrouping ? '-' : '+');
    let f = formatters.get(key);
    if (!f) formatters.set(key, f = new Intl.NumberFormat(lang, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        useGrouping: !el.noGrouping
    }));
    return f.format(val);
}

