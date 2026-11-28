/* What every module promises, checked for all of them: the files match projects.json (enhance and
   the loader rely on its css/js flags), every element registers itself, survives the whole custom
   element lifecycle (upgrade, createElement, connect, disconnect, reconnect) without an error, and
   has the members its manifest documents. */
import { test, truthy, equal, tick } from './harness.js';

const root = new URL('../../', import.meta.url);
const projects = await (await fetch(new URL('u2/projects.json', root))).json();
const exists = async path => (await fetch(new URL(path, root), { method: 'HEAD' })).ok;
const file = (category, name, ext) => `${category}/${name}/${category === 'theme' ? 'theme' : name}.${ext}`;

// known bugs: the element writes to itself in its constructor, so createElement() fails
const WRITES_IN_CONSTRUCTOR = ['buttongroup', 'carousel', 'masonry', 'typewriter', 'system'];
// documented members that do not exist (yet)
const KNOWN_MEMBERS = {};

for (const [category, list] of Object.entries(projects)) {
    for (const [name, meta] of Object.entries(list)) {
        test(`${category}/${name}: files match projects.json`, async () => {
            if (category === 'theme') return truthy(await exists(file(category, name, 'css')), 'theme.css exists');
            equal(await exists(file(category, name, 'js')), !!meta.js, 'js flag');
            equal(await exists(file(category, name, 'css')), !!meta.css, 'css flag');
            truthy(await exists(`${category}/${name}/README.md`), 'README.md exists');
        });
    }
}

// unknown elements in the document before their module is loaded: they get upgraded later
const parked = document.createElement('div');
parked.hidden = true;
document.body.append(parked);
for (const name of Object.keys(projects.el)) parked.append(document.createElement('u2-' + name));

for (const name of Object.keys(projects.el)) {
    const tag = 'u2-' + name;
    let Class;

    test(`el/${name}: registers ${tag} and upgrades what is already there`, async () => {
        const mod = await import(new URL(`el/${name}/${name}.js`, root));
        Class = mod.default;
        truthy(Class?.prototype instanceof HTMLElement, 'default export is an element class');
        equal(customElements.get(tag), Class, `${tag} is defined with the default export`);
        truthy(parked.querySelector(tag) instanceof Class, 'an existing element is upgraded');
        await tick(30);
    });

    (WRITES_IN_CONSTRUCTOR.includes(name) ? test.todo : test)(`el/${name}: document.createElement()`, async () => {
        const el = document.createElement(tag); // a constructor that adds attributes or children fails here
        truthy(el instanceof Class, 'creates the element');
    });

    test(`el/${name}: connect, disconnect and reconnect`, async () => {
        const el = new Class();
        const box = document.createElement('div');
        document.body.append(box);
        try {
            box.append(el);
            await tick(30);
            el.remove();
            await tick(10);
            box.append(el); // moved back: every setup in connectedCallback runs a second time
            await tick(30);
            el.remove();
        } finally { box.remove(); }
    });

    test(`el/${name}: parsed in a detached container (templates, innerHTML before insert), then connected`, async () => {
        const box = document.createElement('div');
        box.innerHTML = `<${tag}></${tag}>`; // upgrades here, not connected yet
        truthy(box.firstElementChild instanceof Class, 'upgraded while detached');
        document.body.append(box);
        await tick(30);
        box.remove();
    });

    test(`el/${name}: has the members its manifest documents`, async () => {
        const res = await fetch(new URL(`el/${name}/manifest.json`, root));
        if (!res.ok) return;
        const manifest = await res.json();
        const members = manifest.modules?.flatMap(m => m.declarations ?? []).filter(d => d.tagName ? d.tagName === tag : d.name === Class.name)
            .flatMap(d => d.members ?? []).filter(m => m.kind === 'method' || m.kind === 'field' || m.kind === 'property') ?? [];
        const missing = members.map(m => m.name).filter(m => !(m in Class.prototype) && !(m in new Class()) && !KNOWN_MEMBERS[name]?.includes(m));
        equal(missing, [], 'documented but missing');
    });
}

for (const category of ['attr', 'js']) {
    for (const [name, meta] of Object.entries(projects[category])) {
        if (!meta.js) continue;
        test(`${category}/${name}: imports without an error`, async () => {
            await import(new URL(file(category, name, 'js'), root));
            await tick(30);
        });
    }
}

// an attribute may land on any element: unexpected markup must not throw, neither must its removal
for (const [name, meta] of Object.entries(projects.attr)) {
    if (!meta.js) continue;
    test(`attr/${name}: on any element, added, removed and added again`, async () => {
        const box = document.createElement('div');
        document.body.append(box);
        try {
            for (const html of [`<div u2-${name}></div>`, `<span u2-${name}=x>text</span>`]) {
                box.innerHTML = html;
                const el = box.firstElementChild;
                await tick(30);
                el.remove();
                await tick(10);
                box.append(el);
                await tick(30);
                el.removeAttribute(`u2-${name}`);
                await tick(10);
            }
        } finally { box.remove(); }
    });
}

for (const [category, list] of Object.entries(projects)) {
    for (const [name, meta] of Object.entries(list)) {
        if (!meta.css && category !== 'theme') continue;
        test(`${category}/${name}: css parses to rules`, async () => {
            const sheet = new CSSStyleSheet();
            const text = await (await fetch(new URL(file(category, name, 'css'), root))).text();
            sheet.replaceSync(text.replace(/@import[^;]+;/g, '')); // imports are not allowed in constructed sheets
            truthy(sheet.cssRules.length || !/[{}]/.test(text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;]+;/g, '')), 'has rules');
        });
    }
}


// a theme must keep text readable: --color-text on --color-bg (WCAG AA, 4.5:1), light and dark
const UNREADABLE = { tech: ['dark'], brutalist: ['dark'], luxury: ['dark'] }; // a fixed dark --color-text, no light-dark()
const rgb = (() => {
    const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    return color => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3); }; // any css color, also oklch
})();
const luminance = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };

/** --color-text and --color-bg of a theme in a frame of its own (a theme styles the whole document). */
async function themeColors(name, scheme) {
    const frame = document.body.appendChild(Object.assign(document.createElement('iframe'), { style: 'width:400px;height:200px' }));
    try {
        const css = path => `<link rel=stylesheet href="${new URL(path, root)}">`;
        frame.srcdoc = `<!doctype html><style>html{color-scheme:${scheme}}</style>${css('css/classless/variables.css')}${css('css/classless/classless.css')}${css(`theme/${name}/theme.css`)}<p id=p style="color:var(--color-text);background:var(--color-bg)">text</p>`;
        await new Promise(r => frame.onload = r);
        const p = frame.contentDocument.getElementById('p'), style = frame.contentWindow.getComputedStyle(p);
        return [rgb(style.color), rgb(style.backgroundColor)];
    } finally { frame.remove(); }
}
for (const name of Object.keys(projects.theme)) {
    for (const scheme of ['light', 'dark']) {
        (UNREADABLE[name]?.includes(scheme) ? test.todo : test)(`theme/${name}: readable text in ${scheme} mode`, async () => {
            const [text, bg] = await themeColors(name, scheme);
            const ratio = contrast(text, bg);
            truthy(ratio >= 4.5, `contrast ${ratio.toFixed(2)}:1 of rgb(${text}) on rgb(${bg})`);
        });
    }
}
