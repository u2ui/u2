
export default class U2Number extends HTMLElement {
    constructor() {
        super();
        this.attachShadow({mode: 'open'});
        this.outEl = this.shadowRoot;
        this.observer = new MutationObserver(() => this.render());
    }
    connectedCallback() {
        this.render();
        this.observer.observe(this, {childList: true, characterData: true, subtree: true}); // characterData of the text node needs subtree
    }
    disconnectedCallback() {
        this.observer.disconnect();
    }
    render() {
        let value = (this.getAttribute('value') ?? this.innerHTML).trim();
        if (value==='') return this.outEl.innerHTML = '-';
        value = parseFloat(value);

        const digits = this.getAttribute('digits') ?? undefined;
        const unit = this.getAttribute('unit') ?? undefined;
        const currency = this.getAttribute('currency') ?? undefined;
        const percent = this.hasAttribute('percent');

        const options = {
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
            unit,
            currency,
        };
        if (unit) options.style = 'unit';
        if (currency) options.style = 'currency';
        if (percent) options.style = 'percent';

        const locales = localesFromElement(this);
        let formatter;
        try { formatter = new Intl.NumberFormat(locales, options); }
        catch (e) { // invalid unit, currency or digits: the plain number instead of nothing
            console.warn('u2-number:', e.message, this);
            formatter = new Intl.NumberFormat(locales);
        }

        this.outEl.innerHTML = formatter.formatToParts(value).map(p => `<span part="${p.type}">${p.value}</span>`).join('');
    }
    static observedAttributes = ['value', 'lang', 'digits', 'unit', 'currency', 'percent'];

    attributeChangedCallback(name, oldVal, newVal) {
        if (oldVal === newVal) return;
        this.render();
    }
    set value(val) {
        this.setAttribute('value', val);
    }
    get value() {
        return this.getAttribute('value');
    }
}


function localesFromElement(el) {
    const langEl = el.closest('[lang]')||document.documentElement;
    const locale = langEl.lang || navigator.language;
    return [locale, ...navigator.languages];
}
