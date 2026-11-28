#!/usr/bin/env node
/* Runs the u2 test suite headless in real browsers, without any npm package.
 *
 *   node u2/tools/test.mjs                       all tests, in every browser found
 *   node u2/tools/test.mjs tabs dialog           only files whose path contains "tabs" or "dialog"
 *   node u2/tools/test.mjs --browser=chrome      chrome | firefox | chrome,firefox
 *   node u2/tools/test.mjs --tz=Asia/Tokyo       time zone (default Europe/Zurich)
 *
 * Test files are <module>/tests/*.test.js (run through u2/tests/run.html) and pages under a tests/
 * folder that report document.documentElement.dataset.result themselves. The repo is served by a
 * small static server at /u2/, so no web server is needed. Chrome is driven over CDP, Firefox over
 * WebDriver BiDi. CHROME and FIREFOX override the executables. Exit code 1 if anything failed. */

import { createServer } from 'node:http';
import { readFile, readdir, stat, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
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
        const path = join(ROOT, decodeURIComponent(url.pathname).replace(/^\/u2\//, '/'));
        if (!url.pathname.startsWith('/u2/') || !path.startsWith(ROOT)) return res.writeHead(404).end();
        try {
            const file = (await stat(path)).isDirectory() ? join(path, 'index.html') : path;
            const body = await readFile(file);
            res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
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
const RESULT = `document.documentElement.dataset.result ? JSON.stringify({ result: document.documentElement.dataset.result, report: globalThis.u2TestResult ?? globalThis.__rteTests ?? null }) : ''`;

async function chrome(bin) {
    const dir = await mkdtemp(join(tmpdir(), 'u2-test-chrome-'));
    const proc = spawn(bin, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run',
        '--no-default-browser-check', '--no-sandbox', '--disable-gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--enable-blink-features=ComputedAccessibilityInfo', `--lang=${LOCALE}`, `--window-size=${WINDOW}`, 'about:blank'],
        { stdio: 'ignore', env: { ...process.env, LANG: LOCALE.replace('-', '_') + '.UTF-8', LANGUAGE: LOCALE, TZ } });
    const portFile = join(dir, 'DevToolsActivePort');
    for (let i = 0; !existsSync(portFile) || !readFileSync(portFile, 'utf8').includes('\n'); i++) {
        if (i > 200) throw new Error('chrome did not start');
        await sleep(50);
    }
    const port = readFileSync(portFile, 'utf8').split('\n')[0];
    return {
        name: 'chrome',
        async open(url) {
            const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
            const exceptions = [];
            const ws = await connect(target.webSocketDebuggerUrl);
            const send = rpc(ws, m => {
                if (m.method === 'Runtime.exceptionThrown') exceptions.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
                if (m.method === 'Page.javascriptDialogOpening') { // a native alert() would block the page: dismiss and report it
                    exceptions.push(`dialog: ${m.params.type} "${m.params.message}"`);
                    send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
                }
            });
            await send('Runtime.enable');
            await send('Page.enable');
            await send('Emulation.setFocusEmulationEnabled', { enabled: true }); // headless: focus events as in a focused window
            await send('Page.navigate', { url });
            return {
                exceptions,
                evaluate: async expression => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value,
                close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`); },
            };
        },
        async quit() { proc.kill(); await sleep(200); await rm(dir, { recursive: true, force: true }).catch(() => {}); },
    };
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
    await send('session.subscribe', { events: ['log.entryAdded', 'browsingContext.userPromptOpened'] });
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
            await send('browsingContext.navigate', { context, url, wait: 'complete' });
            return {
                exceptions,
                evaluate: async expression => {
                    const r = await send('script.evaluate', { expression, target: { context }, awaitPromise: false });
                    return r.result?.value;
                },
                close: async () => { listeners.delete(listener); await send('browsingContext.close', { context }); },
            };
        },
        async quit() { proc.kill(); await sleep(300); await rm(dir, { recursive: true, force: true }).catch(() => {}); },
    };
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
    console.log(`\n${failed ? color(RED, `${failed} page run(s) failed`) : color(GREEN, 'all passed')} · ${totals.passed} tests passed · ${totals.todo} todo · ${pages.length} files`);
    return failed ? 1 : 0;
}

process.exitCode = await main();
