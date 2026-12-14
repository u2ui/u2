# &lt;u2-buttongroup&gt; - element
A container for grouping buttons together; buttons that don’t have space will be moved into a dropdown menu.

## Usage

```html
<u2-buttongroup>
    <button type=button>Button</button>
    <button type=button>Group</button>
    <button type=button>Demo</button>
</u2-buttongroup>
```

```css
u2-buttongroup:focus-within {
    border-color: green;
}
```

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/buttongroup/buttongroup.css" rel=stylesheet>
<script type=module>
import U2Buttongroup from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/buttongroup/buttongroup.js";
customElements.define("u2-buttongroup", U2Buttongroup);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/el/buttongroup/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/el/buttongroup/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

