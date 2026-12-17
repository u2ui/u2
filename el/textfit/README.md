# &lt;u2-textfit&gt; - element
Exactly fit text

## Features

- **Optical edge-to-edge fit**: Measures real glyph ink bounds (`actualBoundingBoxLeft`/`Right`) and compensates left sidebearings so text sits flush on both sides.
- **Flush top alignment**: Uses `text-box: trim-both cap text` so headlines align flush with adjacent images or boxes while keeping descender space for stacked lines.
- **CSS-first sizing**: Sets `--js-font-size` instead of overriding `font-size`, allowing `clamp()` and custom min/max bounds in CSS.
- **Typography & box aware**: Respects `padding`, `border`, `letter-spacing`, `word-spacing`, and `font-variant-caps` — in fixed (`px`, `rem`, `%`) and `em` units, solved in a single pass without oscillation.
- **Reactive & progressive**: Refits automatically on resize, webfont load, `contenteditable` input, and programmatic text changes; without JS, text wraps normally without overflowing.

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

## Limits

The text is measured as a single line in the font of the element itself. Children with their own font or size may overflow, and text with `<br>` gets smaller than necessary.

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

