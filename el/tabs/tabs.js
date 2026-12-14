// See https://www.w3.org/TR/wai-aria-practices-1.1/#tabpanel

const tagToTab = {
    H1: 1,
    H2: 1,
    H3: 1,
    H4: 1,
    H5: 1,
    H6: 1,
    BUTTON: 1,
};

export default class U2Tabs extends HTMLElement {

    constructor() {
        super();
        let shadowRoot = this.attachShadow({ mode: 'open' });
        shadowRoot.innerHTML = `
        <style>
        :host {
            display: flex;
            flex-direction:column;
        }
        #tabs {
            flex:0 0 auto;
            display:flex;
            overflow: auto;
            scroll-snap-type: x mandatory;
            scrollbar-width: none;  /* hide scrollbars Firefox */
        }
        #tabs::-webkit-scrollbar {
            display:none;  /* hide scrollbars (Safari and Chrome) */
        }
        #panels {
            display:grid;
            min-height:0;
        }
        #panels::slotted(*) {
            grid-area:1/1;
            overflow:auto;
            opacity:1;
            display:block;
        }
        #panels::slotted([hidden="until-found"]) {
            content-visibility:visible;
            opacity:0;
            z-index:-1;
        }
        </style>
        <slot part=tablist id=tabs name=title role=tablist></slot>
        <slot part=panels id=panels></slot>
        `;
        // slot tablist: when i add tabindex=-1, tabs are also no more keyboard focusable! (tested ch,ff) Why?

        this._onTitleClick = this._onTitleClick.bind(this);
        this._onKeyDown = this._onKeyDown.bind(this);
        this._update = this._update.bind(this);

        this._tabsSlot = shadowRoot.getElementById('tabs');
        this._panelsSlot = shadowRoot.getElementById('panels');
        this._tabsSlot.addEventListener('slotchange', this._update);
        this._panelsSlot.addEventListener('slotchange', this._update);
        this._tabsSlot.addEventListener('click', this._onTitleClick);
        this._tabsSlot.addEventListener('keydown', this._onKeyDown);

        this.addEventListener('beforematch', e => {
            let el = e.target;
            while (el && el.parentNode) {
                if (el.parentNode === this) {
                    e.preventDefault();
                    this.selected = this.tabs.indexOf(el.previousElementSibling);
                    return;
                }
                el = el.parentElement;
            }
        })
    }

    get selected() {
        return this._selected;
    }

    set selected(index) {
        this.setAttribute('selected', index);
    }
    _selectTab(idx = null) { // todo? merge into `set selected()`?
        for (let i = 0, tab; tab = this.tabs?.[i]; ++i) { // before the first _update(): no tabs yet
            let select = i === idx;
            tab.tabIndex = select ? 0 : -1;
            tab.ariaSelected = select;
            const panel = this.panels[i];
            if (!panel) continue; // more tabs than panels
            panel.tabIndex = select ? 0 : -1; // chrome needs tabindex=-1 for scrollable areas
            panel.hidden = select ? false : 'until-found';
        }
    }

    _update() {
        this.tabs = this._tabsSlot.assignedElements({ flatten: true });
        this.panels = this._panelsSlot.assignedElements({ flatten: true });
        for (let panel of this.panels) panel.role = 'tabpanel';
        for (let tab of this.tabs) tab.role = 'tab';
        this._selectTab(this._selected);
    }

    connectedCallback() {
        for (let child of this.children) if (tagToTab[child.tagName]) child.slot = 'title';
        this._update();
        this.selected = this.hasAttribute('selected') ? this._selected : this._findFirstSelectedTab() || 0; // the host attribute is the initial selection
    }

    _onTitleClick(e) {
        const target = e.target.closest?.('[slot=title]'); // also a click on an icon or span inside the tab
        if (target && this.tabs.includes(target)) {

            // beta, should not be here but in "_selectTab"?
            let event = new CustomEvent('u2-activate', { bubbles: true, cancelable: true });
            target.dispatchEvent(event);
            if (event.defaultPrevented) return;

            this.selected = this.tabs.indexOf(target);

            target.scrollIntoView({
                behavior: 'smooth',
                block: 'nearest',
                inline: 'center'
            });

            target.focus();
        }
    }

    _onKeyDown(e) {
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        let index;
        switch (e.code) {
            case 'ArrowUp': case 'ArrowLeft':
                index = this.selected - 1;
                break;
            case 'ArrowDown': case 'ArrowRight':
                index = this.selected + 1;
                break;
            default:
                return
        }
        e.preventDefault();
        this.tabs[index]?.click();
    }

    _findFirstSelectedTab() {
        for (const [i, tab] of this.tabs.entries()) {
            if (tab.hasAttribute('selected')) return i;
        }
    }

    static observedAttributes = ['selected'];
    attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue === newValue) return;
        if (name === 'selected') {
            this._selected = parseInt(newValue);
            this._selectTab(this._selected);
        }
    }

}

// beta, does not work if initial u2-target is already fired
// problem: sometimes, on initial load, the event is fired before the listener is added
document.addEventListener('u2-target', e => {
    let tabs = document.querySelectorAll('u2-tabs > :target');
    for (let tab of tabs) tab.click();
});


/* slide
:host #panels {
    border: 2px solid;
    display:flex;
    overflow:hidden;
}
:host #panels::slotted(*) {
    flex:1 0 100%;
    opacity:1;
    visibility:visible;
}
_selectTab(idx = null) {
    for (let i = 0, tab; tab = this.tabs[i]; ++i) {
        ...
        //if (select) this.panels[i].scrollIntoView({behavior: 'smooth'});
    }
}
*/
