import U2Element from '../../u2/Element.js';

const style = `
:host {
    --u2-ico-dir: var(--u2-ico-dir-material);
    --color-inactive:#ccc;
    display:inline-block;
    gap:.2em;
}
#stars {
    display:flex;
    gap:inherit;
    & > * {
        color:var(--color-inactive);
        transition:.2s;
        cursor:pointer;
        transform-origin:50% 50%;
        display:block;
        --size:1.2em;
    }
    & > .active, & > .preview { color:inherit; }
    & > :is(:hover,:focus) { transform:scale(1.2); outline:none; }
}
`;

export default class U2Rating extends U2Element {
    static formAssociated = true;
    #value = null;
    constructor() {
        super();

        this.attachShadow({mode: 'open'});
        this.useEl('ico');
        this.shadowRoot.innerHTML = `
            <style>${style}</style>
            <div id=stars></div>
            <slot></slot>
        `;
        this.starsEl = this.shadowRoot.getElementById('stars');
        this._internals = this.attachInternals();
        this._internals.role = 'slider';        

        this.starsEl.addEventListener('mouseenter', ({target})=>{
            if (!target.matches('#stars > *')) return;
            const stars = this.#stars();
            const value = stars.indexOf(target) + 1;
            stars.forEach((star, i)=>{
                star.classList.toggle('preview', i < value);
                star.classList.remove('active');
            });
        },true);
        this.starsEl.addEventListener('mouseleave', ()=>{
            this.#stars().forEach((star, i)=>{
                star.classList.remove('preview');
                star.classList.toggle('active', i < this.value);
            });
        });
        this.shadowRoot.addEventListener('click', ({target})=>{
            const item = target.closest('#stars > *');
            if (!item) return;
            this.value = this.#stars().indexOf(item) + 1;
        });
        this.addEventListener('keydown', (e)=>{
            const current = this.value || 0; // no start value: NaN
            const value = e.key === 'ArrowRight' ? Math.min(current + 1, this.starsEl.children.length)
                : e.key === 'ArrowLeft' ? Math.max(current - 1, 1)
                : null;
            if (value == null) return;
            e.preventDefault(); // the key is taken: no scrolling
            this.#stars().forEach(star => star.classList.remove('preview'));
            this.value = value;
        });

    }
    #stars() {
        return [...this.starsEl.children];
    }
    connectedCallback() {
        this.render();
        this.setAttribute('tabindex', '0');
        this.value = this.getAttribute('value');
    }
    render(){
        let max = parseFloat(this.getAttribute('max'));
        if (!(max > 0 && max < Infinity)) max = 5; // also negative, Infinity, NaN
        const icon = this.getAttribute('icon') ?? 'star';

        this.starsEl.innerHTML = '<u2-ico></u2-ico>'.repeat(Math.ceil(max));
        for (const ico of this.starsEl.children) ico.setAttribute('icon', icon); // an attribute, never markup

        this._internals.ariaLabel = translate('Rating');
        this._internals.ariaValueMin = 1;
        this._internals.ariaValueMax = max;        
        this.#mark();
    }
    #mark() {
        this.#stars().forEach((star, i) => star.classList.toggle('active', i < this.#value));
    }
    get value() {
        return this.#value;
    }
    set value(value) {
        this._internals.ariaValueNow = value;
        this.#value = parseFloat(value);
        this.#mark();
        this._internals.setFormValue(value);

        this.hasAttribute('required') && !value
            ? this._internals.setValidity({valueMissing: true}, translate('Please select a rating'))
            : this._internals.setValidity({});
    }
    get form() { return this._internals.form; }
    static observedAttributes = ['value', 'icon', 'max'];
    attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue === newValue) return;
        if (name === 'value') this.value = newValue;
        else this.render();
    }
}

const texts = {
    'Rating': {        
        'en': 'Rating',
        'es': 'Valoración',
        'fr': 'Évaluation',
        'de': 'Bewertung',
        'it': 'Valutazione',
    },
    'Please select a rating': {
        'en': 'Please select a rating',
        'es': 'Por favor selecciona una valoración',
        'fr': 'Veuillez sélectionner une évaluation',
        'de': 'Bitte wählen Sie eine Bewertung aus',
        'it': 'Seleziona una valutazione',
    },
}

function translate(text) {
    const lang = navigator.language.substring(0,2) || 'en';
    return texts[text][lang] ?? texts[text].en;
}

