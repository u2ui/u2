# [u2-store] - attribute
Persists form/input values in sessionStorage or localStorage (form[id] / input[name] as keys)

## Features

Automatically saves and restores form and input values using the browser's storage.  

- Works with any form or individual input elements
- Supports text inputs, checkboxes, radios and (multiple) selects
- Persists values across page reloads
- Handles both form-scoped and global input storage
- Works with custom-elements that support `value` and `name` properties
- Lightweight

Warnings:
- forms need an `id` attribute!
- inputs need a `name` attribute; text-like inputs with a `value` attribute keep their preset value
- password and file inputs are never stored
- sessionStorage is used by default, localStorage needs a privacy-policy cookie "u2-cookiebanner" with a value like `{functional:true}`

## Usage

```html
<input name=username u2-store>
<p>Enter text and refresh the page to see it persist.</p>
```

## Install

```html
<script type=module>
import { customAttributes } from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/js/customAttribute/customAttribute.js";
import store from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/attr/store/store.js";
customAttributes.define("u2-store", store);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/attr/store/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/attr/store/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

