# &lt;u2-tooltip&gt; - element
Bind to target as child or via aria-labelledby

## Features

- [x] hover or focus
- [x] if it has `tabindex="-1"`, it will not disappear when hovered
- [x] position: top, right, bottom, left
- [x] will stay inside the viewport
- [x] event "u2-tooltip-show" when shown

## Usage

```html
<button>
    Tooltip
    <u2-tooltip>
        now you see me
    </u2-tooltip>
</button>
```

```css
u2-tooltip {
    pointer-events:auto;
    background:#a09;
}
```

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/tooltip/tooltip.css" rel=stylesheet>
<script type=module>
import U2Tooltip from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/tooltip/tooltip.js";
customElements.define("u2-tooltip", U2Tooltip);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/el/tooltip/tests/test.html)  
[position-anchor.experiments.html](https://gcdn.li/u2ui/u2@main/el/tooltip/tests/position-anchor.experiments.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/el/tooltip/tests/minimal.html)  

## Todo

- popover when supported by browsers.

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

