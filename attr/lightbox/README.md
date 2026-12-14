# [u2-lightbox] - attribute
Link an image to a lightbox. `<a u2-lightbox=group1 src="image.jpg">`

## Usage

```html
<a u2-lightbox=group1 href="https://picsum.photos/seed/10/1000/800">
    <img src="https://picsum.photos/seed/10/100/100" alt="Alt Text" width="100" height="100">
</a>
```

## Install

```html
<script type=module>
import { customAttributes } from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/js/customAttribute/customAttribute.js";
import lightbox from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/attr/lightbox/lightbox.js";
customAttributes.define("u2-lightbox", lightbox);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/attr/lightbox/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/attr/lightbox/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

