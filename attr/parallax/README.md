# [u2-parallax] - attribute
Makes elements scroll at different speeds for a parallax effect.

## Features

- fast!
- easy API
- works for dynamically added elements
- lightweight < 4k minified

## Usage

```html
<div u2-parallax style="--u2-parallax-speed:1.1;">faster</div>
<div u2-parallax style="--u2-parallax-speed:1;">parallax</div>
<div u2-parallax style="--u2-parallax-speed:0.9;">slower</div>
```

```css
[u2-parallax] {
    background:var(--color-light);
    display:inline-block;
    padding:.5rem;
}
```

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/attr/parallax/parallax.css" rel=stylesheet>
<script type=module>
import { customAttributes } from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/js/customAttribute/customAttribute.js";
import parallax from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/attr/parallax/parallax.js";
customAttributes.define("u2-parallax", parallax);
</script>
```

## Demos

[performance.html](https://gcdn.li/u2ui/u2@main/attr/parallax/tests/performance.html)  
[test.html](https://gcdn.li/u2ui/u2@main/attr/parallax/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/attr/parallax/tests/minimal.html)  

## Also interesting

Parallax scrolling Backgrounds
https://github.com/nuxodin/parax-bg

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

