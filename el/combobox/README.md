# &lt;u2-combobox&gt; - element
Text field with a list to choose from, on a native `<input>` (free text) or `<select>` (only its options, `multiple` as chips); options from the page or from a server with `src`

## Usage

```html
<u2-combobox>
    <select name=color multiple aria-label=Color>
        <option>red
        <option>green
        <option>blue
    </select>
</u2-combobox>
```

```css
u2-combobox .-active {
    background: var(--color-3);
}
```

## API

The native field inside decides, and keeps the value: forms, `required`, reset and a page without JavaScript work as usual.

| Inside | Behavior |
|---|---|
| `<input>` | free text, the list suggests (`list=…` or a `<datalist>` inside). As in the browser, the field gets the `value` of the option |
| `<select>` | one of its options; anything else typed is taken back. Cleared only if there is an option with an empty value, its text is the placeholder |
| `<select multiple>` | several, shown as chips |
| nothing | an `<input>` is created, from `name`, `value`, `list`, `placeholder` and `required` of the element. Without JavaScript there is no field |

The server has to check the value in any case.

### Options from a server

`src` returns JSON. With `{query}` in the address the server searches, without it everything is loaded once and filtered here.

```json
[{ "value": 131, "label": "Authentication", "description": "Superuser › Security", "image": "/lock.svg", "group": "Backend", "disabled": false }]
```

| | |
|---|---|
| `value`, `label`, `disabled` | as of an `<option>`; without `label` the value is shown |
| `description` | a second line, e.g. where it belongs |
| `image` | address of a small picture |
| `group` | title over all options that have the same |
| `html` | instead of label, description and image, to design the option yourself. Sanitized with `setHTML()`; a browser without it shows the others. The `label` is still needed |

Usual answers of other services are understood too: plain strings, `id` for `value`, `name` or `text` for `label`,
the list in `results`, `items` or `data`, and OpenSearch suggestions (`["query", ["value", …], ["description", …]]`).
For anything else use `source`. Another server has to allow it (CORS), and gets to know what is typed.

**Only the value is known:** `<option value=146 selected></option>`. The source is asked for the value and the option with exactly this one names it, so let your search find values too. This costs a request; better put the text there if you have it.

Only selected options are added to the `<select>`. Without JavaScript only the options in the page can be chosen, so put the selected ones there, and the most likely others.

```html
<u2-combobox src="/api/users?q={query}">
    <select name=user><option value=7 selected>Anna</select>
</u2-combobox>
```

Or a function, which may be async:

```js
combobox.source = (query, { signal }) => api.users.get({ search: query }, { signal });
```

### JavaScript

| | |
|---|---|
| `value` | the value of the native field |
| `values` | all of them as an array of strings, for `<select multiple>` |
| `source` | your own search, see above |
| `form` | the form of the native field, or `null` |
| `open()`, `close()`, `focus()` | `open()` focuses the field too |
| `sync()` | shows the selection again after a script changed it in the native `<select>`. Not needed after `value` or `values`, an `input` or `change` event, or changed options |

As with native fields, setting a value reports nothing, and a `<select>` only takes values it has an option for.

**Events:** `input` and `change` of the native field, they bubble.

**Keys:** arrows open and move, Enter chooses, Escape closes (only the list, not a dialog around it), Alt+Up/Down opens and closes, Backspace removes the last chip.

### CSS

| | |
|---|---|
| `u2-combobox` | the width; on a `<select>` it is the whole box: give it the border and background your inputs have |
| `.-label`, `.-description`, `.-image` | the parts of an option that has a description or an image |
| `.-popup`, `.-group`, `.-message` | the list, the title of a group, "nothing found" and the like |
| `[role=option]`, `.-active`, `[aria-selected=true]` | an option, the one Enter takes, a chosen one |
| `.-chip` | a chosen one of several. Its button ignores what a page sets for every `button`: select it by an id, e.g. `#page .-chip > button` |
| `::highlight(u2-combobox)` | what was typed, in the options |

An `<input>` inside keeps the styles of the page, except for its width.
The text field on a `<select>` is not to be styled: it takes font, color and the like from `u2-combobox`.

### With other modules

`u2-disableif` belongs on the native field. `u2-confirm` works as with any form.
In `u2-fields` give the native field an `aria-label`: its label is not read to screen readers.
`u2-store` restores a `<select>` without telling: the choice may be set but not shown.

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/combobox/combobox.css" rel=stylesheet>
<script type=module>
import U2Combobox from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/combobox/combobox.js";
customElements.define("u2-combobox", U2Combobox);
</script>
```

## Demos

[combinations.html](https://gcdn.li/u2ui/u2@main/el/combobox/tests/combinations.html)  
[test.html](https://gcdn.li/u2ui/u2@main/el/combobox/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/el/combobox/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

