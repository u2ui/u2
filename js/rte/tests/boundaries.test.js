import {equal, test} from './harness.js';

// Who may import what. `src/` is the kernel behind `rte.js`; an extension that reached into it
// would load parts a second time as soon as the kernel is one file.
const ROOT = new URL('../', import.meta.url).href;
const ENTRIES = ['rte', 'ai', 'blocks', 'breaks', 'classes', 'highlight', 'images', 'link', 'source', 'tables', 'unstyle'];
const ALLOWED = {
    'src/': /^src\//,
    'ext/': /^(ext\/|rte\.js$)/,
    '': /^(ext\/|rte\.js$)/,
};
const area = path => path.startsWith('src/') ? 'src/' : path.startsWith('ext/') ? 'ext/' : '';

test('boundaries: src stays in src, extensions know only rte.js and ext', async () => {
    const seen = new Set();
    const wrong = [];
    const visit = async path => {
        if (seen.has(path)) return;
        seen.add(path);
        const code = await (await fetch(ROOT + path)).text();
        const specs = [...code.matchAll(/^(?:import|export)\b[^'";]*?from '([^']+)'|^import '([^']+)'|\bimport\('(\.[^']+)'\)/gm)];
        await Promise.all(specs.map(([, ...spec]) => {
            const url = new URL(spec.find(Boolean), ROOT + path).href;
            if (!url.startsWith(ROOT)) return; // other u2 modules
            const target = url.slice(ROOT.length);
            const allowed = path === 'rte.js' ? ALLOWED['src/'] : ALLOWED[area(path)];
            if (!allowed.test(target)) wrong.push(`${path} → ${target}`);
            return visit(target);
        }));
    };
    await Promise.all(ENTRIES.map(name => visit(`${name}.js`)));
    equal(wrong.join('\n'), '');
    equal(seen.has('src/core/core.js') && seen.has('ext/ai-dialog.js'), true);
});
