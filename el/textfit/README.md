# &lt;u2-textfit&gt; - element
Exactly fit text

## Usage

```html
<u2-textfit>
    <span contenteditable>Textfit</span>
</u2-textfit>
```

```css
u2-textfit {
    font-size: clamp(20px, var(--js-font-size), 400px);
}
```

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/textfit/textfit.css" rel=stylesheet>
<script type=module>
import U2Textfit from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/textfit/textfit.js";
customElements.define("u2-textfit", U2Textfit);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/el/textfit/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/el/textfit/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

