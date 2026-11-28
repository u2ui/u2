import { test } from './harness.js';

/* Accessibility checks of rendered markup, through open shadow roots. Rules of WAI-ARIA 1.2 that
 * can be decided from the DOM; the accessible name comes from the browser (computedName, Chrome
 * with ComputedAccessibilityInfo; elsewhere the name rule is not checked).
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
        const exposed = roleOf(el);
        if (exposed && NAMED.has(exposed) && 'computedName' in el && !el.computedName?.trim()) report('name', el, `a ${exposed} without an accessible name`);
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

/** Whether the browser computes accessible names (only then the name rule is checked). */
export const canName = 'computedName' in Element.prototype;
/** A known gap of naming: a todo where names are computed, else skipped (it would pass for the wrong reason). */
export const todoName = (name, run) => canName ? test.todo(name, run) : test.skip(true, name, run);
