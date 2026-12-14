# .u2-flex - class
Most wanted flexbox case

## Features

- Wrap by default
- Gaps by default (1rem)

## Usage

```html
<div class=u2-flex>
    <div>Flexbox layout</div>
    <div>Item 2</div>
    <div>Item 3</div>
    <div>Item 4</div>
    <div>Item 5</div>
</div>
```

```css
.u2-flex {
    --u2-Gap:1rem;
    --u2-Row-gap:2rem;
}
.u2-flex > * {
    border:1px solid;
    padding:2rem;
}
```

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/class/flex/flex.css" rel=stylesheet>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/class/flex/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/class/flex/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

