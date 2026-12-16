# [u2-ambience] - attribute
Shares the colors of the visible image inside as `--u2-ambience-1..5` and `-accent`. `u2-ambience=".selector"` picks the source

## Features

- Palette and accent color
- Source: the first visible `img`, `video` or `canvas` inside, or the one the selector in the value finds
- Follows the visible slide or tab: hidden ones (`hidden`, `aria-hidden=true`, or inside such) give no color
- Reads again when the source changes or loads a new `src`

## Usage

```html
<figure u2-ambience style="background:linear-gradient(var(--u2-ambience-1), var(--u2-ambience-2), var(--u2-ambience-3)); color:contrast-color(var(--u2-ambience-3)); padding:1rem;">
    <img src="https://raw.githubusercontent.com/u2ui/u2/main/el/parallaxbg/tests/bg.jpg" alt="Landscape" crossorigin=anonymous width=80>
    <figcaption>Colored by its image</figcaption>
</figure>
```

## API

The value: a selector for the source, relative to the element (`u2-ambience=".cover"`, `u2-ambience="video"`).
Empty: the first presented `img`, `video` or `canvas` inside.

Custom properties, set on the element once the source is read (undefined before, use a fallback):

- `--u2-ambience-1` … `--u2-ambience-5`: five distinct colors, ranked by area and colorfulness: a colorful field before a larger gray sky (the last one repeats if there are fewer)
- `--u2-ambience-accent`: the most vivid color covering at least 2% of the image

Event `u2-ambience.change` (bubbles), `detail`: `{palette, accent}`, each `{color, share}`.

A source from another origin needs `crossorigin=anonymous` (and the server's CORS header), otherwise its pixels can not be read.
A readable text color on them: `contrast-color(var(--u2-ambience-1))`.
To transition the colors, register the properties with `@property`.

## Install

```html
<script type=module>
import { customAttributes } from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/js/customAttribute/customAttribute.js";
import ambience from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/attr/ambience/ambience.js";
customAttributes.define("u2-ambience", ambience);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/attr/ambience/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/attr/ambience/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

