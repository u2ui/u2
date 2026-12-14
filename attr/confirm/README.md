# [u2-confirm] - attribute
Shows a confirmation dialog on clicks or before form submits and only proceeds if confirmed.

## Features

- Interrupts form submit and requestSubmit
- Interrupts click on button
- Uses native Dialog-Element (unstyled)
- Has a translated default confirm text
- Lightweight

## Usage

```html
<form u2-confirm="Save name?" target=_blank>
    <input name=name>
    <button>confirm</button>
</form>
```

## Install

```html
<script type=module>
import { customAttributes } from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/js/customAttribute/customAttribute.js";
import confirm from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/attr/confirm/confirm.js";
customAttributes.define("u2-confirm", confirm);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/attr/confirm/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/attr/confirm/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

