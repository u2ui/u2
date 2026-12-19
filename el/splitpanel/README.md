# &lt;u2-splitpanel&gt; - element
Arrange two or more resizable panels side by side or stack them with `vertical`.

## Features

- Drag a divider or use the keyboard to resize the two adjacent panels.
- Nest splitpanels to combine rows and columns.
- Set minimum and maximum panel sizes with CSS.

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

### Layout and sizing

Each direct child is a panel. By default the panels sit side by side. Add the boolean attribute `vertical` to stack them from top to bottom.

Give the outer splitpanel a height, or let a grid or flex layout size it. The component uses size containment, so its contents do not determine its height. A percentage height needs a parent with a definite height.

Use `min-width` and `max-width` on individual panels to limit their width. Use `min-height` and `max-height` for stacked panels.

Resizing writes percentage values to each panel’s inline `flex-basis`. The browser applies the CSS limits when the container changes size. The component assigns the children’s `slot` attributes automatically.

### Keyboard

Press Tab or Shift + Tab to focus a divider. Give the preceding panel an `aria-label` to name its divider.

| Key | Action |
| --- | --- |
| ← / → | Move left or right by 1% of the container width, including in RTL layouts. |
| ↑ / ↓ | Move up or down by 1% of the container height in a stacked layout. |
| Shift + arrow | Move by 10% of the container size. |
| Ctrl + arrow | Move by one CSS pixel. |
| Home / End | Set the preceding panel to its minimum or maximum size. |

Try the [size limits, RTL and keyboard demo](tests/resize.html) to see the panel sizes update as you move a divider.

### Styling

Use `::part(divider)` to style the separators. Set `--size` on the part to change its thickness (default `0.3em`). To style every level, use `u2-splitpanel::part(divider)`.

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/splitpanel/splitpanel.css" rel=stylesheet>
<script type=module>
import U2Splitpanel from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/splitpanel/splitpanel.js";
customElements.define("u2-splitpanel", U2Splitpanel);
</script>
```

## Demos

[tests.html](https://gcdn.li/u2ui/u2@main/el/splitpanel/tests/tests.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/el/splitpanel/tests/minimal.html)  
[resize.html](https://gcdn.li/u2ui/u2@main/el/splitpanel/tests/resize.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

