# Tests

Automated tests run in real browsers. Every module may have one test file:
`<category>/<name>/tests/<name>.test.js`. The other pages in `tests/` are demos.

```sh
npm test                                   # all, headless Chrome and Firefox
node u2/tools/test.mjs tabs dialog         # files whose path contains "tabs" or "dialog"
node u2/tools/test.mjs --browser=chrome    # chrome | firefox
node u2/tools/test.mjs --tz=Asia/Tokyo     # another time zone (default Europe/Zurich)
node u2/tools/test.mjs --browser=chrome --coverage   # covered share per source file (Chrome; frames and service workers included)
node u2/tools/test.mjs --coverage --uncovered tabs   # … with the uncovered line ranges
```

In a browser: [run.html](run.html) runs all of them, `run.html?el/tabs/tests/tabs.test.js` one file.
Focus tests need the window to have the focus.
The runner also serves a sibling item.js checkout (`../nuxodin/item.js`) where it exists, for `u2-out` and `u2-tree` `bindItem()`; without it those tests are skipped. Chart engine tests need their CDNs and are skipped offline.

The runner needs no npm package and no web server: it serves the repo itself and drives
Chrome over CDP, Firefox over WebDriver BiDi, with a fixed locale (en-US), time zone and viewport.
Native dialogs are dismissed and reported.

```js
import { test, truthy, equal, fixture, until } from '../../../u2/tests/harness.js';
import U2Tabs from '../tabs.js';
customElements.define('u2-tabs', U2Tabs); // an element only exports its class

test('a click selects its tab', async () => {
    const tabs = fixture('<u2-tabs><h2>A</h2><p>a</p><h2>B</h2><p>b</p></u2-tabs>');
    tabs.tabs[1].click();
    equal(tabs.selected, 1);
});
test.todo('a known bug: runs, is listed, does not fail the suite', () => {});
test.skip(!('Touch' in window), 'needs touch events', () => {});
```

- `fixture(html)`: markup in the document, parsed in place, removed after the test; returns its first element
- `until(fn, message, ms)`: waits until `fn()` is truthy, checked every frame
- `truthy`, `equal` (also by JSON), `near` (pixels), `throws`
- `key(target, key, init)`, `tick(ms)`, `frame()`
- `watchConsole(...types)`: records console output during the test
- `after(fn)`: cleanup after the test, at the top of a file after every test

Real input, as a user makes it (trusted events: `:hover`, native drag and drop, pointer capture,
typing), performed by the runner; in a browser without it `user.available` is false:

```js
test.skip(!user.available, 'hover shows it', async () => { await user.hover(el); });
await user.click(el, { shift: true }); await user.type('text'); await user.press('Enter');
await user.drag(item, target);   // test.skip(!user.drops, …): Firefox never drops a native drag
```

Accessibility of rendered markup, through shadow roots (`a11y.js`): roles, aria values, id
references, duplicate ids, focus inside `aria-hidden`, required context, focusability, and
accessible names: as Chrome computes them, elsewhere by the accname steps of `accessibleName()`.
`accessible(el)` throws with every violation.

A test fails when it throws, times out, or when an uncaught error or an unhandled rejection
happens while it runs. A `test.todo` that passes is reported, so it can become a test.

[contract.test.js](contract.test.js) checks what every module promises: its files match
`projects.json`, every element survives upgrade, `createElement`, connect, disconnect and
reconnect, has the members of its manifest, and every attribute survives unexpected markup.
