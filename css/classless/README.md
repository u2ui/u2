# classless.css
Applies color vars and minimal styling to plain HTML — buttons, links, typography, background. No classes involved.

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/css/classless/classless.css" rel=stylesheet>
```

## Colors

Set `--color`, the rest is derived from it. It is the same in light and dark mode. If it is too dark for a dark background,
give it a second value; everything derived follows:

```css
html { --color: light-dark(#0f3d2e, #4fbf95); }
```

There are eleven steps, `--color-0` to `--color-10`. 0 is the page, 5 is `--color`, 10 is the text. Smaller goes toward
the background, larger toward the text, in light and in dark mode:

| Step | For |
|---|---|
| 0 | page (`--color-bg`) |
| 1 | area, card (`--color-area`) |
| 2 | badge, quiet button |
| 3 | track, quiet hover |
| 4 | line |
| 5 | `--color` |
| 6 | hover of `--color` |
| 7 | border of a field |
| 8 | link |
| 9 | muted text |
| 10 | text (`--color-text`) |

`--color-contrast` moves the steps: a higher value makes the light ones lighter and the dark ones darker, 5 stays. The default is 2,
below it a field border or a link can be too weak with a light color. Set it on `html` or on a `[u2-skin]`:

```css
html { --color-contrast: 3; }
```

## Demos

[steps.html](https://gcdn.li/u2ui/u2@main/css/classless/tests/steps.html)  

[list-bullet.html](https://gcdn.li/u2ui/u2@main/css/classless/tests/list-bullet.html)  
[test.html](https://gcdn.li/u2ui/u2@main/css/classless/tests/test.html)  
[aria.html](https://gcdn.li/u2ui/u2@main/css/classless/tests/aria.html)  
[variables.html](https://gcdn.li/u2ui/u2@main/css/classless/tests/variables.html)  
[more.html](https://gcdn.li/u2ui/u2@main/css/classless/tests/more.html)  
[simple.html](https://gcdn.li/u2ui/u2@main/css/classless/tests/simple.html)  

## Resources

https://github.com/picocss/pico  
https://github.com/oxalorg/sakura  
https://github.com/ubershmekel/cssbed  
https://github.com/kognise/water.css  
Collection: https://github.com/dbohdan/classless-css  
https://meowni.ca/posts/monica-dot-css/

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

