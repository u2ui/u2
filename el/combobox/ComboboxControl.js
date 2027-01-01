/* The behavior of a combobox on a native field, independent of the element that hosts it.
   <input>: free text, the list suggests. <select>: one of its options, `multiple` several, as chips.
   The native field keeps the value, so forms, validation, reset and a page without js need nothing else.
   Everything is added next to it, in the same root: id references and labels work, in a shadow root too,
   and the popup is inside a modal dialog, not inert behind it. */

const HIGHLIGHT = 'u2-combobox';
const DEBOUNCE = 150;

export class ComboboxControl {
    #host; #native; #field; #popup; #list; #status; #chips;
    #items = []; // what is listed: { value, label, option?, el, … }
    #active = null;
    #typed = false; // typed since opened: only then the text is a query
    #search; // AbortController of the running search
    #all; // the answer of a source that does not search itself
    #datalist; // id
    #observer;
    #off = new AbortController();

    /** @param host gets the list and the chips, `src` is read from it  @param native its <input> or <select> */
    constructor(host, native) {
        this.#host = host;
        this.#native = native;
        const id = 'u2-combobox-' + Math.random().toString(36).slice(2);

        if (this.#select) {
            this.#field = make('input', { type: 'text', className: '-field' });
            if (native.hasAttribute('form')) this.#field.setAttribute('form', native.getAttribute('form')); // Enter submits that one
            native.before(this.#field); // first: a <label> around it names it, and an invalid form focuses it
            native.tabIndex = -1;
            native.ariaHidden = 'true';
        } else this.#field = native;

        const field = this.#field;
        field.role = 'combobox';
        field.ariaExpanded = 'false';
        field.ariaAutoComplete = 'list';
        field.setAttribute('aria-controls', id);
        if (!field.hasAttribute('autocomplete')) field.autocomplete = 'off';

        this.#list = make('div', { id, role: 'listbox', tabIndex: -1 });
        if (native.multiple && this.#select) this.#list.ariaMultiSelectable = 'true';
        this.#popup = make('div', { className: '-popup', popover: 'manual' }, this.#list, make('div', { className: '-message', ariaHidden: 'true' }));
        this.#status = make('span', { className: '-status', role: 'status' });
        host.append(this.#popup, this.#status);

        this.#listen();
        if (this.#select) {
            this.#observer = new MutationObserver(() => this.sync());
            this.#observer.observe(native, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['selected', 'disabled', 'required', 'label', 'value'] });
        }
        this.sync();
    }

    #source = null;
    /** A search of your own instead of `src`: (query, { signal }) => items, or a promise of them. */
    get source() { return this.#source; }
    set source(source) {
        this.#source = source;
        this.sync(); // it may know the names of what is chosen
    }

    get field() { return this.#field; }
    get isOpen() { return this.#popup.matches(':popover-open'); }
    get #select() { return this.#native.localName === 'select'; }
    get #multiple() { return this.#select && this.#native.multiple; }
    get #src() { return this.#host.getAttribute('src'); }

    /** The values: of every selected option, or the text if there is any. */
    get values() {
        if (this.#select) return Array.from(this.#native.selectedOptions, option => option.value);
        return this.#native.value ? [this.#native.value] : [];
    }
    /** As with `value` of a native field nothing is reported, and what is not an option is not selected. */
    set values(values) {
        values = Array.from(values, String);
        if (this.#multiple) for (const option of this.#native.options) option.selected = values.includes(option.value);
        else {
            this.#native.value = values[0] ?? '';
            this.#typed = false; // what is being typed gives way; beside chips it may stay
        }
        this.#dropUnused();
        this.sync();
    }

    /** Shows what the native field says. Needed only after a script set the value of a <select>, which nothing reports. */
    sync() {
        this.#name();
        if (!this.#select) return;
        this.#nameChosen();
        const { selectedOptions, required, validationMessage } = this.#native, field = this.#field;
        field.disabled = this.#native.disabled;
        field.ariaRequired = required ? 'true' : null;
        field.setCustomValidity(validationMessage); // here it can be focused and seen
        if (this.#multiple) this.#showChips([...selectedOptions]);
        else {
            const [chosen] = selectedOptions;
            field.placeholder = this.#empty ? labelOf(this.#empty) : this.#host.getAttribute('placeholder') ?? '';
            if (!this.#typed) {
                field.value = chosen && chosen !== this.#empty ? labelOf(chosen) : '';
                if (field.matches(':focus')) field.select(); // typing replaces the choice, however the field got the focus
            }
        }
        this.#markChosen();
    }

    /** @param at the option to start on: 'first', 'last'; without, the chosen one */
    open(at) {
        if (this.isOpen || this.#field.matches(':disabled') || this.#field.readOnly || !this.#field.isConnected) return;
        this.#popup.showPopover({ source: this.#host }); // the source anchors it
        this.#field.ariaExpanded = 'true';
        if (!this.#typed && this.#select && !this.#multiple) this.#field.select(); // typing replaces the choice
        this.#find(at);
    }
    close() {
        this.#search?.abort();
        this.#setActive(null);
        globalThis.CSS?.highlights?.delete(HIGHLIGHT);
        this.#field.ariaExpanded = 'false';
        this.#say('');
        if (this.isOpen) this.#popup.hidePopover();
    }
    destroy() {
        this.close();
        this.#off.abort();
        this.#observer?.disconnect();
        this.#popup.remove();
        this.#status.remove();
        this.#chips?.remove();
        if (this.#select) {
            this.#field.remove();
            this.#native.removeAttribute('tabindex');
            this.#native.ariaHidden = null;
            return;
        }
        for (const name of ['role', 'aria-expanded', 'aria-autocomplete', 'aria-controls']) this.#field.removeAttribute(name);
        if (this.#label && this.#field.ariaLabel === this.#label) this.#field.ariaLabel = null;
        if (this.#datalist) this.#field.setAttribute('list', this.#datalist);
    }

    #listen() {
        const { signal } = this.#off, field = this.#field, host = this.#host;
        field.addEventListener('input', e => {
            if (this.#choosing) return;
            if (this.#select) e.stopPropagation(); // the select reports, once something is chosen
            this.#typed = true;
            this.#reported = null;
            this.isOpen ? this.#find() : this.open();
        }, { signal });
        host.addEventListener('change', e => { // the select reports; free text typed and then chosen: the browser reports it once more
            if (e.target === field && (this.#select || e.isTrusted && field.value === this.#reported)) e.stopImmediatePropagation();
        }, { signal, capture: true });
        field.addEventListener('keydown', e => this.#key(e), { signal });
        field.addEventListener('focus', () => this.sync(), { signal }); // a script may have chosen, labels may have changed
        field.addEventListener('blur', () => this.#leave(), { signal });
        field.addEventListener('invalid', e => { // a script chose meanwhile: nothing is missing, the next try submits
            if (!this.#select || !this.#native.validity.valid) return;
            this.sync();
            e.preventDefault();
        }, { signal });
        for (const type of this.#select ? ['input', 'change'] : []) this.#native.addEventListener(type, () => this.#choosing || this.sync(), { signal }); // autofill, scripts
        this.#native.addEventListener('focus', () => this.#select && field.focus(), { signal }); // <label for>

        host.addEventListener('mousedown', e => e.target !== field && e.preventDefault(), { signal }); // the field keeps the focus
        host.addEventListener('click', e => {
            if (e.target === field) return this.open();
            if (e.target === this.#native) { // by its label
                e.preventDefault(); // Chrome would open the list of the native one, which then takes the keys
                field.focus();
                return field.select(); // Firefox put the caret at the end meanwhile
            }
            e.preventDefault(); // a label around it would click the field
            const remove = e.target.closest('.-chip > button');
            const item = this.#items.find(item => item.el.contains(e.target));
            if (remove) return field.matches(':disabled') || this.#toggle(this.#chipOptions.get(remove));
            if (item) return this.#choose(item);
            if (this.#popup.contains(e.target)) return;
            field.focus();
            if (!e.isTrusted) return; // click() of a script, e.g. of a label: as a native select, only focused
            this.isOpen ? this.#leave() : this.open();
        }, { signal });
        this.#list.addEventListener('pointermove', e => { // not over: the list may scroll under a resting pointer
            const item = this.#items.find(item => item.el.contains(e.target));
            if (item && !item.disabled && item !== this.#active) this.#setActive(item, false);
        }, { signal });
        // a form resets after its event, and it may be another one after a move: the document hears them all
        host.getRootNode().addEventListener('reset', e => e.target === this.#native.form && setTimeout(() => { this.#typed = false; this.sync(); }), { signal });
    }

    #key(e) {
        if (e.isComposing || e.defaultPrevented || e.ctrlKey || e.metaKey) return;
        const open = this.isOpen, { key } = e;
        if (key === 'ArrowDown' || key === 'ArrowUp') {
            const down = key === 'ArrowDown';
            e.preventDefault();
            if (!open) return this.open(e.altKey ? undefined : down ? 'first' : 'last');
            if (e.altKey) return down || this.#leave();
            const items = this.#items.filter(item => !item.disabled), at = items.indexOf(this.#active);
            this.#setActive(items.at(down ? (at + 1) % items.length : at < 0 ? -1 : at - 1));
        } else if (key === 'Enter' && open) {
            if (this.#active) this.#choose(this.#active);
            else if (!this.#select) return this.close(); // free text: the form may submit it
            e.preventDefault();
        } else if (key === 'Escape' && open) {
            e.preventDefault(); // closes the list, not the dialog around it
            e.stopPropagation();
            this.#revert();
        } else if (key === 'Backspace' && this.#multiple && !this.#field.value && !e.repeat) {
            const last = [...this.#native.selectedOptions].findLast(option => !option.disabled);
            if (last) this.#toggle(last);
        }
    }

    /** The field is left: a <select> only keeps what is one of its options. */
    #leave() {
        if (this.#typed && this.#select && !this.#multiple) {
            const text = fold(this.#field.value.trim()).text;
            const exact = text ? this.#items.find(item => !item.disabled && fold(item.label).text === text) : this.#empty && itemOf(this.#empty);
            if (exact) return this.#choose(exact);
        }
        this.#revert();
    }
    #revert() {
        if (this.#typed && this.#multiple) this.#field.value = '';
        this.#typed = false;
        this.close();
        this.sync();
    }


    /* choosing */

    #choosing = false;
    #reported = null; // free text: the value last chosen, until something is typed

    /** The option that stands for nothing chosen. */
    get #empty() { return this.#multiple ? undefined : [...this.#native.options ?? []].find(option => option.value === ''); }

    #choose(item) {
        if (item.disabled) return;
        if (this.#multiple) {
            const typed = this.#typed;
            this.#typed = false;
            if (typed) this.#field.value = '';
            this.#toggle(this.#optionFor(item));
            if (typed && this.isOpen) this.#find(item.value); // all of them again
            return;
        }
        this.#typed = false;
        if (this.#select) {
            const before = this.#native.selectedOptions[0], option = this.#optionFor(item); // an empty select selects what is added
            option.selected = true;
            this.#dropUnused();
            this.close();
            this.sync();
            if (option !== before) this.#report();
        } else {
            const changed = this.#field.value !== item.value;
            this.#field.value = item.value;
            this.close();
            if (changed) this.#report();
            this.#reported = item.value;
        }
    }
    #toggle(option) {
        option.selected = !option.selected;
        this.#dropUnused();
        this.sync();
        this.#report();
    }
    #report() {
        this.#choosing = true;
        try {
            this.#native.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
            this.#native.dispatchEvent(new Event('change', { bubbles: true }));
        } finally { this.#choosing = false; }
    }

    /* options that came from a source are in the <select> only while they are selected */
    #added = new Set();
    #optionFor({ option, value, label }) {
        option ??= [...this.#native.options].find(option => option.value === value);
        if (option?.isConnected) { if (!option.label.trim()) option.textContent = label; }
        else {
            option = new Option(label, value);
            this.#native.append(option);
            this.#added.add(option);
        }
        return option;
    }
    #dropUnused() {
        for (const option of this.#added) if (!option.selected) { option.remove(); this.#added.delete(option); }
    }


    /* finding */

    async #find(at) {
        this.#search?.abort();
        const { signal } = this.#search = new AbortController();
        const query = this.#typed ? this.#field.value.trim() : '';
        if (!this.source && !this.#src) return this.#show(filter(this.#local(), query, !this.#select), query, at);

        this.#setActive(null); // belongs to what was typed before
        this.#message('loading');
        try {
            if (this.#typed) await new Promise(resolve => setTimeout(resolve, DEBOUNCE));
            if (signal.aborted) return;
            let items = await this.#remote(query, signal);
            if (signal.aborted) return;
            if (!this.#searches) items = filter(items, query, !this.#select);
            this.#show(items, query, at);
        } catch (e) {
            if (signal.aborted) return;
            console.warn('u2-combobox: could not load the options', e);
            this.#items = [];
            this.#list.replaceChildren();
            this.#message('error');
        }
    }
    async #remote(query, signal) {
        const src = this.#src;
        if (this.source) return read(await this.source(query, { signal }));
        const load = async (url, signal) => {
            const res = await fetch(new URL(url, document.baseURI), { signal, headers: { accept: 'application/json' } });
            if (!res.ok) throw new Error(`${res.status} ${url}`);
            return read(await res.json());
        };
        if (this.#searches) return load(src.replaceAll('{query}', encodeURIComponent(query)), signal);
        if (this.#all?.src !== src) { // all at once, filtered here
            const all = this.#all = { src, items: load(src) };
            all.items.catch(() => { if (this.#all === all) this.#all = null; }); // the next time again
        }
        return this.#all.items;
    }
    /** The source searches itself, else it answers with everything. */
    get #searches() { return !!this.source || this.#src.includes('{query}'); }

    #asked = new Set(); // values
    /** Chosen options without a text, <option value=146 selected>: the source is asked for the value, the
        option with exactly this one names it. Not known there, the value is shown. */
    #nameChosen() {
        if (!this.source && !this.#src) return;
        for (const option of this.#native.selectedOptions) {
            const { value } = option, { signal } = this.#off;
            if (!value || option.label.trim() || this.#asked.has(value)) continue;
            this.#asked.add(value);
            this.#remote(value, signal).then(items => {
                const item = items.find(item => item.value === value);
                if (item && !option.label.trim()) option.textContent = item.label; // observed: shown
            }).catch(e => {
                if (signal.aborted) return;
                this.#asked.delete(value); // once more the next time
                console.warn('u2-combobox: could not load the label of', value, e);
            });
        }
    }
    /** The options of the page, read each time: scripts may change them. */
    #local() {
        if (this.#select) return [...this.#native.options].filter(option => !option.hidden && labelOf(option)).map(itemOf);
        if (this.#native.hasAttribute('list')) { // taken away: the browser would show its own list too
            this.#datalist = this.#native.getAttribute('list');
            this.#native.removeAttribute('list');
        }
        const list = this.#datalist && this.#native.getRootNode().getElementById(this.#datalist) || this.#host.querySelector('datalist');
        return [...list?.options ?? []].map(itemOf);
    }


    /* showing */

    #show(items, query, at) {
        this.#items = items;
        this.#active = null;
        const rows = [], groups = new Map();
        items.forEach((item, i) => {
            const el = item.el = make('div', { role: 'option', id: `${this.#list.id}-${i}`, tabIndex: -1 }, ...content(item));
            if (item.disabled) el.ariaDisabled = 'true';
            if (!item.group) return rows.push(el);
            let group = groups.get(item.group);
            if (!group) {
                group = make('div', { role: 'group', ariaLabel: item.group }, make('div', { className: '-group', ariaHidden: 'true', textContent: item.group }));
                groups.set(item.group, group);
                rows.push(group);
            }
            group.append(el);
        });
        this.#list.replaceChildren(...rows);
        this.#list.scrollTop = 0;
        this.#highlight(query);
        this.#markChosen();
        if (!items.length && !this.#select) return this.close(); // free text: nothing to suggest
        this.#message(items.length ? '' : 'none');
        if (items.length) this.#say(this.#text('count').replace('{n}', items.length));

        const free = items.filter(item => !item.disabled);
        const chosen = free.find(item => item.el.ariaSelected === 'true');
        this.#setActive(
            this.#typed ? (this.#select ? free[0] : null) // free text: Enter keeps what is typed
            : at === 'first' ? chosen ?? free[0]
            : at === 'last' ? chosen ?? free.at(-1)
            : at !== undefined ? free.find(item => item.value === at)
            : this.#multiple ? null : chosen);
    }
    #setActive(item, scroll = true) {
        this.#active?.el.classList.remove('-active');
        this.#active = item ?? null;
        if (!item) return this.#field.removeAttribute('aria-activedescendant');
        item.el.classList.add('-active');
        this.#field.setAttribute('aria-activedescendant', item.el.id);
        if (scroll) item.el.scrollIntoView({ block: 'nearest' });
    }
    #markChosen() {
        const chosen = new Set(this.#select ? Array.from(this.#native.selectedOptions, option => option.value) : [this.#native.value]);
        for (const item of this.#items) item.el.ariaSelected = String(chosen.has(item.value));
    }
    #highlight(query) {
        if (!globalThis.Highlight) return;
        const ranges = [], words = fold(query).text.split(/\s+/).filter(Boolean);
        for (const { el } of words.length ? this.#items : []) {
            const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            for (let node; node = walker.nextNode();) {
                const { text, at } = fold(node.data);
                for (const word of words) {
                    const i = text.indexOf(word);
                    if (i < 0) continue;
                    const range = new Range();
                    range.setStart(node, at[i]);
                    range.setEnd(node, at[i + word.length]);
                    ranges.push(range);
                }
            }
        }
        CSS.highlights.set(HIGHLIGHT, new Highlight(...ranges));
    }

    #chipOptions = new WeakMap(); // remove button → option
    #showChips(options) {
        this.#chips ??= this.#host.appendChild(make('span', { className: '-chips' }));
        this.#chips.replaceChildren(...options.map(option => {
            const label = labelOf(option);
            // not a tab stop: Backspace and the list do the same
            const remove = make('button', { type: 'button', tabIndex: -1, ariaLabel: this.#text('remove').replace('{label}', label), textContent: '×', disabled: option.disabled });
            this.#chipOptions.set(remove, option);
            return make('span', { className: '-chip' }, label, remove);
        }));
        const names = options.map(labelOf).join(', ');
        names ? this.#field.setAttribute('aria-description', names) : this.#field.removeAttribute('aria-description');
        this.#field.placeholder = names ? '' : this.#host.getAttribute('placeholder') ?? '';
    }

    #message(key) {
        const text = key && this.#text(key);
        this.#popup.lastChild.textContent = text;
        this.#popup.ariaBusy = key === 'loading' ? 'true' : null;
        if (text) this.#say(text);
    }
    /** To screen readers: outside the popup, a live region has to be there before its text. */
    #say(text) { this.#status.textContent = text; }

    #label; // the name given to an <input> here
    #name() {
        const own = this.#native, field = this.#field;
        // without what is inside the combobox: the list and the chips would be part of the name
        const text = [...new Set([...own.labels, ...field.labels])].map(label => {
            const copy = label.cloneNode(true);
            copy.querySelectorAll(this.#host.localName).forEach(el => el.remove());
            return copy.textContent.trim();
        }).join(' ');
        if (this.#select) {
            const by = own.getAttribute('aria-labelledby');
            by ? field.setAttribute('aria-labelledby', by) : field.removeAttribute('aria-labelledby');
            field.ariaLabel = own.ariaLabel || text || own.title || null;
        } else if (own.ariaLabel === (this.#label ?? null) && [...own.labels].some(label => label.contains(this.#host))) {
            own.ariaLabel = this.#label = text;
        }
        this.#list.ariaLabel = field.ariaLabel || text || field.placeholder || this.#text('list');
    }

    #text(key) {
        const lang = (this.#host.closest('[lang]')?.lang || navigator.language).slice(0, 2).toLowerCase();
        return (texts[lang] ?? texts.en)[key];
    }
}

const texts = {
    en: { list: 'Options', count: '{n} available', none: 'Nothing found', loading: 'Loading …', error: 'Could not be loaded', remove: 'Remove {label}' },
    de: { list: 'Auswahl', count: '{n} verfügbar', none: 'Nichts gefunden', loading: 'Lädt …', error: 'Konnte nicht geladen werden', remove: '{label} entfernen' },
    fr: { list: 'Options', count: 'Disponibles : {n}', none: 'Aucun résultat', loading: 'Chargement …', error: 'Échec du chargement', remove: 'Retirer {label}' },
    it: { list: 'Opzioni', count: 'Disponibili: {n}', none: 'Nessun risultato', loading: 'Caricamento …', error: 'Caricamento non riuscito', remove: 'Rimuovi {label}' },
    es: { list: 'Opciones', count: 'Disponibles: {n}', none: 'Sin resultados', loading: 'Cargando …', error: 'No se pudo cargar', remove: 'Quitar {label}' },
    pt: { list: 'Opções', count: 'Disponíveis: {n}', none: 'Nenhum resultado', loading: 'A carregar …', error: 'Não foi possível carregar', remove: 'Remover {label}' },
    nl: { list: 'Opties', count: '{n} beschikbaar', none: 'Niets gevonden', loading: 'Laden …', error: 'Kon niet worden geladen', remove: '{label} verwijderen' },
    uk: { list: 'Варіанти', count: 'Доступно: {n}', none: 'Нічого не знайдено', loading: 'Завантаження …', error: 'Не вдалося завантажити', remove: 'Вилучити {label}' },
    ru: { list: 'Варианты', count: 'Доступно: {n}', none: 'Ничего не найдено', loading: 'Загрузка …', error: 'Не удалось загрузить', remove: 'Удалить {label}' },
    ja: { list: '選択肢', count: '{n}件', none: '見つかりません', loading: '読み込み中…', error: '読み込めませんでした', remove: '{label}を削除' },
    ko: { list: '옵션', count: '{n}개', none: '결과 없음', loading: '불러오는 중…', error: '불러올 수 없습니다', remove: '{label} 삭제' },
    zh: { list: '选项', count: '{n} 个可选', none: '未找到结果', loading: '加载中…', error: '无法加载', remove: '移除 {label}' },
};

const make = (tag, props, ...children) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
};

const labelOf = option => (option.label || option.textContent || option.value).trim();
const itemOf = option => ({
    option, value: option.value, label: labelOf(option),
    disabled: option.disabled || !!option.closest('optgroup')?.disabled,
    group: option.closest('optgroup')?.label,
});
/** The items in the answer of a source: a list, also in `results`, `items` or `data`, or OpenSearch suggestions. */
function read(answer) {
    const list = Array.isArray(answer) ? answer : answer?.results ?? answer?.items ?? answer?.data;
    if (!Array.isArray(list)) throw new TypeError('no list of options in the answer');
    if (typeof list[0] === 'string' && Array.isArray(list[1])) return list[1].map((value, i) => normalize({ value, description: list[2]?.[i] })); // [query, [value, …], [description, …]]
    return list.map(normalize);
}
/** An item: a string, or an object named as <option> does; also `id`, and `name` or `text`. */
function normalize(item) {
    if (typeof item !== 'object') item = { value: item };
    const label = item?.label ?? item?.name ?? item?.text, value = item?.value ?? item?.id ?? label;
    if (value == null) throw new TypeError('an option without a value');
    const { description, image, html, group, disabled } = item;
    return { value: String(value), label: String(label ?? value), description, image, html, group, disabled: !!disabled };
}

/** What an option shows: its markup, where it has some. Loaded markup is sanitized by the platform, or left out. */
function content({ option, html, label, description, image }) {
    if (option?.childElementCount && !option.hasAttribute('label')) return Array.from(option.childNodes, node => node.cloneNode(true));
    if (html) {
        const box = make('div', { className: '-html' });
        if (box.setHTML) { box.setHTML(html); return [box]; }
    }
    if (!description && !image) return [label];
    return [
        image ? make('img', { className: '-image', src: image, alt: '', loading: 'lazy' }) : '',
        make('span', { className: '-label', textContent: label }), ' ',
        description ? make('span', { className: '-description', textContent: description }) : '',
    ];
}

/** Every word of the query, in any order, in the label or the description. Free text finds an option by its value too. */
function filter(items, query, byValue) {
    const words = fold(query).text.split(/\s+/).filter(Boolean);
    if (!words.length) return items;
    return items.filter(({ label, description = '', value }) => {
        const text = fold(`${label} ${description} ${byValue ? value : ''}`).text;
        return words.every(word => text.includes(word));
    });
}

/** Without case and accents; at[i]: where the character i of the text was. */
function fold(string) {
    let text = '', i = 0;
    const at = [];
    for (const char of string) {
        const folded = char.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
        for (let n = 0; n < folded.length; n++) at.push(i);
        text += folded;
        i += char.length;
    }
    at.push(i);
    return { text, at };
}
