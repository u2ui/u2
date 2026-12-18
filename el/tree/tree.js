const css = `
:host { display:block; }
:host([role=tree]) { --indent:1rem; }
[part=row][hidden],
:host(:not([aria-expanded=true])) [part=children][role=group] { display:none; }
:host([aria-expanded=true]) .arrow::after { content:'▾' }
:host(:not([aria-expanded])) .arrow { opacity:0; }
:host([aria-expanded=true][aria-busy=true]) .arrow::after {
    content:'◠'; /* ◝↻⭮⍉🔾◠◡◕◖◝ */
    font-weight:bold;
    animation: spinner .5s linear infinite;
    line-height:1;
    font-size:.8em;
}
[part=row] {
    display: flex;
    align-items: center;
    min-height: 1.8em;
    gap: .3em;
}
.arrow {
    margin-inline-start: calc( var(--indent) * (var(--level) - 1) );
    font-weight:normal !important;
    min-width:1.1em;
    text-align:center;
}
.arrow::after { content:'▸'; display:inline-block; }
@keyframes spinner { to { transform:rotate(360deg) } }
[name=icon] {
    display:flex;
    align-items: center;
    justify-content:center;
    min-inline-size:1.7em;
    font-weight:400;
    align-self:stretch;
}
`;
const styleSheet = new CSSStyleSheet();
styleSheet.replaceSync(css);


export default class U2Tree extends HTMLElement {

    static observedAttributes = ['draggable', 'tristate'];
    attributeChangedCallback(name) {
        if (name === 'draggable') U2Tree.dnd ??= import('./ext/dnd.js');  // load DnD lazily once draggable appears
        if (name === 'tristate' && this.hasAttribute(name)) this._tristate ??= import('./ext/tristate.js').then(({tristate}) => tristate(this));
    }

    #content;
    #children;
    constructor() {
        super();
        const shadow = this.attachShadow({mode: 'open', delegatesFocus: true});
        shadow.adoptedStyleSheets = [styleSheet];
        shadow.innerHTML = `
        <div part=row tabindex=-1>
            <span class=arrow></span>
            <slot name=icon part=icon>📁</slot>
            <slot part=content></slot>
        </div>
        <slot part=children name=children role=group></slot>`

        this.row = shadow.querySelector('[part=row]');
        this.#content = shadow.querySelector('[part=content]');
        this.#children = shadow.querySelector('[part=children]');

        this.addEventListener('click',e=>{
            if (e.target !== this || this.row.hidden) return;
            if (!getSelection()?.isCollapsed) return;
            this.toggleExpand();
            this.setFocus();
            this._select();
        });
        this.addEventListener('keydown',e=>{
            if (e.target !== this || this.row.hidden) return;
            switch (e.key) {
                case 'ArrowUp': this.prevFocusable()?.setFocus?.(); break;
                case 'ArrowRight':
                    if (!this.isExpanded()) { this.toggleExpand(true); break; }
                    // fall through
                case 'ArrowDown': this.nextFocusable()?.setFocus(); break;
                case 'ArrowLeft':
                    if (this.isExpanded()) this.toggleExpand(false);
                    else if (!this.isRoot() && !this.parentNode.row.hidden) this.parentNode.setFocus();
                    break;
                case 'Enter': // expand/collapse is on Arrow keys (WAI-ARIA); Enter just selects
                case ' ': this._select(); break;
                case 'Home': this.root().setFocus(); break;
                default:
                    if (/^.$/u.test(e.key)) this.#focusNext(e.key.toLowerCase());
                    return;
            }
            e.preventDefault();
        });

        this.addEventListener('mousedown', e => e.detail >= 2 && e.preventDefault() );  // prevent dbl-click selection

        this.row.addEventListener('focus', () => this.#focused = true);
        // Chrome blurs before removal. Let the mutation observer restore focus first.
        this.row.addEventListener('blur', e => {
            if (e.relatedTarget) this.#focused = false;
            else setTimeout(() => this.#focused = this.row.matches(':focus'));
        });
        this.childrenObserver = new MutationObserver(records => {
            this._markup();
            for (const record of records) if (record.removedNodes.length) this.#removed(record);
        });

    }
    #focused = false;
    #removed({removedNodes, nextSibling, previousSibling}) {
        const root = this.root(), active = root._activeElement, selected = root._selected;
        for (const node of removedNodes) {
            if (selected && node.contains(selected) && !root.contains(selected)) {
                selected.ariaSelected = false;
                root._selected = null;
            }
            if (!active || !node.contains(active)) continue;
            let target = active;
            if (!root.contains(active)) {
                while (nextSibling && nextSibling.tagName !== this.tagName) nextSibling = nextSibling.nextSibling;
                while (previousSibling && previousSibling.tagName !== this.tagName) previousSibling = previousSibling.previousSibling;
                target = nextSibling || previousSibling || this;
            }
            root.#activate(target, active.#focused && this.ownerDocument.activeElement === this.ownerDocument.body);
        }
    }
    // focus next where text starts with the key pressed
    #focusNext(key) {
        let wrap = this.root().#first();
        let current = this.nextFocusable();
        while (current || wrap) {
            if (!current) {
                current = wrap;
                wrap = null;
            }
            if (current === this) return;
            const text = current.#content.assignedNodes().map(item => item.textContent).join(' ').trim().toLowerCase();
            if (text.startsWith(key)) return current.setFocus();
            current = current.nextFocusable();
        }
    }
    connectedCallback() {
        this.childrenObserver.observe(this, {childList: true});
        this._markup();
    }
    disconnectedCallback() {
        this.childrenObserver.disconnect();
    }
    #first() {
        return this.row.hidden ? this.items()[0] : this;
    }
    #level(level) {
        if (Number(this.ariaLevel) === level) return;
        this.ariaLevel = level || null; // todo: internals?
        this.style.setProperty('--level', level);
        for (const child of this.items()) if (child.row && child.ariaLevel) child.#level(level + 1);
    }
    #hadChildren = false;
    _markup(){
        // slot subnodes
        let icon = false;
        for (const child of this.children) {
            if (child.tagName === this.tagName) child.slot = 'children';
            else if (child.slot === 'icon') icon = true;
        }
        const root = this.isRoot();
        this.role = root ? 'tree' : 'treeitem';
        const hidden = root && !icon && !this.#content.assignedNodes().some(n => n.nodeType === 1 || n.textContent.trim());
        const changed = this.row.hidden !== hidden;
        if (changed) {
            this.row.hidden = hidden;
            this.#children.role = hidden ? null : 'group';
        }

        // own level
        this.#level(hidden ? 0 : root ? 1 : Number(this.parentNode.ariaLevel) + 1);

        // make it selectable if its the root and no other is selected
        if (root && (!this._activeElement || changed)) {
            if (this.#first()?.row) this.#activate(this, this.matches(':focus-within'));
        } else if (!root && this.parentNode.row.hidden && !this.parentNode._activeElement) {
            this.parentNode.#activate(this, false);
        }

        // if (this.getAttribute('icon')) {
        //     this.shadowRoot.querySelector('[part=icon]').innerHTML = '<u2-ico inline icon="' + this.getAttribute('icon') + '"></u2-ico>';
        // }

        // Expandability follows children. Keep explicit lazy branches and legacy aria-live nodes.
        const filled = this.items().length;
        if (hidden) this.ariaExpanded = null;
        else if (filled) this.ariaExpanded ??= 'false';
        else if (this.#hadChildren && !this.ariaLive && this.ariaBusy !== 'true') this.ariaExpanded = null;
        this.#hadChildren = !!filled;
    }
    items(){
        return this.#children.assignedElements();
    }
    next(){ // next sibling treeitem (skips slotted icon/label)
        let n = this.nextElementSibling;
        while (n && n.tagName !== this.tagName) n = n.nextElementSibling;
        return n;
    }
    prev(){ // previous sibling treeitem (skips slotted icon/label)
        let n = this.previousElementSibling;
        while (n && n.tagName !== this.tagName) n = n.previousElementSibling;
        return n;
    }
    nextFocusable(){ // next visible row: first child, else next item, else nearest ancestor's next item
        const f = this.isExpanded() && this.items()[0];
        if (f) return f;
        let item = this;
        while (!item.isRoot()) {
            const next = item.next();
            if (next) return next;
            item = item.parentNode;
        }
        return null;
    }
    prevFocusable(){ // previous visible row: previous item (its last child if expanded), else parent
        if (this.isRoot()) return null;
        let prev = this.prev();
        while (prev?.isExpanded() && prev.items().length) prev = prev.items().at(-1); // down to the deepest visible
        return prev || (this.parentNode.row.hidden ? null : this.parentNode);
    }
    isExpanded() {
        return this.row.hidden || this.ariaExpanded === 'true';
    }
    isExpandable() {
        if (this.row.hidden) return false;
        const attr = this.ariaExpanded;
        return attr === 'true' || attr === 'false' || this.items().length;
    }
    toggleExpand(doit) {
        if (!this.isExpandable()) return;
        doit ??= !this.isExpanded();

        const event = new CustomEvent(doit?'u2-tree-expand':'u2-tree-collapse', {bubbles: true});

        if (doit) {
            const legacy = this.ariaLive === 'off';
            if (legacy) console.warn('u2-tree: aria-live="off" deprecated, use aria-expanded="false" alone.');
            event.reload = async (callback, once = false) => {
                if (this.ariaBusy === 'true') return;
                this.ariaBusy = true;
                try {
                    await callback(this); // a value or a throw from a synchronous loader too
                    if (legacy) this.ariaLive = null;
                    if (once && !this.items().length) this.ariaExpanded = null; // make unexpandable if no children
                } catch (error) {
                    console.warn('todo: u2-tree: failed to load', error);
                } finally {
                    this.ariaBusy = null; // allow retry
                }
            };
            if ((legacy || !this.items().length) && this.ariaBusy !== 'true')
                event.load = callback => event.reload(callback, true);
        }
        this.dispatchEvent(event);
        this.ariaExpanded = doit?'true':'false';
    }

    select(){
        const root = this.root();
        if (root._selected) root._selected.ariaSelected = false;
        this.ariaSelected = true;
        root._selected = this;
    }
    _select(){ // like selected but also fires event
        this.dispatchEvent(new CustomEvent('u2-tree-select', {bubbles: true}));
        this.select();
    }

    get activeElement(){
        return this.root()._activeElement;
    }
    set activeElement(el){
        this.root().#activate(el, true);
    }
    #activate(el, focus) {
        if (this._activeElement) this._activeElement.row.tabIndex = -1;
        el = el.#first();
        this._activeElement = el;
        if (!el) return;
        el.row.tabIndex = 0;
        if (focus) el.row.focus();
    }
    setFocus() {
        this.activeElement = this;
    }
    root(){
        return this.isRoot() ? this : this.parentNode.root();
    }
    isRoot(){
        return this.parentNode?.tagName !== this.tagName;
    }
    path(){
        return this.isRoot() ? [this] : this.parentNode.path().concat(this);
    }

    bindItem(item,options={}) {
        import('./ext/item.js').then(({applyItemjs}) => applyItemjs(this, item, options));
    }
}

