# customAttribute.js
Custom attributes, defined like custom elements (beta)

## Usage

```js
import { customAttributes } from '../customAttribute.js';

customAttributes.define('x-note', {
    connected(el, value) { /* el has the attribute */ },
    changed(el, value, old) { /* its value changed */ },
    disconnected(el) { /* it lost the attribute, or left */ },
    events: {
        click(event, el) { /* el: the closest element with the attribute */ },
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

[playground.html](http://gcdn.li/u2ui/u2@main/js/customAttribute/tests/playground.html)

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
  `NotSupportedError`. A name needs a hyphen, so it never clashes with a native attribute.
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

- **Events** are delegated: one listener per event type on each root of the registry, for all names. It
  walks the event path once and calls the handler of the closest element with the attribute, at the root
  responsible for it, so a composed event passing several roots is handled once. From a shadow root
  without a registry, only composed events arrive. `capture: true` handles them before the elements' own
  listeners; events that do not bubble (`toggle`, `focus`, `scroll` …) need it to be seen at all.
- **The lifecycle** is watched in the registry's roots, by one MutationObserver for all names, and only
  for the names that have a `connected`, `changed` or `disconnected`; an attribute with events only costs
  no observer. An element moved within the watched roots stays connected.

A failing callback is reported (`reportError`) and does not stop the others.

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥
