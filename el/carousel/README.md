# &lt;u2-carousel&gt; - element
Simple carousel component

## Features

- css only fallback
- no unnecessary css, style it yourself!
- keyboard navigation
- play / stop
- stops playing if focus is inside
- slide on focus (eg. inputs inside)
- 3 Modes (slide, scroll, fade)
- light-weight

## Usage

```html
<u2-carousel autoplay controls>
    <div>Carousel<br>Demo<br>Item 1</div>
    <div>Item 2</div>
</u2-carousel>
```

```css
u2-carousel {
    background:var(--color-light);
}
u2-carousel > :not([slot]) {
    padding:3rem;
    text-align:center;
}
```

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/carousel/carousel.css" rel=stylesheet>
<script type=module>
import U2Carousel from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/carousel/carousel.js";
customElements.define("u2-carousel", U2Carousel);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/el/carousel/tests/test.html)  
[nested.html](https://gcdn.li/u2ui/u2@main/el/carousel/tests/nested.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/el/carousel/tests/minimal.html)  
[experiments.html](https://gcdn.li/u2ui/u2@main/el/carousel/tests/experiments.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

