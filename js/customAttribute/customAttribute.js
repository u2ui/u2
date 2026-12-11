// Custom attributes, defined as customElements defines elements: a registry is created, then initialized
// for roots (the document, shadow roots), the first definition of a name wins. The registries sit on
// their roots under a shared symbol, so every copy of u2 on a page — other versions too — finds and
// uses the same ones instead of each wiring its own listeners to the same elements.

const KEY = Symbol.for('u2.customAttributes');
const PASSIVE = new Set(['touchstart', 'touchmove', 'wheel', 'mousewheel']);

/** The root responsible for `name` at `node`: the nearest one up its roots whose registry defines it. */
function rootFor(node, name) {
    for (let root = node.getRootNode(); root; root = root.host?.getRootNode()) {
        if (root[KEY]?.get(name)) return root;
    }
    return null;
}

/** The registry responsible for `name` at `node`. */
export const registryFor = (node, name) => rootFor(node, name)?.[KEY] ?? null;

/** The registry that serves `node`: of its nearest root that has one, else the document's. A shadow root
 *  without one is watched by it from now on: its lifecycle and the events that stay inside would not
 *  arrive otherwise. */
export function registryOf(node) {
    const near = node.getRootNode();
    let root = near;
    while (!root[KEY] && root.host) root = root.host.getRootNode();
    const registry = root[KEY] ?? customAttributes;
    if (!near[KEY] && near instanceof ShadowRoot) registry.initialize(near);
    return registry;
}

export class CustomAttributeRegistry {
    #defs = new Map(); // name → definition
    #on = new Map(); // name → WeakMap of the elements connected → their cleanup, for the names with a lifecycle
    #waiting = new Map(); // name → Promise.withResolvers() of whenDefined()
    #listeners = new Map(); // 'type' or 'type capture' → names with a handler for it
    #roots = new Set();
    #mo = new MutationObserver(records => this.#mutated(records));
    #selector = '';

    /** The registry for `root`, a document or a shadow root, which may have only one, as with
     *  customElementRegistry.initialize(): its elements, its events. */
    initialize(root) {
        if (root[KEY]) throw new DOMException('The root has a custom attribute registry already', 'NotSupportedError');
        root[KEY] = this;
        this.#roots.add(root);
        for (const key of this.#listeners.keys()) this.#listen(root, key);
        if (!this.#selector) return;
        this.#watch(root);
        for (const el of root.querySelectorAll(this.#selector)) this.#connectAll(el);
    }

    /**
     * Defines `name` (with a hyphen, as custom elements have one; aria-* belongs to ARIA), at once for the
     * elements that have it:
     * - connected(el, value): the element has the attribute, in a root this registry watches; returns
     *   the cleanup, called when it loses the attribute or leaves
     * - changed(el, value, old): its value changed; without it, cleaned up and connected again
     * - events: {type(event, el)}, delegated from the root to the closest element with the attribute
     * - capture: {type(event, el)}, the same in the capture phase, before the elements' own listeners
     * - rootEvents: {type(event, root)}, every event of the type in the root responsible for its target,
     *   with or without the attribute on its path
     */
    define(name, definition) {
        if (!name.includes('-') || name.startsWith('aria-')) throw new DOMException(`"${name}" is not a valid custom attribute name`, 'SyntaxError');
        if (this.#defs.has(name)) throw new DOMException(`"${name}" has already been defined`, 'NotSupportedError');
        this.#defs.set(name, definition);
        // one listener per event type for all names, on each root
        const keys = [...Object.keys(definition.events ?? {}), ...Object.keys(definition.capture ?? {}).map(type => type + ' capture'),
            ...Object.keys(definition.rootEvents ?? {}).map(type => type + ' rootEvents')];
        for (const key of keys) {
            const names = this.#listeners.get(key);
            if (names) { names.push(name); continue; }
            this.#listeners.set(key, [name]);
            for (const root of this.#roots) this.#listen(root, key);
        }
        if (definition.connected || definition.changed) {
            this.#on.set(name, new WeakMap());
            this.#selector = [...this.#on.keys()].map(n => `[${n}]`).join();
            for (const root of this.#roots) {
                this.#watch(root);
                for (const el of root.querySelectorAll(`[${name}]`)) this.#connect(el, name);
            }
        }
        this.#waiting.get(name)?.resolve();
        this.#waiting.delete(name);
    }

    get(name) { return this.#defs.get(name); }

    whenDefined(name) {
        if (this.#defs.has(name)) return Promise.resolve();
        if (!this.#waiting.has(name)) this.#waiting.set(name, Promise.withResolvers());
        return this.#waiting.get(name).promise;
    }

    #listen(root, key) {
        const [type, phase = 'events'] = key.split(' ');
        // passive as the browser makes them at the document: scrolling never waits for a root's listener
        const passive = PASSIVE.has(type);
        root.addEventListener(type, event => this.#dispatch(event, type, phase, this.#listeners.get(key)), {capture: phase === 'capture', passive});
    }

    // the path walked once per event, for all names; a composed event passes several roots, the one
    // responsible for the element handles it
    #dispatch(event, type, phase, names) {
        const path = event.composedPath();
        for (const name of names) {
            // every event: once, at the root responsible for where it starts
            if (phase === 'rootEvents') {
                if (path[0].getRootNode && rootFor(path[0], name) === event.currentTarget) call(this.#defs.get(name).rootEvents[type], event, event.currentTarget);
                continue;
            }
            for (const el of path) {
                if (el.nodeType !== 1 || !el.hasAttribute(name)) continue;
                if (rootFor(el, name) === event.currentTarget) call(this.#defs.get(name)[phase][type], event, el);
                break; // the closest one only, as closest() would
            }
        }
    }

    // one observer for all roots, the attributes only of the names with a lifecycle; observing a root
    // again replaces its filter
    #watch(root) {
        this.#mo.observe(root, {childList: true, subtree: true, attributeFilter: [...this.#on.keys()], attributeOldValue: true});
    }

    #mutated(records) {
        const removed = new Set(), added = new Set();
        for (const r of records) {
            if (r.type === 'attributes') { this.#attribute(r.target, r.attributeName, r.oldValue); continue; }
            for (const n of r.removedNodes) n.nodeType === 1 && removed.add(n);
            for (const n of r.addedNodes) n.nodeType === 1 && added.add(n);
        }
        // judged by the final state: an element moved within the watched roots stays connected
        for (const n of removed) this.#each(n, el => {
            for (const name of this.#on.keys()) if (!this.#watches(el) || !el.hasAttribute(name)) this.#disconnect(el, name);
        });
        for (const n of added) this.#watches(n) && this.#each(n, el => this.#connectAll(el));
    }

    #attribute(el, name, old) {
        if (!this.#watches(el)) return;
        if (!el.hasAttribute(name)) return this.#disconnect(el, name); // removed, as the element might be later
        if (!this.#on.get(name).has(el)) return this.#connect(el, name);
        const value = el.getAttribute(name), def = this.#defs.get(name);
        if (value === old) return;
        if (def.changed) return call(def.changed, el, value, old);
        this.#disconnect(el, name);
        this.#connect(el, name);
    }

    #each(node, fn) {
        if (node.matches(this.#selector)) fn(node);
        for (const el of node.querySelectorAll(this.#selector)) fn(el);
    }

    #watches(el) { return el.isConnected && this.#roots.has(el.getRootNode()); }

    #connectAll(el) {
        for (const name of this.#on.keys()) el.hasAttribute(name) && this.#connect(el, name);
    }

    #connect(el, name) {
        const on = this.#on.get(name);
        if (on.has(el) || registryFor(el, name) !== this) return; // a nearer registry defines it
        on.set(el, call(this.#defs.get(name).connected, el, el.getAttribute(name)));
    }

    #disconnect(el, name) {
        const on = this.#on.get(name), cleanup = on.get(el);
        if (on.delete(el)) call(cleanup);
    }
}

// one failing callback must not stop the others, nor the event
function call(fn, ...args) {
    if (!fn) return;
    try { return fn(...args); } catch (error) { reportError(error); }
}

/** The registry of the document: shared by every copy of u2, the first one creates it. */
export const customAttributes = document[KEY] ?? new CustomAttributeRegistry();
if (!document[KEY]) customAttributes.initialize(document);
