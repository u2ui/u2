# &lt;u2-splitpanel&gt; - element
A container that can be split horizontally or vertically. Drag a divider or focus it with Tab. The arrow keys move it by 1% of the container along its axis. Hold Shift for 10% or Ctrl for 1 px. Home and End resize the preceding panel to its minimum and maximum.

## Usage

```html
<u2-splitpanel style="height:100%">
    <div>splitpanel</div>
    <u2-splitpanel vertical>
        <div>splitpanel</div>
        <div>splitpanel</div>
    </u2-splitpanel>
</u2-splitpanel>
```

```css
u2-splitpanel > :not(u2-splitpanel) {
    padding:1rem;
    background: #f8f8f8;
}
```

## API

### Attributes

| Attribute | Type | Description |
|-----------|------|-------------|
| `vertical` | boolean | Split vertically (top/bottom) instead of horizontally (left/right) |

### Parts

| Part | Description |
|------|-------------|
| `divider` | The draggable separator between panels. |

### CSS Custom Properties

| Property | Default | Description |
|----------|---------|-------------|
| `--size` | `0.3em` | Width/height of the divider |

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/splitpanel/splitpanel.css" rel=stylesheet>
<script type=module>
import U2Splitpanel from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/splitpanel/splitpanel.js";
customElements.define("u2-splitpanel", U2Splitpanel);
</script>
```

## Demos

[Size limits, RTL and keyboard controls](tests/resize.html)

[tests.html](https://gcdn.li/u2ui/u2@main/el/splitpanel/tests/tests.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/el/splitpanel/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

