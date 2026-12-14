# .u2-stack - class
Vertical stack layout with consistent gap

## Features

- Stacks children vertically (`flex-direction: column`, no wrap)
- Consistent gap (`--u2-Gap`, defaults to `var(--gap, 1rem)`)
- Resets direct children margins

## Usage

```html
<div class=u2-stack>
    <div>Item 1</div>
    <div>Item 2</div>
    <div>Item 3</div>
</div>
```

```css
.u2-stack {
    --u2-Gap: 1.5rem;
}
```

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/class/stack/stack.css" rel=stylesheet>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/class/stack/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/class/stack/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization)
