# &lt;u2-video&gt; - element
Video-element with controls and keyboard shortcuts.

## Usage

```html
<u2-video controls keyboard-shortcuts playback-speed
          src="https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4">
</u2-video>
```

```css
u2-video {
    font-size:13px;
    color:pink;
    border-radius: 1rem;
    box-shadow:0 0 1rem #0008;
    --gap:.5em;
}
```

## Install

```html
<script type=module>
import U2Video from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/video/video.js";
customElements.define("u2-video", U2Video);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/el/video/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/el/video/tests/minimal.html)  

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

