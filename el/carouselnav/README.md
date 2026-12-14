# &lt;u2-carouselnav&gt; - element
Carousel navigation element for u2-carousel. (beta)

## Usage

```html
<u2-carouselnav></u2-carouselnav>
<u2-carousel>
    <div>Item 1</div>
    <div>Item 2</div>
    <div>Item 3</div>
</u2-carousel>
```

```css
u2-carouselnav > * {
    transition:.3s;
}
u2-carouselnav > .-active {
    transform:scale(1.2);
}
```

## Install

```html
<script type=module>
import U2CarouselNav from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/carouselnav/carouselnav.js";
customElements.define("u2-carouselnav", U2CarouselNav);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/el/carouselnav/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/el/carouselnav/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

