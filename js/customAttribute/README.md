# customAttribute.js
Custom attributes, defined like custom elements (beta)

## Usage

```js
import { customAttributes } from '../customAttribute.js';

customAttributes.define('x-note', {
    connected(el, value) {
        /* el has the attribute */
        return () => { /* it lost the attribute, or left */ };
    },
    changed(el, value, old) { /* optional; without it, cleaned up and connected again */ },
    events: {
        click(event, el) { /* el: the closest element with the attribute, as the event bubbles */ },
    },
    capture: {
        click(event, el) { /* the same, before the element's own listeners */ },
    },
    rootEvents: {
        input(event, root) { /* every input of the root, the attribute on its path or not */ },
    },
});
```

```html
<p x-note=hello>A paragraph with a custom attribute</p>
```

## Install

```js
import { customAttributes } from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/js/customAttribute/customAttribute.js"
```

## Demos

[playground.html](https://gcdn.li/u2ui/u2@main/js/customAttribute/tests/playground.html)

## As customElements

- **A registry, initialized for roots.** `customAttributes` is the document's. A shadow root gets one of
  its own as with a scoped custom element registry:
  ```js
  const registry = new CustomAttributeRegistry();
  registry.define('x-note', { … });
  registry.initialize(shadowRoot); // also for several roots; a root takes one registry only
  ```
  `customAttributes.initialize(shadowRoot)` gives a shadow root the document's registry: its elements
  then get the lifecycle, and its events that are not composed arrive too.
- **The first definition wins.** A name is defined once per registry; `define()` again throws
  `NotSupportedError`. A name needs a hyphen, so it never clashes with a native attribute; `aria-*` belongs to ARIA.
- **Shared by every copy.** The registries sit on their roots under `Symbol.for('u2.customAttributes')`.
  Another copy of this module, another version of u2 too, finds the same registry and so defines nothing
  twice. A module that may be loaded more than once defines only what is not there:
  `customAttributes.get(name) || customAttributes.define(name, …)`.
- **Upgrades.** Elements that have the attribute already are connected at once, on `define()` and on
  `initialize()`.
- `get(name)` and `whenDefined(name)` as with custom elements.

## Which registry is responsible

The one of the nearest root up an element's roots whose registry defines the name: `registryFor(el, name)`.
A shadow root with a registry that defines `x-note` keeps the document's definition out; a shadow root
without one falls back to the document's.

To define one where a node is, `registryOf(node)` gives the registry that serves it: its nearest root's that
has one, else the document's. A shadow root without one is watched by that registry from then on.

- **Events** are delegated: one listener per event type on each root of the registry, for all names. It
  walks the event path once and calls the handler of the closest element with the attribute, at the root
  responsible for it, so a composed event passing several roots is handled once. From a shadow root
  without a registry, only composed events arrive. `events` handles them as they bubble, after the
  elements' own listeners (`defaultPrevented` is known then); `capture` handles them before, to intercept
  them. Events that do not bubble (`toggle`, `focus`, `scroll` …) need `capture` to be seen at all.
  `rootEvents` get every event of their type, once, at the root responsible for its target: for what is not
  inside an element with the attribute, as a field associated with a form by `form="id"`.
  `touchstart`, `touchmove` and `wheel` are always passive, as the browser makes them at the document, so
  scrolling never waits for a root's listener; to stop it, use `touch-action` in CSS. `scroll` or `resize`
  concern the window, not an element with the attribute, so they stay listeners of the module or of `connected`.
- **The lifecycle** is watched in the registry's roots, by one MutationObserver for all names, and only
  for the names that have a `connected` or `changed`; an attribute with events only costs
  no observer. An element moved within the watched roots stays connected.

A failing callback is reported (`reportError`) and does not stop the others.

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥
