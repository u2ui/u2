# &lt;u2-chart&gt; - element
Renders a chart from html like `<table>` or `<dl>` elements. `<u2-chart type="pie"><table>...`

## Usage

```html
<u2-chart type="pie">
    <dl>
        <dt>Apples</dt>
        <dd>10 pieces</dd>

        <dt>Bananas</dt>
        <dd>12 pieces</dd>

        <dt>Oranges</dt>
        <dd>8 pieces</dd>
    </dl>
</u2-chart>
```

```css
u2-chart {
    max-width:20rem;
    margin:auto;
}
```

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/chart/chart.css" rel=stylesheet>
<script type=module>
import U2Chart from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/chart/chart.js";
customElements.define("u2-chart", U2Chart);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/el/chart/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/el/chart/tests/minimal.html)  
[changeAttributes.html](https://gcdn.li/u2ui/u2@main/el/chart/tests/changeAttributes.html)  
[engines.html](https://gcdn.li/u2ui/u2@main/el/chart/tests/engines.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

