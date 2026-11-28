/* the accessibility checker of the tests (a11y.js): finds what it should, and nothing else */
import { test, truthy, equal, fixture } from './harness.js';
import { audit, accessible, accessibleName } from './a11y.js';

const rules = html => audit(fixture(html).parentNode).map(f => f.rule);

test('good markup passes', () => {
    accessible(fixture(`<div><button>ok</button><label for=a11y-i>Name</label><input id=a11y-i>
        <div role=tablist><span role=tab tabindex=0>Tab</span></div><img alt="">
        <div role=listbox aria-label=list><div role=option tabindex=-1>one</div></div></div>`));
});

test('unknown roles and aria attributes, wrong values', () => {
    equal(rules('<div role=buton>x</div>'), ['valid-role']);
    equal(rules('<div aria-lable=x>x</div>'), ['valid-aria']);
    equal(rules('<button aria-expanded=yes>x</button>'), ['valid-aria']);
});

test('id references must be in the same root', () => {
    equal(rules('<button aria-controls=nowhere>x</button>'), ['idref']);
    const host = fixture('<div id=outside></div>');
    const shadow = host.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    shadow.innerHTML = '<button aria-describedby=outside>x</button>';
    equal(audit(host).map(f => f.rule), ['idref'], 'across a shadow boundary it does not resolve');
});

test('duplicate ids in one root, not across roots', () => {
    equal(rules('<i id=dup></i><b id=dup></b>'), ['duplicate-id']);
    const host = fixture('<i id=twice></i><div></div>').parentNode;
    host.lastElementChild.attachShadow({ mode: 'open' }).innerHTML = '<i id=twice></i>';
    equal(audit(host).map(f => f.rule), []);
});

test('focusable content inside aria-hidden', () => {
    equal(rules('<div aria-hidden=true><button>x</button></div>'), ['hidden-focus']);
    equal(rules('<div aria-hidden=true><button tabindex=-1>x</button></div>'), [], 'not in the tab order: fine');
});

test('roles outside their context, widgets that cannot get the focus', () => {
    equal(rules('<div role=tab tabindex=0>x</div>'), ['context']);
    equal(rules('<div role=tablist><div role=tab>x</div></div>'), ['focusable']);
});

test('a name on a generic element is not allowed', () => {
    equal(rules('<div aria-label=x>x</div>'), ['prohibited-name']);
    equal(rules('<div role=region aria-label=x>x</div>'), []);
});

test('the flat tree: a slotted tab is inside the tablist of its slot', () => {
    const host = fixture('<div><span role=tab tabindex=0>t</span></div>');
    host.attachShadow({ mode: 'open' }).innerHTML = '<slot role=tablist></slot>';
    equal(audit(host).map(f => f.rule), []);
});

test('roving tabindex: items of a composite that manages the focus need no tabindex', () => {
    equal(rules('<div role=listbox aria-label=l><div role=option tabindex=0>a</div><div role=option>b</div></div>'), []);
    equal(rules('<div role=listbox aria-label=l><div role=option>a</div></div>'), ['focusable'], 'without any tab stop');
});

test('images need an alt', () => {
    equal(rules('<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">'), ['name']);
});

test('controls need an accessible name', () => {
    equal(rules('<button></button>'), ['name']);
    equal(rules('<button aria-label="Close"></button>'), []);
    equal(rules('<div role=tablist><span role=tab tabindex=0></span></div>'), ['name']);
});

test('hidden content is not checked for names and context', () => {
    equal(rules('<div hidden><button></button><div role=tab>x</div></div>'), []);
});

test('through open shadow roots', () => {
    const host = fixture('<div></div>');
    host.attachShadow({ mode: 'open' }).innerHTML = '<div role=nonsense></div>';
    equal(audit(host).map(f => f.rule), ['valid-role']);
});

test('accessible() lists all violations', () => {
    let error;
    try { accessible(fixture('<div><div role=x></div><div aria-foo=1></div></div>')); } catch (e) { error = e; }
    truthy(error?.message.includes('2 accessibility violation'));
});

test('accessibleName(): labelledby, label, native labels, content, title', () => {
    const root = fixture(`<div><span id=a11y-l1>Hello</span><span id=a11y-l2>World</span>
        <button id=b1 aria-labelledby="a11y-l1 a11y-l2">x</button><button id=b2 aria-label=" Close ">x</button>
        <label>Name <input id=i1></label><img id=g1 alt=Logo><button id=b3>Save <span aria-hidden=true>💾</span></button>
        <div role=tab tabindex=0 id=t1>Tab one</div><input id=i2 title=Search><fieldset id=f1><legend>Group</legend></fieldset></div>`);
    const n = id => accessibleName(root.querySelector('#' + id)).replace(/\s+/g, ' ').trim();
    equal(n('b1'), 'Hello World');
    equal(n('b2'), 'Close');
    truthy(n('i1').startsWith('Name'), n('i1'));
    equal([n('g1'), n('b3'), n('t1'), n('i2')], ['Logo', 'Save', 'Tab one', 'Search']);
});

test('accessibleName(): slotted content counts for a host named from content', () => {
    const host = fixture('<span role=button tabindex=0>slotted</span>');
    host.attachShadow({ mode: 'open' }).innerHTML = '<b><slot></slot></b>';
    equal(accessibleName(host).trim(), 'slotted');
});
