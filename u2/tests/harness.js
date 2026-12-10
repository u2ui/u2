/* Test harness for u2. Tests run in a real browser, one page per test file (see run.html).
 *
 *   import { test, truthy, equal, fixture, until } from '../../../u2/tests/harness.js';
 *   import U2Tabs from '../tabs.js';
 *   customElements.define('u2-tabs', U2Tabs); // an element only exports its class
 *   test('selects the first tab', async () => {
 *       const tabs = fixture('<u2-tabs><h2>a</h2><div>A</div></u2-tabs>');
 *       await until(() => tabs.selected === 0);
 *   });
 *
 * A test fails when it throws, rejects, times out, or when an uncaught error or an unhandled
 * rejection happens while it runs. A known bug is a test.todo(): it runs and is shown, but does not
 * fail the suite, and it is reported once it passes, so the todo can become a test. */

const tests = [];
let current = null; // the running test, for errors that happen while it runs

export function test(name, run) { tests.push({ name, run }); }
/** A known bug or gap: expected to fail. */
test.todo = (name, run) => tests.push({ name, run, todo: true });
/** Not run, e.g. because the browser lacks a feature: test.skip(!('x' in y), 'name', fn). */
test.skip = (skip, name, run) => tests.push({ name, run, skip: !!skip });


/* assertions */

export function truthy(value, message = 'expected a truthy value') {
    if (!value) throw new Error(`${message}; received ${show(value)}`);
}
/** Same value (Object.is), or the same JSON for objects and arrays. */
export function equal(actual, expected, message = 'values differ') {
    if (Object.is(actual, expected)) return;
    if (typeof actual === 'object' && actual && serial(actual) === serial(expected)) return;
    throw new Error(`${message}; expected ${show(expected)}, received ${show(actual)}`);
}
/** A number within tolerance, for measured pixels and timings. */
export function near(actual, expected, message = 'not near enough', tolerance = .5) {
    if (!(Math.abs(actual - expected) <= tolerance)) throw new Error(`${message}; expected ${expected} ±${tolerance}, received ${actual}`);
}
export function throws(run, ErrorType = Error, message = `expected ${ErrorType.name} to be thrown`) {
    try { run(); } catch (error) {
        if (error instanceof ErrorType) return error;
        throw new Error(`${message}; received ${error?.constructor?.name}: ${error?.message}`);
    }
    throw new Error(message);
}


/* dom */

const roots = new Set();
/** Markup in the document, removed after the test. Returns its first element; its parent holds all of it.
 *  Parsed in place, as on a page: elements are connected when they upgrade. */
export function fixture(html = '') {
    const root = document.createElement('div');
    root.dataset.u2Fixture = '';
    document.body.append(root);
    root.innerHTML = html;
    roots.add(root);
    return root.firstElementChild ?? root;
}

/** Waits until fn() returns something truthy (checked every frame) and returns it.
 *  The message may be a function, to report the state at the timeout. */
export async function until(fn, message = 'condition not met', ms = 2000) {
    const end = performance.now() + ms;
    for (;;) {
        const value = await fn();
        if (value) return value;
        if (performance.now() > end) throw new Error(`${typeof message === 'function' ? message() : message} (after ${ms}ms)`);
        await frame();
    }
}
export const tick = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
export const frame = () => new Promise(resolve => requestAnimationFrame(() => resolve()));

/** Dispatches a keydown (and keyup) as a user would type it; returns the keydown event. */
export function key(target, key, init = {}) {
    const options = { key, code: codes[key] ?? key, bubbles: true, composed: true, cancelable: true, ...init };
    const down = new KeyboardEvent('keydown', options);
    target.dispatchEvent(down);
    target.dispatchEvent(new KeyboardEvent('keyup', options));
    return down;
}
const codes = { ' ': 'Space', Enter: 'Enter', Escape: 'Escape', Tab: 'Tab', Home: 'Home', End: 'End',
    ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight',
    PageUp: 'PageUp', PageDown: 'PageDown' };

/** Real input, as a user makes it (trusted events: :hover, native drag and drop, pointer capture, typing):
 *  the runner (u2/tools/test.mjs) performs it in the browser. In a browser without the runner,
 *  user.available is false: test.skip(!user.available, …). Coordinates are viewport pixels. */
let inputs = 0;
const pendingInputs = new Map();
globalThis.u2UserDone = (id, error) => { pendingInputs.get(id)?.(error); pendingInputs.delete(id); };
const perform = steps => new Promise((resolve, reject) => {
    if (!globalThis.u2User) return reject(new Error('no real input here: run it with node u2/tools/test.mjs'));
    const id = ++inputs;
    pendingInputs.set(id, error => error ? reject(new Error(error)) : resolve());
    globalThis.u2User(JSON.stringify({ id, steps }));
}).then(frame);
const inView = el => { const r = el.getBoundingClientRect(); return r.top >= 40 && r.left >= 0 && r.bottom <= innerHeight - 40 && r.right <= innerWidth; };
/** The middle of the element, scrolled into view; or a point given relative to its box (0..1). */
function point(el, [fx, fy] = [.5, .5], scroll = true) {
    if (scroll && !inView(el)) el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); // near an edge, input may miss it
    const r = el.getBoundingClientRect();
    return [r.left + r.width * fx, r.top + r.height * fy];
}
const held = (modifiers, steps) => {
    const keys = Object.entries({ Shift: modifiers.shift, Control: modifiers.ctrl, Alt: modifiers.alt, Meta: modifiers.meta }).filter(([, on]) => on).map(([k]) => k);
    return [...keys.map(key => ({ key, down: true })), ...steps, ...keys.reverse().map(key => ({ key, up: true }))];
};
export const user = {
    get available() { return !!globalThis.u2User; },
    /** whether a native drag ends with a drop (WebDriver BiDi in Firefox starts the drag, but never drops) */
    get drops() { return !!globalThis.u2User && globalThis.u2UserDrops !== false; },
    /** whether the runner can send push messages and background syncs to a service worker (Chrome) */
    get workerEvents() { return !!globalThis.u2User && !!globalThis.u2UserWorkerEvents; },
    /** a push message (an object is sent as JSON) to the service worker of a scope */
    push: (scope, data) => perform([{ worker: { scope, push: data } }]),
    /** a background sync with this tag to the service worker of a scope */
    sync: (scope, tag) => perform([{ worker: { scope, sync: tag } }]),
    hover: (el, at) => perform([{ move: point(el, at) }]),
    click: (el, { button = 0, count = 1, at, ...modifiers } = {}) =>
        perform(held(modifiers, [{ move: point(el, at) }, ...Array.from({ length: count }, () => [{ down: button }, { up: button }]).flat()])),
    press: (key, modifiers = {}) => perform(held(modifiers, [{ key, down: true }, { key, up: true }])),
    type: text => perform([{ text }]),
    /** press at `from`, move in steps to `to` (an element or [x, y]), release */
    drag: (from, to, { steps = 10, at, button = 0 } = {}) => {
        const [x0, y0] = point(from, at), [x1, y1] = Array.isArray(to) ? to : point(to, undefined, false); // scrolling now would move the start
        return perform([{ move: [x0, y0] }, { down: button }, { pause: 30 },
            ...Array.from({ length: steps }, (_, i) => ({ move: [x0 + (x1 - x0) * (i + 1) / steps, y0 + (y1 - y0) * (i + 1) / steps] })),
            { pause: 100 }, { move: [x1, y1 + 1] }, { pause: 100 }, { up: button }]); // a moment over the target, as a hand has: the browser settles the drop target
    },
    /** raw steps for anything else */
    perform,
};

/** Records console output of the given types until the test ends. */
export function watchConsole(...types) {
    const calls = [];
    for (const type of types.length ? types : ['error', 'warn']) {
        const original = console[type];
        console[type] = (...args) => calls.push({ type, args, text: args.map(String).join(' ') });
        cleanups.push(() => console[type] = original);
    }
    return calls;
}
const cleanups = [], eachCleanups = [];
/** Runs fn after the current test, passed or not (restore globals, close popovers …).
 *  Called at the top of a test file, outside a test: after every test. */
export const after = fn => (current ? cleanups : eachCleanups).push(fn);


/* run */

addEventListener('error', e => {
    // reported when a ResizeObserver callback resizes what it observes (u2-responsive measures, adapts,
    // measures again): the rest is delivered in the next frame, nothing is lost
    if (/^ResizeObserver loop/.test(e.message)) return;
    current?.errors.push(e.error ?? new Error(e.message));
});
addEventListener('unhandledrejection', e => current?.errors.push(e.reason));

const TIMEOUT = 8000;

/** Runs the collected tests one after another, lists them in `output` and reports the result:
 *  document.documentElement.dataset.result (passed | failed) and globalThis.u2TestResult. */
export async function run(output) {
    const result = { passed: 0, failed: 0, todo: 0, skipped: 0, total: tests.length, failures: [], fixed: [] };
    for (const item of tests) {
        let state, error;
        if (item.skip) state = 'skip';
        else {
            current = { errors: [] };
            try {
                let timer;
                const timeout = new Promise((_, reject) => timer = setTimeout(() => reject(new Error(`timeout after ${TIMEOUT}ms`)), TIMEOUT));
                await Promise.race([item.run(), timeout]).finally(() => clearTimeout(timer));
                await frame(); // errors of what the test triggered last
                if (current.errors.length) throw current.errors[0];
            } catch (e) {
                error = e ?? new Error('rejected without a reason');
                const cause = current.errors.find(x => x !== error); // often the reason a condition was never met
                if (cause) error = new Error(`${message(error)} — and before: ${message(cause)}`);
            }
            current = null;
            await cleanup();
            state = item.todo ? (error ? 'todo' : 'fixed') : (error ? 'fail' : 'pass');
        }
        if (state === 'pass') result.passed++;
        if (state === 'fail') result.failures.push({ name: item.name, message: message(error) });
        if (state === 'todo') result.todo++;
        if (state === 'fixed') result.fixed.push(item.name);
        if (state === 'skip') result.skipped++;
        if (state === 'fail') console.error(item.name, error);
        const li = document.createElement('li');
        li.className = '-' + state;
        li.textContent = `${state.toUpperCase().padEnd(5)} ${item.name}${error ? ' — ' + message(error) : ''}`;
        output?.append(li);
    }
    result.failed = result.failures.length;
    globalThis.u2TestResult = result;
    document.documentElement.dataset.result = result.failed ? 'failed' : 'passed';
    return result;
}

async function cleanup() {
    if (globalThis.u2Coverage) await perform([{ coverage: true }]).catch(() => {}); // the runner measures before frames and workers go
    for (const fn of [...cleanups.splice(0).reverse(), ...eachCleanups]) try { await fn(); } catch (e) { console.error('cleanup', e); }
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.();
    for (const el of document.querySelectorAll(':popover-open')) el.hidePopover();
    for (const el of document.querySelectorAll('dialog[open]')) el.close();
    for (const root of roots) root.remove();
    roots.clear();
    await document.activeViewTransition?.finished.catch(() => {}); // while one runs, its overlay takes every pointer event
    await frame();
}

/** The message, and where it was thrown if that is not a test file: an error of a module under test. */
const message = error => {
    const text = error?.message ?? String(error);
    const at = String(error?.stack ?? '').match(/(?:https?:\/\/[^/]+)?\/u2\/([^\s)]+?:\d+)(?::\d+)?/)?.[1];
    return at && !/\.test\.js|harness\.js/.test(at) ? `${text} (at ${at})` : text;
};
const serial = value => { try { return JSON.stringify(value); } catch { return null; } };
const show = value => typeof value === 'string' ? JSON.stringify(value) : serial(value) ?? String(value);
