/* Run u2 inside one root: watch it, load what its markup needs and put it there — elements
in that root's own registry, css as adopted sheets. Unlike ./auto.js this touches nothing
outside the root: no global stylesheets, no window.customElements, no localStorage, no ui.

In a shadow root the css is an adopted sheet, parsed once and shared by every other root;
fetching it needs the same connect-src as the json module assets.json. In the
document it stays a <link>, so the page keeps its say over u2's own rules.

See ./plan-scoped-refactoring.md */

// which assets (css, js) each project has, from projects.json (u2/tools/update.repos.json.js); a static import:
// fetched with this file, not after it
import assets from './assets.json' with { type: 'json' };
import { importCss } from './utils.js';
import { sheet, define } from './Element.js';
import { customAttributes, CustomAttributeRegistry } from '../js/customAttribute/customAttribute.js';

const base = new URL('../', import.meta.url).href; // this copy of u2 — another root may run another
const scoped = 'customElementRegistry' in ShadowRoot.prototype;
// The default scope: module identity gives one per u2 version, so a caller who does not care
// gets isolation for free. A caller who brings its own wins, and the elements follow the root.
const versionRegistry = scoped ? new CustomElementRegistry() : undefined;
// the same for attributes, which need no browser support
const versionAttributes = new CustomAttributeRegistry();
const ATTRS = Symbol.for('u2.customAttributes'); // where a root keeps its attribute registry



/** Attach a shadow root that runs its own u2. Same signature as the native method. */
export function attachShadow(host, options = {}) {
    const registry = options.customElementRegistry ?? versionRegistry;
    const root = host.attachShadow({ mode: 'open', ...options, customElementRegistry: registry });
    versionAttributes.initialize(root);
    enhance(root);
    return root;
}

/** Watch a root and load the u2 parts its markup uses. Returns a function that stops watching.
  * The registry is the root's own — define anywhere else and the root would not resolve it.
  * `onLoad(kind, url)` reports every file, for callers that keep a list of what a page needs. */
export function enhance(root, { registry = root.customElementRegistry ?? customElements, onLoad } = {}) {
    // attributes as elements: the root's own registry, else the document's, which then watches the root too
    const attributes = root[ATTRS] ?? customAttributes;
    if (!root[ATTRS]) attributes.initialize(root);
    const seen = new Set();
    const isShadow = root instanceof ShadowRoot;

    // Adoption order is the cascade, so the fetch starts at once but the push waits its turn.
    let queue = Promise.resolve();
    function addCss(url) {
        if (!isShadow) return importCss(url); // in the document a <link> keeps the page's say
        const loading = sheet(url);
        queue = queue.then(async () => root.adoptedStyleSheets.push(await loading));
    }

    // norm and base are what a root cannot inherit: box-sizing, font:inherit on form controls,
    // images that stay inside. Not variables.css — tokens reach a root by inheritance.
    for (const css of ['css/norm/norm.css', 'css/base/base.css']) {
        const url = base + css;
        addCss(url);
        onLoad?.('css', url);
    }

    // The repeat case must stay synchronous: a list of 50 identical elements calls this 50
    // times, and only the first may allocate. Nothing awaits it, so run() catches its own.
    function load(category, name) {
        const id = category + '/' + name;
        if (seen.has(id)) return;
        seen.add(id);
        run(id, category, name).catch(err => console.warn('u2: could not load', id, err));
    }

    async function run(id, category, name) {
        const has = assets[category]?.[name]; // 'css js', 'css', 'js'
        if (has == null) { console.warn('u2: project not found:', id); return; }

        // css belongs in this root: a class or an attribute has no effect without it,
        // and element css styles the element from outside its own shadow
        if (has.includes('css')) {
            const url = `${base}${id}/${name}.css`;
            // A shadow root shares one parsed sheet with every other root. In the document a
            // <link> keeps the cascade as it is — an adopted sheet would outrank the page's
            // own stylesheets and break overrides. (Layers may make this moot one day.)
            addCss(url);
            onLoad?.('css', url);
        }
        if (!has.includes('js')) return;

        const jsUrl = `${base}${id}/${name}.js`;
        const mod = await import(jsUrl);
        onLoad?.('js', jsUrl);
        // an attribute that exports its definition is defined in the root's registry; the others
        // still wire their listeners to the document themselves
        if (category === 'attr') {
            const attr = 'u2-' + name;
            if (mod.default && !attributes.get(attr)) attributes.define(attr, mod.default);
            return;
        }
        if (category === 'el') define(registry, name, mod);
    }

    // Hot path: every element inserted into the root passes through here. Index loops, so
    // neither a DOMTokenList nor a NamedNodeMap iterator is allocated per element.
    function visit(el) {
        const tag = el.tagName;
        // the project is the part up to the first hyphen: u2-calendar-item comes with el/calendar
        if (tag.startsWith('U2-')) load('el', tag.slice(3).toLowerCase().replace(/-.*/, ''));

        const cls = el.className; // string on html elements, SVGAnimatedString on svg
        if (typeof cls === 'string' && cls.includes('u2-')) {
            const list = el.classList;
            for (let i = 0, n = list.length; i < n; i++) {
                const c = list[i];
                if (c.startsWith('u2-')) load('class', c.slice(3));
            }
        }

        const attrs = el.attributes;
        for (let i = 0, n = attrs.length; i < n; i++) {
            const name = attrs[i].name;
            if (name.startsWith('u2-')) load('attr', name.slice(3).replace(/-.*/, ''));
        }
    }

    function scan(node) {
        if (node.nodeType === 1) visit(node); // text and comment nodes carry nothing
        const els = node.querySelectorAll?.('*');
        if (els) for (let i = 0, n = els.length; i < n; i++) visit(els[i]);
    }

    const observer = new MutationObserver(entries => {
        for (let i = 0, n = entries.length; i < n; i++) {
            const added = entries[i].addedNodes;
            for (let j = 0, m = added.length; j < m; j++) scan(added[j]);
        }
    });
    observer.observe(root, { childList: true, subtree: true });
    scan(root);

    return () => observer.disconnect();
}
