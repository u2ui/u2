import { test } from './harness.js';

/* Accessibility checks of rendered markup, through open shadow roots. Rules of WAI-ARIA 1.2 that
 * can be decided from the DOM; the accessible name comes from the browser (computedName, Chrome
 * with ComputedAccessibilityInfo; elsewhere by the accname steps of accessibleName()).
 *
 *   accessible(el)           throws with every violation
 *   audit(el) → [{rule, el, message}]
 */

const ROLES = new Set(('alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox '
    + 'complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group '
    + 'heading img insertion link list listbox listitem log main mark marquee math menu menubar menuitem menuitemcheckbox menuitemradio '
    + 'meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar '
    + 'search searchbox separator slider spinbutton status strong subscript superscript switch tab table tablist tabpanel term textbox '
    + 'time timer toolbar tooltip tree treegrid treeitem').split(' '));
const ARIA = new Set(('activedescendant atomic autocomplete braillelabel brailleroledescription busy checked colcount colindex colindextext '
    + 'colspan controls current describedby description details disabled dropeffect errormessage expanded flowto grabbed haspopup hidden '
    + 'invalid keyshortcuts label labelledby level live modal multiline multiselectable orientation owns placeholder posinset pressed '
    + 'readonly relevant required roledescription rowcount rowindex rowindextext rowspan selected setsize sort valuemax valuemin valuenow '
    + 'valuetext').split(' '));
const TOKENS = { // attribute: allowed values
    'aria-expanded': ['true', 'false', 'undefined'], 'aria-selected': ['true', 'false', 'undefined'], 'aria-hidden': ['true', 'false', 'undefined'],
    'aria-checked': ['true', 'false', 'mixed', 'undefined'], 'aria-pressed': ['true', 'false', 'mixed', 'undefined'],
    'aria-disabled': ['true', 'false'], 'aria-busy': ['true', 'false'], 'aria-modal': ['true', 'false'], 'aria-readonly': ['true', 'false'],
    'aria-required': ['true', 'false'], 'aria-multiselectable': ['true', 'false'], 'aria-multiline': ['true', 'false'], 'aria-atomic': ['true', 'false'],
    'aria-current': ['page', 'step', 'location', 'date', 'time', 'true', 'false'], 'aria-live': ['off', 'polite', 'assertive'],
    'aria-orientation': ['horizontal', 'vertical', 'undefined'], 'aria-sort': ['ascending', 'descending', 'none', 'other'],
    'aria-haspopup': ['false', 'true', 'menu', 'listbox', 'tree', 'grid', 'dialog'], 'aria-invalid': ['grammar', 'false', 'spelling', 'true'],
};
const IDREFS = ['aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns', 'aria-activedescendant', 'aria-errormessage', 'aria-details', 'aria-flowto'];
/** roles that need an accessible name (name from author required, ARIA 1.2) */
const NAMED = new Set(('alertdialog button checkbox combobox dialog grid link listbox menuitem menuitemcheckbox menuitemradio option radio '
    + 'radiogroup searchbox slider spinbutton switch tab textbox tree treegrid treeitem img meter progressbar').split(' '));
/** roles and the roles one of their ancestors must have */
const CONTEXT = { option: ['listbox', 'group'], tab: ['tablist'], treeitem: ['tree', 'group'], gridcell: ['row'], row: ['grid', 'table', 'treegrid', 'rowgroup'],
    menuitem: ['menu', 'menubar', 'group'], menuitemcheckbox: ['menu', 'menubar', 'group'], menuitemradio: ['menu', 'menubar', 'group'] };
const WIDGETS = new Set('button checkbox gridcell link menuitem menuitemcheckbox menuitemradio option radio slider spinbutton switch tab textbox treeitem'.split(' '));
const COMPOSITES = new Set('grid listbox menu menubar radiogroup tablist toolbar tree treegrid'.split(' '));
const NATIVE_FOCUSABLE = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [contenteditable]:not([contenteditable=false]), [tabindex]';

/** Every element of the subtree, also inside open shadow roots. */
function* elements(root) {
    for (const el of [root, ...root.querySelectorAll('*')]) {
        if (el.nodeType !== 1) continue;
        yield el;
        if (el.shadowRoot) for (const child of el.shadowRoot.children) yield* elements(child);
    }
}
/** The parent in the flat tree, as the accessibility tree has it: the slot it is assigned to, or the host of its shadow root. */
const parentOf = el => el.assignedSlot ?? el.parentElement ?? (el.parentNode instanceof ShadowRoot ? el.parentNode.host : null);
const ancestors = function* (el) { for (let p = parentOf(el); p; p = parentOf(p)) yield p; };
const roleOf = el => el.computedRole || el.getAttribute('role')?.split(' ')[0] || null;
/** Not exposed: not rendered, aria-hidden, inert. */
function hidden(el) {
    if (el.checkVisibility && !el.checkVisibility()) return true;
    for (const a of [el, ...ancestors(el)]) if (a.getAttribute('aria-hidden') === 'true' || a.inert) return true;
    return false;
}
const focusable = el => el.matches(NATIVE_FOCUSABLE) && !el.disabled && el.tabIndex >= 0 && (!el.checkVisibility || el.checkVisibility());

/* The accessible name, where the browser does not tell it (Firefox): the steps of accname 1.2 that
   matter for components — aria-labelledby, aria-label, native labels (label, alt, legend, caption,
   title), the content for roles named from content, across shadow roots for slotted content. */
const FROM_CONTENT = new Set('button cell checkbox columnheader gridcell heading link menuitem menuitemcheckbox menuitemradio option radio row rowheader switch tab tooltip treeitem'.split(' '));
const implicitRole = el => ({ a: el.hasAttribute('href') ? 'link' : '', button: 'button', summary: 'button', h1: 'heading', h2: 'heading', h3: 'heading',
    h4: 'heading', h5: 'heading', h6: 'heading', td: 'cell', th: 'columnheader', img: el.getAttribute('alt') === '' ? 'none' : 'img', select: el.multiple ? 'listbox' : 'combobox',
    textarea: 'textbox', option: 'option', dialog: 'dialog' })[el.localName] ?? (el.localName === 'input' ? ({ checkbox: 'checkbox', radio: 'radio',
    range: 'slider', number: 'spinbutton', button: 'button', submit: 'button', reset: 'button', search: 'searchbox' })[el.type] ?? 'textbox' : null);
const ariaRole = el => el.getAttribute('role')?.split(' ')[0] || implicitRole(el);
function text(node, seen) { // the text of a subtree, the way a name from content is built
    if (node.nodeType === 3) return node.data;
    if (node.nodeType !== 1 || node.getAttribute('aria-hidden') === 'true') return '';
    if (node.checkVisibility && !node.checkVisibility() && getComputedStyle(node).display !== 'contents') return ''; // a slot is display:contents, not hidden
    if (node !== seen.root && (node.getAttribute('aria-label') || node.localName === 'img')) return name(node, seen);
    if (node.localName === 'slot') return (node.assignedNodes().length ? node.assignedNodes() : [...node.childNodes]).map(n => text(n, seen)).join('');
    const kids = node.shadowRoot ? [...node.shadowRoot.childNodes] : [...node.childNodes];
    return kids.map(n => text(n, seen)).join('') + (node.localName === 'input' && node !== seen.root ? node.value : '');
}
function name(el, seen = { root: el, refs: new Set() }) {
    const by = el.getAttribute('aria-labelledby');
    if (by && !seen.refs.has(el)) {
        seen.refs.add(el);
        const scope = el.getRootNode();
        const parts = by.split(/\s+/).map(id => scope.getElementById?.(id)).filter(Boolean).map(r => text(r, { root: r, refs: seen.refs }));
        if (parts.join('').trim()) return parts.join(' ').trim();
    }
    if (el.ariaLabelledByElements?.length) return el.ariaLabelledByElements.map(r => text(r, { root: r, refs: seen.refs })).join(' ').trim();
    const label = el.getAttribute('aria-label')?.trim();
    if (label) return label;
    if (el.labels?.length) return [...el.labels].map(l => text(l, { root: l, refs: seen.refs })).join(' ').trim();
    if (el.localName === 'img') return el.getAttribute('alt') ?? '';
    if (el.localName === 'fieldset') return el.querySelector(':scope > legend')?.textContent.trim() ?? '';
    if (el.localName === 'table') return el.caption?.textContent.trim() ?? '';
    if (FROM_CONTENT.has(ariaRole(el))) { const t = text(el, seen).replace(/\s+/g, ' ').trim(); if (t) return t; }
    return el.getAttribute('title')?.trim() ?? el.getAttribute('placeholder')?.trim() ?? '';
}
/** The accessible name: the browser's, else the accname steps above. */
export const accessibleName = el => 'computedName' in el ? el.computedName : name(el);

export function audit(root) {
    const found = [];
    const report = (rule, el, message) => found.push({ rule, el, message: `${rule}: ${message} — ${describe(el)}` });
    const ids = new Map();
    for (const el of elements(root)) {
        const scope = el.getRootNode();
        if (el.id) {
            const key = [scope, el.id];
            const seen = [...ids.keys()].find(([s, id]) => s === scope && id === el.id);
            seen ? report('duplicate-id', el, `id "${el.id}" twice in one root`) : ids.set(key, el);
        }
        const role = el.getAttribute('role')?.trim().split(/\s+/)[0];
        if (role && !ROLES.has(role)) report('valid-role', el, `unknown role "${role}"`);
        for (const { name, value } of el.attributes) {
            if (!name.startsWith('aria-')) continue;
            if (!ARIA.has(name.slice(5))) report('valid-aria', el, `unknown attribute ${name}`);
            if (TOKENS[name] && !TOKENS[name].includes(value)) report('valid-aria', el, `${name}="${value}" is not one of ${TOKENS[name].join('|')}`);
            if (IDREFS.includes(name)) for (const id of value.split(/\s+/).filter(Boolean)) {
                if (!scope.getElementById?.(id)) report('idref', el, `${name} points to "${id}", which is not in its root`);
            }
        }
        if (el.localName === 'label' && el.htmlFor && !scope.getElementById?.(el.htmlFor)) report('idref', el, `for="${el.htmlFor}" not in its root`);
        if (el.getAttribute('aria-hidden') === 'true') {
            for (const inner of elements(el)) if (focusable(inner) && !inner.closest('[inert]')) { report('hidden-focus', inner, 'focusable inside aria-hidden'); break; }
        }
        if ((el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby')) && /^(div|span|p|i|b)$/.test(el.localName) && !el.hasAttribute('role')) {
            report('prohibited-name', el, 'aria-label on a generic element, which cannot be named (give it a role)');
        }
        if (hidden(el)) continue;
        const exposed = el.computedRole || ariaRole(el);
        if (exposed && NAMED.has(exposed) && el.localName !== 'img' && !accessibleName(el)?.trim()) report('name', el, `a ${exposed} without an accessible name`); // images: the alt rule below
        if (el.localName === 'img' && !el.hasAttribute('alt') && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) report('name', el, 'an image without alt');
        const explicit = el.getAttribute('role');
        if (explicit && CONTEXT[explicit] && ![...ancestors(el)].some(a => CONTEXT[explicit].includes(roleOf(a)))) {
            report('context', el, `a ${explicit} outside ${CONTEXT[explicit].join('/')}`);
        }
        const managed = () => [...ancestors(el)].some(a => COMPOSITES.has(roleOf(a)) && a.querySelector('[tabindex="0"]')); // roving tabindex
        if (explicit && WIDGETS.has(explicit) && !el.matches(NATIVE_FOCUSABLE) && !el.closest('[aria-activedescendant]')
            && el.getAttribute('aria-disabled') !== 'true' && !el.shadowRoot?.delegatesFocus && !managed()) {
            report('focusable', el, `a ${explicit} that cannot get the focus (no tabindex)`);
        }
    }
    return found;
}

/** Throws with every violation found in the rendered subtree; ignore: rules to leave out. */
export function accessible(root, { ignore = [] } = {}) {
    const found = audit(root).filter(f => !ignore.includes(f.rule));
    if (found.length) throw new Error(`${found.length} accessibility violation(s):\n  ${found.map(f => f.message).join('\n  ')}`);
}

function describe(el) {
    const host = el.getRootNode().host;
    const tag = `<${el.localName}${el.id ? '#' + el.id : ''}${el.getAttribute('role') ? ` role=${el.getAttribute('role')}` : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''}>`;
    return host ? `${tag} in <${host.localName}>` : tag;
}

/** A known gap of naming (kept as its own name, so the rule may diverge between browsers later). */
export const todoName = (name, run) => test.todo(name, run);
