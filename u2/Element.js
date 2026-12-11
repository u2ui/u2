import { customAttributes } from '../js/customAttribute/customAttribute.js';

const base = new URL('../', import.meta.url).href; // this copy of u2
const ATTRS = Symbol.for('u2.customAttributes'); // where a root keeps its attribute registry

/** Base class for u2 elements — keeps a subtree on one u2 version.
    A scoped shadow root only resolves tags its own registry knows, and a shadow opened
    without the option silently falls back to the global one. Inheriting it instead means
    nesting composes: whatever version enhanced the root stays the version all the way down. */
export default class U2Element extends HTMLElement {

    attachShadow(options) {
        return super.attachShadow({customElementRegistry: this.customElementRegistry, ...options});
    }

    useEl(name, options)    { return use(this, 'el', name, options); }
    useClass(name, options) { return use(this, 'class', name, options); }
    useAttr(name, options)  { return use(this, 'attr', name, options); }
}

/** Bring what a child needs into this element's shadow. Both start at once — the css is the
    part that shows, it must not wait for a module. Defaults follow the category: an el has
    both, a class is css only, an attr is js only — `u2-skin` is css and nothing else, and it
    stays an attr because it carries a value: useAttr('skin', {css:true, js:false}). */
function use(el, category, name, {css = category !== 'attr', js = category !== 'class'} = {}) {
    const path = `${base}${category}/${name}/${name}`;
    const warn = err => console.warn('u2: could not load', category + '/' + name, err);
    // unshift, not push: the element's own styles are adopted after these and have to keep
    // winning ties, no matter when the child's sheet arrives.
    if (css) sheet(path + '.css').then(s => el.shadowRoot.adoptedStyleSheets.unshift(s), warn);
    if (!js) return;
    return (category === 'el' ? useEl : useAttr)(el.shadowRoot, name).catch(warn);
}

/** Load element project `name` and define it where `node` is: in its root's registry, else the global one. */
export function useEl(node, name) {
    return import(`${base}el/${name}/${name}.js`).then(mod => (define(node.getRootNode().customElementRegistry ?? customElements, name, mod), mod));
}

/** Load attribute project `name` and define it where `node` is: in the registry of its nearest root
    that has one, else the document's. A shadow root without one is watched by it too, as enhance()
    does: its lifecycle and the events that stay inside it would not arrive otherwise. An attribute
    file only exports, as an element file does. */
export function useAttr(node, name) {
    return import(`${base}attr/${name}/${name}.js`).then(mod => {
        const near = node.getRootNode();
        let root = near;
        while (!root[ATTRS] && root.host) root = root.host.getRootNode();
        const registry = root[ATTRS] ?? customAttributes;
        if (!near[ATTRS] && near instanceof ShadowRoot) registry.initialize(near);
        registry.get('u2-' + name) || registry.define('u2-' + name, mod.default);
        return mod;
    });
}

/** Define the element of project `name` from its module, with its extraElements, where the names
    are still free: an element file only exports, whoever loads it defines it. */
export function define(registry, name, mod) {
    for (const [tag, cls] of [['u2-' + name, mod.default], ...Object.entries(mod.extraElements ?? {})]) {
        registry.get(tag) || registry.define(tag, cls);
    }
}


const sheets = new Map();
/** One parsed CSSStyleSheet per url, shared by every root that adopts it — enhance uses it too. */
export function sheet(url) {
    if (!sheets.has(url)) {
        sheets.set(url, fetch(url).then(r => r.ok ? r.text() : Promise.reject(new Error(`${r.status} ${url}`))).then(css => {
            const s = new CSSStyleSheet();
            s.replaceSync(css); // u2 css has no relative url() and no @import
            return s;
        }).catch(error => { sheets.delete(url); throw error; })); // a failure is not kept: the next call tries again
    }
    return sheets.get(url);
}
