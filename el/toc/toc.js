import '../../js/navigator/url-change-event.js';

// possible todo: taking headingoffset into account https://w3c.github.io/hackathon-tpac-2024/submissions/bkardell.html

export default class U2Toc extends HTMLElement {
    connectedCallback() {
        this.abortCtrl = new AbortController();
        const signal = this.abortCtrl.signal;
        requestAnimationFrame(() => this._build());
        addEventListener('load', () => this._build(), {signal});
        addEventListener('u2-url-change', ({detail})=>{
            !detail.sameDocument && setTimeout(()=>this._build(),20); // wait for navigator :(
        }, {signal});
    }

    disconnectedCallback() {
        this.abortCtrl.abort();
    }

    static observedAttributes = ['from', 'to', 'for'];
    attributeChangedCallback(name, oldValue, newValue) {
        if (newValue === oldValue) return;
        this._build();        
    }

    _build() {
        const nav = document.createElement('nav');

        const to = parseInt(this.getAttribute('to') || 6);
        const scopeId = this.getAttribute('for');
        const fromAttr = this.getAttribute('from') || 'auto';

        let from = parseInt(fromAttr) || 1;

        const root = scopeId ? document.getElementById(scopeId) : document;
        if (!root) return;

        const counts = [0,0,0,0,0,0,0];

        let headings = [...root.querySelectorAll('h1,h2,h3,h4,h5,h6')]
            .filter(h => {
                const lvl = parseInt(h.tagName[1]);
                counts[lvl]++;
                return lvl >= from && lvl <= to;
            });

        // auto: from is the first level where there are at least 2 headings
        if (fromAttr === 'auto') {
            from = counts.findIndex(count => count > 1);
            headings = headings.filter(h => h.tagName[1] >= from );
        }

        // the open lists as [level, ul]: a skipped level (h2 > h4) opens one list, not two
        const open = [];
        for (let heading of headings) {
            if (!heading.id) { // unique: two headings with the same text must not share an id
                const base = 'u2-toc-' + heading.textContent.trim().replace(/\s+/g, '-').toLowerCase();
                const doc = heading.getRootNode();
                let id = base, i = 1;
                while (doc.getElementById?.(id)) id = base + '-' + ++i;
                heading.id = id;
            }

            const level = parseInt(heading.tagName[1]);

            while (open.at(-1)?.[0] > level) { // close deeper lists; one with nothing between takes this level
                if (open.length === 1 || open.at(-2)[0] < level) { open.at(-1)[0] = level; break; }
                open.pop();
            }
            if (!open.length || open.at(-1)[0] < level) {
                const ul = document.createElement('ul');
                (open.at(-1)?.[1].lastElementChild ?? nav).append(ul);
                open.push([level, ul]);
            }

            const li = document.createElement('li');
            const link = document.createElement('a');
            link.href = '#' + heading.id;
            link.textContent = heading.textContent;
            li.append(link);
            open.at(-1)[1].append(li);
        }
        if (this.innerHTML.trim() === nav.outerHTML) return;
        this.replaceChildren(nav);
    }
}

