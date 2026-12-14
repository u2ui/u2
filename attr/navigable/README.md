# [u2-navigable] - attribute
Turns dialogs, details, etc. into link-navigable elements with history support.

## Usage

```html
Link to navigable dialog:<br>
<a href="#navigable">open</a>
<dialog u2-navigable id=navigable>
    go back using esc or your browser's back button
</dialog>
```

## Install

```html
<script type=module>
import { customAttributes } from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/js/customAttribute/customAttribute.js";
import navigable from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/attr/navigable/navigable.js";
customAttributes.define("u2-navigable", navigable);
</script>
```

## Demos

[U1TargetObserver.html](https://gcdn.li/u2ui/u2@main/attr/navigable/tests/U1TargetObserver.html)  
[test.html](https://gcdn.li/u2ui/u2@main/attr/navigable/tests/test.html)  
[targetObserver.html](https://gcdn.li/u2ui/u2@main/attr/navigable/tests/targetObserver.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/attr/navigable/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

