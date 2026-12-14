# <u2-calendar> - element  (BETA)
Calendar / month view component, use `<u2-calendar-item>` as children

> Status: BETA — experimental. API and markup may change.

## Features

- month view, always six weeks: every month has the same height
- lightweight layout and styling
- supports `u2-calendar-item` children with `start` and `end` attributes
- events rendered as colored bars spanning multiple days
- `end` is exclusive; a one-day all-day entry ends on the following date
- timed entries use the browser's time zone; date-only entries remain calendar dates
- `range` returns the visible `{ start, end }` dates; `rangechange` emits them after rendering
- links inside items remain keyboard-accessible links in the calendar bars
- item content, including icons, is cloned as DOM nodes rather than interpreted as HTML text
- performat and responsive using css grid

## Usage

```js
u2Calendaritem2.addEventListener('click',()=>{
  alert('Demo 2 clicked')
})
```

```html
<u2-calendar date="2025-10-01">
    <u2-calendar-item start="2025-10-09">Demo</u2-calendar-item>
    <u2-calendar-item start="2025-10-19" end="2025-10-23" id="u2Calendaritem2">Demo 2</u2-calendar-item>
</u2-calendar>
  
```

```css
u2-calendar {
  font-size:10px;
}
u2-calendar-item {
  background-color:var(--color, orange);
  &:hover {
    background-color:var(--color-dark, red);
  }
}
```

## Install

```html
<link href="https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/calendar/calendar.css" rel=stylesheet>
<script type=module>
import U2Calendar, { U2CalendarItem } from "https://cdn.jsdelivr.net/gh/u2ui/u2@main/el/calendar/calendar.js";
customElements.define("u2-calendar", U2Calendar);
customElements.define("u2-calendar-item", U2CalendarItem);
</script>
```

## Demos

[test.html](https://gcdn.li/u2ui/u2@main/el/calendar/tests/test.html)  
[minimal.html](https://gcdn.li/u2ui/u2@main/el/calendar/tests/minimal.html)  

## Todo

- expose public API for navigating months (prev/next)
- accessibility improvements
- add more examples and docs

## About

- MIT License, Copyright (c) 2022 <u2> (like all repositories in this organization) <br>
- Suggestions, ideas, finding bugs and making pull requests make us very happy. ♥

