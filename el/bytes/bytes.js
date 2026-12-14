
export default class U2Bytes extends HTMLElement {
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
        let value = this.value;
        if (value === null) return this.outEl.innerHTML = '-';
        if (isNaN(value)) {
            console.warn('Invalid number', value, this);
            this.outEl.innerHTML = 'NaN';
            return;
        }

        const digits = this.getAttribute('digits') || 3;
        const locales = localesFromElement(this);
        let formatter;
        try {
            formatter = new Intl.NumberFormat(locales, {
                minimumFractionDigits: 0,
                maximumFractionDigits: 1,
                maximumSignificantDigits: digits,
            });
        } catch (e) { // invalid digits: without them instead of nothing, as u2-number does
            console.warn('u2-bytes:', e.message, this);
            formatter = new Intl.NumberFormat(locales, { maximumFractionDigits: 1 });
        }

        const {number, compact, unit, space} = convertBytes(value, {binary: false, locale: locales[0]});
        let html = formatter.formatToParts(number).map(part => `<span part="${part.type}">${part.value}</span>`).join('');
        if (space !== '') html += `<span part="literal">${space}</span>`;
        html += `<span part="compact">${compact}</span>`;
        html += `<span part="unit">${unit}</span>`;

        this.outEl.innerHTML = html;
    }
    static observedAttributes = ['digits','value','lang'];

    attributeChangedCallback(name, oldVal, newVal) {
        if (oldVal === newVal) return;
        this.render();
    }
    set value(val) {
        this.setAttribute('value', val);
    }
    get value() {
        const value = (this.getAttribute('value') ?? this.textContent).trim();
        return value === '' ? null : parseFloat(value);
    }
}



function localesFromElement(el) {
    let langEl = el.closest('[lang]')||document.documentElement;
    const locale = langEl.lang || navigator.language;
    return [locale, ...navigator.languages];
}

function convertBytes(bytes, options) {
    const { binary = false } = options;

    const lang = (options.locale || 'en').substring(0, 2);
    
    const base = binary ? 1024 : 1000;
    let compact = binary ?  ["", "Ki", "Mi", "Gi", "Ti", "Pi", "Ei", "Zi", "Yi"] : ["", "k", "M", "G", "T", "P", "E", "Z", "Y"];
    // kyrillisch
    if (lang === 'ru' || lang === 'uk' || lang === 'be') {
        compact = binary ? ["", "Ки", "Ми", "Ги", "Ти", "Пи", "Эи", "Зи", "Йи"] : ["", "к", "М", "Г", "Т", "П", "Э", "З", "Й"];
    }

    let i = bytes === 0 ? 0 : Math.floor(Math.log(Math.abs(bytes)) / Math.log(base));
    i = Math.min(Math.max(0, i), compact.length - 1);

    let unit = 'B';
    if (i === 0) unit = lang === 'de' ? 'Byte' : 'byte';
    if (lang === 'fr') unit = 'o';
    if (lang === 'ru') unit = 'б';
    
    const space = lang === 'fr' ? '\u202f' : (lang === 'ja' || lang === 'zh') ? '' : '\u00A0'; // nbsp
  
    return {
        number: bytes / base ** i,
        space,
        compact: compact[i],
        unit,
    };
}
