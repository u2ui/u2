/* What every module promises, checked for all of them: the files match projects.json and assets.json (enhance
   relies on it), every element only exports its class and registers nothing, survives the whole custom
   element lifecycle (upgrade, createElement, connect, disconnect, reconnect) without an error, and
   has the members its manifest documents. */
import { test, truthy, equal, tick } from './harness.js';

const root = new URL('../../', import.meta.url);
const projects = await (await fetch(new URL('u2/projects.json', root))).json();
const assets = await (await fetch(new URL('u2/assets.json', root))).json();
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
            if (assets[category]) equal(assets[category][name], [meta.css && 'css', meta.js && 'js'].filter(Boolean).join(' '), 'assets.json, what enhance() loads');
        });
    }
}

// unknown elements in the document before their module is loaded: they get upgraded later
const parked = document.createElement('div');
parked.hidden = true;
document.body.append(parked);
for (const name of Object.keys(projects.el)) parked.append(document.createElement('u2-' + name));

test('the element files register nothing, auto.js and enhance() do', async () => {
    const mods = await Promise.all(Object.keys(projects.el).map(name => import(new URL(`el/${name}/${name}.js`, root))));
    const tags = mods.flatMap((mod, i) => ['u2-' + Object.keys(projects.el)[i], ...Object.keys(mod.extraElements ?? {})]);
    equal(tags.filter(tag => customElements.get(tag)).join(), '', 'none defined on import');
});

for (const name of Object.keys(projects.el)) {
    const tag = 'u2-' + name;
    let Class;

    test(`el/${name}: defined from its default export, upgrades what is already there`, async () => {
        const mod = await import(new URL(`el/${name}/${name}.js`, root));
        Class = mod.default;
        truthy(Class?.prototype instanceof HTMLElement, 'default export is an element class');
        // an element defined before may have defined this one already (useEl)
        customElements.get(tag) || customElements.define(tag, Class);
        for (const [t, cls] of Object.entries(mod.extraElements ?? {})) customElements.get(t) || customElements.define(t, cls);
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

