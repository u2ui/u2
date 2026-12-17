#!/usr/bin/env node
/* Runs the u2 test suite headless in real browsers, without any npm package.
 *
 *   node u2/tools/test.mjs                       all tests, in every browser found
 *   node u2/tools/test.mjs tabs dialog           only files whose path contains "tabs" or "dialog"
 *   node u2/tools/test.mjs --browser=chrome      chrome | firefox | chrome,firefox
 *   node u2/tools/test.mjs --tz=Asia/Tokyo       time zone (default Europe/Zurich)
 *   node u2/tools/test.mjs --coverage            chrome: executed code per source file (--uncovered: its lines)
 *
 * Test files are <module>/tests/*.test.js (run through u2/tests/run.html) and pages under a tests/
 * folder that report document.documentElement.dataset.result themselves. The repo is served by a
 * small static server at /u2/, so no web server is needed. Chrome is driven over CDP, Firefox over
 * WebDriver BiDi. CHROME and FIREFOX override the executables. Exit code 1 if anything failed. */

import { createServer } from 'node:http';
import { readFile, readdir, stat, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, extname, relative, sep } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SKIP = new Set(['.git', 'node_modules', 'vendor', 'old-stuff', 'experiments']);
const PAGE_TIMEOUT = 90_000;
const WINDOW = '1280,800'; // layout tests measure: the same viewport in every browser
const LOCALE = 'en-US'; // the same results on every machine: browser defaults (navigator.language, Intl) are fixed

const args = process.argv.slice(2);
const option = name => args.find(a => a.startsWith(`--${name}=`))?.split('=')[1];
const filters = args.filter(a => !a.startsWith('--'));
const verbose = args.includes('--verbose');
const COVERAGE = args.includes('--coverage'); // chrome: which code the tests ran, per source file
const TZ = option('tz') ?? 'Europe/Zurich'; // likewise the time zone; --tz=America/New_York checks dates west of UTC


/* files */

async function* walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
        if (SKIP.has(entry.name)) continue;
        const path = join(dir, entry.name);
        if (entry.isDirectory()) yield* walk(path);
        else yield path;
    }
}
/** A .test.js for run.html imports u2/tests/harness.js; others (js/rte) bring their own runner page. */
const HARNESS = join(ROOT, 'u2/tests/harness.js');
const ITEMJS = join(ROOT, '../nuxodin/item.js/');
const usesHarness = (path, source) => [...source.matchAll(/from\s+['"]([^'"]*harness\.js)['"]/g)]
    .some(([, spec]) => join(path, '..', spec) === HARNESS);

async function findTests() {
    const pages = [];
    for await (const path of walk(ROOT)) {
        const rel = relative(ROOT, path).split(sep).join('/');
        if (!rel.split('/').includes('tests')) continue;
        if (rel.endsWith('.test.js')) usesHarness(path, await readFile(path, 'utf8')) && pages.push({ file: rel, url: `u2/tests/run.html?${rel}` });
        else if (rel.endsWith('.html') && rel !== 'u2/tests/run.html' && /dataset\.result|data-result/.test(await readFile(path, 'utf8'))) pages.push({ file: rel, url: rel });
    }
    return pages.filter(p => !filters.length || filters.some(f => p.file.includes(f))).sort((a, b) => a.file.localeCompare(b.file));
}


/* server */

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
    '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif',
    '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.txt': 'text/plain' };

function serve() {
    const server = createServer(async (req, res) => {
        const url = new URL(req.url, 'http://x');
        // el/out loads item.js from a sibling checkout (../nuxodin/item.js), served where it exists
        const [base, prefix] = url.pathname.startsWith('/nuxodin/item.js/') ? [ITEMJS, /^\/nuxodin\/item\.js\//] : [ROOT, /^\/u2\//];
        const path = join(base, decodeURIComponent(url.pathname).replace(prefix, '/'));
        if (!prefix.test(url.pathname) || !path.startsWith(base)) return res.writeHead(404).end();
        try {
            const file = (await stat(path)).isDirectory() ? join(path, 'index.html') : path;
            const body = await readFile(file);
            res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
            res.end(req.method === 'HEAD' ? undefined : body);
        } catch { res.writeHead(404).end(); }
    });
    return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}


/* browsers */

const which = names => names.find(n => { try { return execFileSync('which', [n], { stdio: 'pipe' }).length; } catch { return false; } });

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function connect(url, tries = 100) {
    for (let i = 0; ; i++) {
        try {
            const ws = new WebSocket(url);
            await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
            return ws;
        } catch (e) { if (i > tries) throw e; await sleep(100); }
    }
}
/** JSON-RPC over a WebSocket, as CDP and BiDi both speak it. */
function rpc(ws, onEvent = () => {}) {
    let id = 0;
    const pending = new Map();
    ws.onmessage = ({ data }) => {
        const m = JSON.parse(data);
        if (m.id != null && pending.has(m.id)) {
            const { resolve, reject } = pending.get(m.id);
            pending.delete(m.id);
            m.error ? reject(new Error(typeof m.error === 'string' ? `${m.error}: ${m.message}` : m.error.message)) : resolve(m.result);
        } else onEvent(m);
    };
    return (method, params = {}, extra = {}) => new Promise((resolve, reject) => {
        pending.set(++id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params, ...extra }));
    });
}

/** The page reports through dataset.result; the harness adds globalThis.u2TestResult. */
const RESULT = `document.documentElement.dataset.result ? JSON.stringify({ result: document.documentElement.dataset.result, report: globalThis.u2TestResult ?? globalThis.__rteTests ?? null }, (k, v) => v instanceof Error ? v.message : v) : ''`; // an Error would become {}

async function chrome(bin) {
    const dir = await mkdtemp(join(tmpdir(), 'u2-test-chrome-'));
    const proc = spawn(bin, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run',
        '--no-default-browser-check', '--no-sandbox', '--disable-gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--enable-blink-features=ComputedAccessibilityInfo', `--lang=${LOCALE}`, `--window-size=${WINDOW}`, 'about:blank'],
        { stdio: 'ignore', env: { ...process.env, LANG: LOCALE.replace('-', '_') + '.UTF-8', LANGUAGE: LOCALE, TZ } });
    const portFile = join(dir, 'DevToolsActivePort');
    for (let i = 0; !existsSync(portFile) || !readFileSync(portFile, 'utf8').includes('\n'); i++) {
        if (i > 600) throw new Error('chrome did not start'); // 30 s: a cold CI runner can take over 10
        await sleep(50);
    }
    const port = readFileSync(portFile, 'utf8').split('\n')[0];
    const workers = COVERAGE ? await serviceWorkers(port) : null;
    return {
        name: 'chrome',
        async open(url) {
            const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
            const exceptions = [];
            const ws = await connect(target.webSocketDebuggerUrl);
            let onBinding;
            const registrations = new Map(); // service worker scope → registration id, for push and sync (harness.js: user.push, user.sync)
            const send = rpc(ws, m => {
                if (m.method === 'ServiceWorker.workerRegistrationUpdated') for (const r of m.params.registrations) r.isDeleted ? registrations.delete(r.scopeURL) : registrations.set(r.scopeURL, r.registrationId);
                if (m.method === 'Runtime.bindingCalled') onBinding?.(m.params);
                if (m.method === 'Runtime.exceptionThrown') exceptions.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
                if (m.method === 'Page.javascriptDialogOpening') { // a native alert() would block the page: dismiss and report it
                    exceptions.push(`dialog: ${m.params.type} "${m.params.message}"`);
                    send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
                }
            });
            await send('Runtime.enable');
            await send('Page.enable');
            await send('Emulation.setFocusEmulationEnabled', { enabled: true }); // headless: focus events as in a focused window
            // what ran so far, the page's and its workers': before a test removes its frames and workers (harness.js asks)
            const measure = async () => {
                addCoverage((await send('Profiler.takePreciseCoverage')).result);
                await workers?.measure();
            };
            if (COVERAGE) {
                await send('Profiler.enable');
                await send('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
                await send('Page.addScriptToEvaluateOnNewDocument', { source: 'globalThis.u2Coverage = true' });
            }
            await send('Runtime.addBinding', { name: 'u2User' }); // real input, asked for by the page (harness.js: user)
            await send('ServiceWorker.enable');
            await send('Page.addScriptToEvaluateOnNewDocument', { source: 'globalThis.u2UserWorkerEvents = true' });
            const input = chromeInput(send);
            /** a push message or a background sync for the service worker of a scope */
            const workerEvent = async ({ scope, push, sync }) => {
                for (let i = 0; !registrations.has(scope); i++) { if (i > 50) throw new Error(`no service worker for ${scope}`); await sleep(50); }
                const origin = new URL(scope).origin, registrationId = registrations.get(scope);
                // no notification permission on purpose: even headless Chrome hands a shown notification to the desktop
                if (push !== undefined) return send('ServiceWorker.deliverPushMessage', { origin, registrationId, data: typeof push === 'string' ? push : JSON.stringify(push) });
                return send('ServiceWorker.dispatchSyncEvent', { origin, registrationId, tag: sync, lastChance: false });
            };
            onBinding = async ({ name, payload }) => {
                if (name !== 'u2User') return;
                const { id, steps } = JSON.parse(payload);
                let error = null;
                try { for (const step of steps) await (step.coverage ? measure() : step.worker ? workerEvent(step.worker) : input(step)); } catch (e) { error = e.message; }
                await send('Runtime.evaluate', { expression: `globalThis.u2UserDone?.(${id}, ${JSON.stringify(error)})` });
            };
            await send('Page.navigate', { url });
            return {
                exceptions,
                evaluate: async expression => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value,
                close: async () => {
                    if (COVERAGE) await measure();
                    ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`);
                },
            };
        },
        async quit() { proc.kill(); await sleep(200); await rm(dir, { recursive: true, force: true }).catch(() => {}); },
    };
}

/** Coverage of service workers: they belong to the browser, not to a page. Each one is held at its start
 *  until the profiler runs in it, so its top level is measured too. */
async function serviceWorkers(port) {
    const ws = await connect((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl);
    const sessions = new Set();
    const send = rpc(ws, m => {
        if (m.method === 'Target.detachedFromTarget') sessions.delete(m.params.sessionId);
        if (m.method !== 'Target.attachedToTarget') return;
        const { sessionId } = m.params, to = (method, params) => send(method, params, { sessionId }).catch(() => {});
        sessions.add(sessionId);
        to('Profiler.enable').then(() => to('Profiler.startPreciseCoverage', { callCount: true, detailed: true })).then(() => to('Runtime.runIfWaitingForDebugger'));
    });
    await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true, filter: [{ type: 'service_worker' }, { exclude: true }] });
    return { measure: async () => { for (const sessionId of sessions) await send('Profiler.takePreciseCoverage', {}, { sessionId }).then(r => addCoverage(r.result), () => {}); } };
}

async function firefox(bin) {
    const dir = await mkdtemp(join(tmpdir(), 'u2-test-firefox-'));
    const probe = await serve(); // ask the system for a free port
    const port = probe.address().port;
    await new Promise(resolve => probe.close(resolve));
    await writeFile(join(dir, 'user.js'), `user_pref("intl.locale.requested", "${LOCALE}");\nuser_pref("intl.accept_languages", "${LOCALE}");\n`);
    const proc = spawn(bin, ['--headless', '--no-remote', '--profile', dir, `--remote-debugging-port=${port}`], { stdio: 'ignore', env: { ...process.env, TZ } });
    const ws = await connect(`ws://127.0.0.1:${port}/session`, 300);
    const listeners = new Set();
    const send = rpc(ws, m => { for (const l of listeners) l(m); });
    await send('session.new', { capabilities: {} });
    await send('session.subscribe', { events: ['log.entryAdded', 'browsingContext.userPromptOpened', 'script.message'] });
    return {
        name: 'firefox',
        async open(url) {
            const { context } = await send('browsingContext.create', { type: 'tab' });
            const [width, height] = WINDOW.split(',').map(Number);
            await send('browsingContext.setViewport', { context, viewport: { width, height } });
            const exceptions = [];
            const listener = m => {
                if (m.method === 'log.entryAdded' && m.params.source?.context === context && m.params.type === 'javascript' && m.params.level === 'error') exceptions.push(m.params.text);
                if (m.method === 'browsingContext.userPromptOpened' && m.params.context === context) { // see chrome
                    exceptions.push(`dialog: ${m.params.type} "${m.params.message}"`);
                    send('browsingContext.handleUserPrompt', { context, accept: false }).catch(() => {}); // may be dismissed already
                }
            };
            listeners.add(listener);
            await send('script.addPreloadScript', { // real input, asked for by the page (harness.js: user)
                functionDeclaration: '(send) => { window.u2User = json => send(json); window.u2UserDrops = false; }',
                arguments: [{ type: 'channel', value: { channel: 'u2-user' } }], contexts: [context],
            });
            const input = firefoxInput(send, context);
            const user = async m => {
                if (m.method !== 'script.message' || m.params.channel !== 'u2-user' || m.params.source?.context !== context) return;
                const { id, steps } = JSON.parse(m.params.data.value);
                let error = null;
                try { for (const step of steps) await input(step); } catch (e) { error = e.message; }
                await send('script.evaluate', { expression: `globalThis.u2UserDone?.(${id}, ${JSON.stringify(error)})`, target: { context }, awaitPromise: false });
            };
            listeners.add(user);
            await send('browsingContext.navigate', { context, url, wait: 'complete' });
            return {
                exceptions,
                evaluate: async expression => {
                    const r = await send('script.evaluate', { expression, target: { context }, awaitPromise: false });
                    return r.result?.value;
                },
                close: async () => { listeners.delete(listener); listeners.delete(user); await send('browsingContext.close', { context }); },
            };
        },
        async quit() { proc.kill(); await sleep(300); await rm(dir, { recursive: true, force: true }).catch(() => {}); },
    };
}


/* real input: steps from the page ({move:[x,y]} {down:button} {up:button} {key, down|up} {text} {pause}) as browser input */

const KEYS = { // key: [code, windows key code, webdriver value]
    Enter: ['Enter', 13, '\uE007'], Tab: ['Tab', 9, '\uE004'], Escape: ['Escape', 27, '\uE00C'], Backspace: ['Backspace', 8, '\uE003'],
    Delete: ['Delete', 46, '\uE017'], ' ': ['Space', 32, ' '], Home: ['Home', 36, '\uE011'], End: ['End', 35, '\uE010'],
    PageUp: ['PageUp', 33, '\uE00E'], PageDown: ['PageDown', 34, '\uE00F'], ArrowLeft: ['ArrowLeft', 37, '\uE012'],
    ArrowUp: ['ArrowUp', 38, '\uE013'], ArrowRight: ['ArrowRight', 39, '\uE014'], ArrowDown: ['ArrowDown', 40, '\uE015'],
    Shift: ['ShiftLeft', 16, '\uE008'], Control: ['ControlLeft', 17, '\uE009'], Alt: ['AltLeft', 18, '\uE00A'], Meta: ['MetaLeft', 91, '\uE03D'],
    F12: ['F12', 123, '\uE03C'],
};
const MODIFIERS = { Alt: 1, Control: 2, Meta: 4, Shift: 8 };
const keyInfo = key => KEYS[key] ?? [key.length === 1 ? `Key${key.toUpperCase()}` : key, key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0, key];

function chromeInput(send) {
    let x = 0, y = 0, buttons = 0, modifiers = 0, last = { time: 0 }, clickCount = 1;
    const NAMES = ['left', 'middle', 'right'], BITS = [1, 4, 2];
    return async step => {
        if (step.pause) return sleep(step.pause);
        if (step.text) return send('Input.insertText', { text: step.text });
        if (step.key) {
            const [code, keyCode] = keyInfo(step.key);
            const text = step.key === 'Enter' ? '\r' : step.key.length === 1 && !(modifiers & 2) && !(modifiers & 4) ? step.key : undefined; // Enter activates and submits by its text
            if (step.down && MODIFIERS[step.key]) modifiers |= MODIFIERS[step.key];
            if (step.up && MODIFIERS[step.key]) modifiers &= ~MODIFIERS[step.key];
            return send('Input.dispatchKeyEvent', { type: step.down ? 'keyDown' : 'keyUp', key: step.key, code,
                windowsVirtualKeyCode: keyCode, text, unmodifiedText: text, modifiers });
        }
        if (step.move) {
            [x, y] = step.move;
            const button = NAMES[BITS.findIndex(b => buttons & b)] ?? 'none';
            return send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button, buttons, modifiers });
        }
        if (step.down != null || step.up != null) {
            const index = step.down ?? step.up, down = step.down != null;
            if (down) {
                const now = Date.now();
                clickCount = now - last.time < 500 && last.x === x && last.y === y && last.index === index ? clickCount + 1 : 1;
                last = { time: now, x, y, index };
                buttons |= BITS[index];
            } else buttons &= ~BITS[index];
            return send('Input.dispatchMouseEvent', { type: down ? 'mousePressed' : 'mouseReleased', x, y, button: NAMES[index], buttons, clickCount, modifiers });
        }
    };
}

function firefoxInput(send, context) {
    const act = (source, actions) => send('input.performActions', { context, actions: [{ ...source, actions }] });
    const mouse = { type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' } }, keyboard = { type: 'key', id: 'keyboard' };
    return async step => {
        if (step.pause) return sleep(step.pause);
        if (step.text) return act(keyboard, [...step.text].flatMap(value => [{ type: 'keyDown', value }, { type: 'keyUp', value }]));
        if (step.key) return act(keyboard, [{ type: step.down ? 'keyDown' : 'keyUp', value: keyInfo(step.key)[2] }]);
        if (step.move) return act(mouse, [{ type: 'pointerMove', x: Math.round(step.move[0]), y: Math.round(step.move[1]), origin: 'viewport' }]);
        if (step.down != null) return act(mouse, [{ type: 'pointerDown', button: step.down }]);
        if (step.up != null) return act(mouse, [{ type: 'pointerUp', button: step.up }]);
    };
}


/* coverage: per source file, every byte the tests ran in any page (V8 block coverage) */

const covered = new Map(); // repo path: Uint8Array, 1 = ran
function addCoverage(scripts) {
    for (const { url, functions } of scripts) {
        const path = url.match(/^http:\/\/127\.0\.0\.1:\d+\/u2\/([^?#]+\.m?js)(?:\?[^#]*)?$/)?.[1]; // a query: a fresh copy of the same file
        if (!path || /(^|\/)(tests|vendor|old-stuff|experiments)\/|^u2\/tools\//.test(path)) continue;
        let size; // V8 offsets count UTF-16 code units, as JS strings do (not bytes)
        try { size = readFileSync(join(ROOT, path), 'utf8').length; } catch { continue; }
        const ran = new Uint8Array(size);
        // ranges come outer before inner: a later (nested) range overrides an earlier one
        for (const f of functions) for (const r of f.ranges) ran.fill(r.count > 0 ? 1 : 0, r.startOffset, Math.min(r.endOffset, size));
        const all = covered.get(path);
        if (all) for (let i = 0; i < size; i++) all[i] |= ran[i]; else covered.set(path, ran);
    }
}
function reportCoverage() {
    const rows = [...covered].map(([path, ran]) => {
        const source = readFileSync(join(ROOT, path), 'utf8');
        // count only code: not whitespace, not comments (approximately: // … and /* … */)
        const code = new Uint8Array(ran.length);
        const stripped = source.replace(/\/\*[\s\S]*?\*\/|(^|[^:'"`\\])\/\/[^\n]*/g, m => m.replace(/[^\n]/g, ' '));
        for (let i = 0; i < stripped.length && i < code.length; i++) code[i] = stripped.charCodeAt(i) > 32 ? 1 : 0;
        let total = 0, hit = 0;
        for (let i = 0; i < code.length; i++) if (code[i]) { total++; if (ran[i]) hit++; }
        const lines = new Set(); // lines with code that never ran
        for (let i = 0, line = 1; i < code.length; i++) { if (source.charCodeAt(i) === 10) line++; else if (code[i] && !ran[i]) lines.add(line); }
        return { path, pct: total ? hit / total * 100 : 100, lines: [...lines] };
    }).sort((a, b) => a.pct - b.pct);
    const ranges = lines => lines.reduce((r, l) => (r.length && r.at(-1)[1] === l - 1 ? r.at(-1)[1] = l : r.push([l, l]), r), []).map(([a, b]) => a === b ? a : `${a}-${b}`).join(' ');
    console.log('\ncoverage (chrome, executed code per file):');
    for (const { path, pct, lines } of rows) console.log(`  ${pct.toFixed(0).padStart(3)}%  ${path}${args.includes('--uncovered') && pct < 95 ? color(DIM, '  lines ' + ranges(lines)) : ''}`);
    const files = new Set(rows.map(r => r.path));
    const never = [];
    (function scan(dir) { for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
        const rel = dir ? `${dir}/${e.name}` : e.name;
        if (SKIP.has(e.name) || e.name === 'tests' || rel.startsWith('u2/tools')) continue;
        if (e.isDirectory()) scan(rel); else if (/\.m?js$/.test(e.name) && !files.has(rel)) never.push(rel);
    } })('');
    if (never.length) console.log(`\nnever loaded by a test:\n  ${never.join('\n  ')}`);
}


/* run */

async function runPage(browser, base, page) {
    const tab = await browser.open(base + page.url);
    const end = Date.now() + PAGE_TIMEOUT;
    let value = '';
    try {
        while (!(value = await tab.evaluate(RESULT).catch(() => ''))) {
            if (Date.now() > end) return { result: 'failed', report: { failures: [{ name: 'page', message: `no result after ${PAGE_TIMEOUT / 1000}s` }] }, exceptions: tab.exceptions };
            await sleep(100);
        }
    } finally { await tab.close().catch(() => {}); }
    return { ...JSON.parse(value), exceptions: tab.exceptions };
}

const RED = '\x1b[31m', GREEN = '\x1b[32m', YELLOW = '\x1b[33m', DIM = '\x1b[2m', RESET = '\x1b[0m';
const color = process.stdout.isTTY ? (c, s) => c + s + RESET : (c, s) => s;

async function main() {
    const pages = await findTests();
    if (!pages.length) { console.log('no tests found'); return 1; }
    const wanted = (option('browser') ?? 'chrome,firefox').split(',');
    const launchers = [
        ['chrome', () => which([process.env.CHROME, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].filter(Boolean)), chrome],
        ['firefox', () => which([process.env.FIREFOX, 'firefox'].filter(Boolean)), firefox],
    ].filter(([name]) => wanted.includes(name));
    const server = await serve();
    const base = `http://127.0.0.1:${server.address().port}/u2/`;
    let failed = 0;
    const results = await Promise.all(launchers.map(async ([name, find, launch]) => {
        const bin = find();
        if (!bin) { console.log(color(YELLOW, `${name}: not found, skipped`)); return []; }
        const browser = await launch(bin);
        const lines = [];
        try {
            for (const page of pages) lines.push({ page, ...(await runPage(browser, base, page).catch(e => ({ result: 'failed', report: { failures: [{ name: 'runner', message: e.message }] }, exceptions: [] }))), browser: name });
        } finally { await browser.quit(); }
        return lines;
    }));
    server.close();
    const totals = { passed: 0, todo: 0 };
    for (const { page, result, report, exceptions, browser } of results.flat().sort((a, b) => a.page.file.localeCompare(b.page.file) || a.browser.localeCompare(b.browser))) {
        const ok = result === 'passed';
        if (!ok) failed++;
        totals.passed += report?.passed ?? 0;
        totals.todo += report?.todo ?? 0;
        const counts = report ? [report.passed != null && `${report.passed} passed`, report.failed && `${report.failed} failed`, report.todo && `${report.todo} todo`, report.skipped && `${report.skipped} skipped`].filter(Boolean).join(', ') : '';
        console.log(`${ok ? color(GREEN, '✓') : color(RED, '✗')} ${browser.padEnd(7)} ${page.file} ${color(DIM, counts)}`);
        for (const f of report?.failures ?? []) console.log(color(RED, `    ✗ ${f.name}: ${f.message ?? f.error?.message ?? f.error ?? ''}`));
        for (const name of report?.fixed ?? []) console.log(color(YELLOW, `    ! todo passes now: ${name}`));
        if (verbose || !ok) for (const e of exceptions ?? []) console.log(color(DIM, `    exception: ${String(e).split('\n')[0]}`));
    }
    if (COVERAGE) reportCoverage();
    console.log(`\n${failed ? color(RED, `${failed} page run(s) failed`) : color(GREEN, 'all passed')} · ${totals.passed} tests passed · ${totals.todo} todo · ${pages.length} files`);
    return failed ? 1 : 0;
}

process.exitCode = await main();
