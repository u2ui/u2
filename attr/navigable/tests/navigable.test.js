import { test, truthy, equal, fixture, until, after, tick, watchConsole } from '../../../u2/tests/harness.js';
import '../navigable.js';

const START = location.href;
/** Back to the start url, and the module told so (it listens to popstate). */
const reset = () => { history.replaceState(null, '', START); dispatchEvent(new PopStateEvent('popstate')); };
const targets = () => new URL(location.href).searchParams.get('u2-target')?.split(' ').filter(Boolean) ?? [];
/** Navigates as the browser's back button would to a url with these targets. */
function visit(...ids) {
    const url = new URL(START);
    url.searchParams.set('u2-target', ids.join(' '));
    history.pushState(null, '', url);
    dispatchEvent(new PopStateEvent('popstate'));
}
const fresh = fn => (name, run) => fn(name, async () => { reset(); after(reset); await run(); });
const it = fresh(test);

it('details: opening puts its id into the url, closing takes it out', async () => {
    const details = fixture('<details id=nav-d1 u2-navigable><summary>s</summary>x</details>');
    details.open = true;
    await until(() => targets().includes('nav-d1'), 'in the url');
    details.open = false;
    await until(() => !targets().includes('nav-d1'), 'out of the url');
});

it('details: a url with its id opens it, navigating away closes it', async () => {
    const details = fixture('<details id=nav-d2 u2-navigable><summary>s</summary>x</details>');
    visit('nav-d2');
    await until(() => details.open, 'opened');
    visit();
    await until(() => !details.open, 'closed');
});

it('several targets at once', async () => {
    const root = fixture('<details id=nav-a u2-navigable><summary>a</summary></details><details id=nav-b u2-navigable><summary>b</summary></details>').parentNode;
    visit('nav-a', 'nav-b');
    await until(() => [...root.children].every(d => d.open), 'both open');
});

it('dialog: opened modal by the url, closing it updates the url', async () => {
    const dialog = fixture('<dialog id=nav-dialog u2-navigable>hi</dialog>');
    visit('nav-dialog');
    await until(() => dialog.open && dialog.matches(':modal'), 'shown modal');
    dialog.close();
    await until(() => !targets().includes('nav-dialog'), 'removed from the url');
});

it('checkbox: checked is in the url', async () => {
    const box = fixture('<input type=checkbox id=nav-check u2-navigable>');
    box.click();
    await until(() => targets().includes('nav-check'));
    box.click();
    await until(() => !targets().includes('nav-check'));
    visit('nav-check');
    await until(() => box.checked, 'checked by the url');
});

it('radio: only the checked one of a group is in the url', async () => {
    const root = fixture(`<form><input type=radio name=nav-r id=nav-r1 u2-navigable><input type=radio name=nav-r id=nav-r2 u2-navigable></form>`).parentNode;
    root.querySelector('#nav-r1').click();
    await until(() => targets().includes('nav-r1'));
    root.querySelector('#nav-r2').click();
    await until(() => targets().includes('nav-r2'));
    equal(targets().filter(t => t.startsWith('nav-r')), ['nav-r2']);
});

it('popover: shown by the url, hiding it updates the url', async () => {
    const pop = fixture('<div id=nav-pop popover u2-navigable>p</div>');
    visit('nav-pop');
    await until(() => pop.matches(':popover-open'), 'shown');
    pop.hidePopover();
    await until(() => !targets().includes('nav-pop'));
});

it('a hash link to a navigable element becomes a u2-target', async () => {
    const details = fixture('<details id=nav-hash u2-navigable><summary>s</summary></details>');
    location.hash = 'nav-hash';
    await until(() => details.open, 'opened');
    equal(location.hash, '', 'the hash is replaced');
    truthy(targets().includes('nav-hash'));
});

it('u2-activate on an element without an id warns', async () => {
    const calls = watchConsole('warn');
    const el = fixture('<details u2-navigable><summary>s</summary></details>');
    el.dispatchEvent(new CustomEvent('u2-activate', { bubbles: true }));
    await tick();
    truthy(calls.some(c => c.text.includes('must have an id')));
});
