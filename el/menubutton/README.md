# &lt;u2-menubutton&gt; - element
Buttons with options

## Usage

```html
<u2-menubutton>
    <button>more...</button>
    <menu>
        <li><button>Do this</button>
        <li><button>Do that other thing</button>
    </menu>
</u2-menubutton>
```

```css
u2-menubutton menu {
    box-shadow:var(--shadow);
    border:none;
}
```

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/menubutton/menubutton.css" rel=stylesheet>
<script type=module>
import U2Menubutton from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/menubutton/menubutton.js";
customElements.define("u2-menubutton", U2Menubutton);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/el/menubutton/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/el/menubutton/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

