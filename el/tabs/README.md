# &lt;u2-tabs&gt; - element
Turns HTML structures with headings into an interactive, tabbed interface, using the content between headings as each tab’s content.

## Features

- Minimal
- Use markup as usual
- Navigateable through keys
- Content is searchable (using `hidden=until-found`)

## Usage

```html
<u2-tabs>
    <h4>Tab 1</h4>
    <article>
        Content 1, consectetur adipisicing elit, sed do eiusmod tempor 
        incididunt ut labore et dolore magna aliqua.
    </article>
    <h4>Tab 2</h4>
    <article>
        Content 2, lorem ipsum dolor sit amet, consectetur adipisicing elit
        sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
    </article>
</u2-tabs>
```

```css
u2-tabs {
    max-height:30rem;
}
```

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/tabs/tabs.css" rel=stylesheet>
<script type=module>
import U2Tabs from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/tabs/tabs.js";
customElements.define("u2-tabs", U2Tabs);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/el/tabs/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/el/tabs/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

