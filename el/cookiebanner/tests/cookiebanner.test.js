import { test, truthy, equal, fixture, until, after, watchConsole } from '../../../u2/tests/harness.js';
import { accessible } from '../../../u2/tests/a11y.js';
import U2Cookiebanner from '../cookiebanner.js';
customElements.define('u2-cookiebanner', U2Cookiebanner);

const NAME = 'u2-cookiebanner';
const clear = () => document.cookie = `${NAME}=; max-age=0; path=/; SameSite=Lax; Secure`;
const stored = () => { const v = document.cookie.split('; ').find(c => c.startsWith(NAME + '='))?.split('=')[1]; return v && JSON.parse(v); };
const consentEvent = () => new Promise(resolve => addEventListener('u2-cookiebanner-consent', e => resolve(e.detail), { once: true }));
clear();
const fresh = fn => (name, run) => fn(name, async () => { clear(); after(clear); await run(); });
const it = fresh(test);

it('a returning visitor: no banner, the stored consent is announced', async () => {
    document.cookie = `${NAME}=${JSON.stringify({ necessary: true, analytics: true })}; path=/; SameSite=Lax; Secure`;
    const announced = consentEvent();
    const el = fixture('<u2-cookiebanner></u2-cookiebanner>');
    truthy(!el.matches(':popover-open'), 'not shown');
    const detail = await announced;
    equal(detail.consent, { necessary: true, analytics: true });
    truthy(!detail.isUpdate, 'the initial one');
});

it('a first visit: the banner asks', async () => {
    const el = fixture('<u2-cookiebanner lang=en></u2-cookiebanner>');
    truthy(el.matches(':popover-open'), 'shown');
    await until(() => el.querySelector('button[name=accept]'), 'with its buttons');
    equal([...el.querySelectorAll('.-buttons button')].slice(0, 3).map(b => b.textContent.trim()).length, 3);
});

it('accept: all categories, stored, announced as an update, banner gone', async () => {
    const el = fixture('<u2-cookiebanner></u2-cookiebanner>');
    const button = await until(() => el.querySelector('button[name=accept]'));
    const announced = consentEvent();
    button.click();
    const detail = await announced;
    equal(detail.consent, { necessary: true, functional: true, analytics: true, marketing: true });
    truthy(detail.isUpdate);
    equal(stored(), detail.consent, 'in the cookie');
    truthy(!el.matches(':popover-open'));
});

it('decline: only the necessary ones', async () => {
    const el = fixture('<u2-cookiebanner></u2-cookiebanner>');
    (await until(() => el.querySelector('button[name=decline]'))).click();
    equal(stored(), { necessary: true, functional: false, analytics: false, marketing: false });
});

it('settings: choose categories, the necessary one cannot be unchecked', async () => {
    const el = fixture('<u2-cookiebanner categories="analytics"></u2-cookiebanner>');
    (await until(() => el.querySelector('button[name=settings]'))).click();
    const boxes = [...el.querySelectorAll('.-categories input')];
    equal(boxes.map(b => b.name).sort(), ['analytics', 'necessary'], 'only the listed categories, plus necessary');
    truthy(el.querySelector('[name=necessary]').disabled);
    el.querySelector('[name=analytics]').checked = true;
    el.querySelector('button[name=save]').click();
    equal(stored(), { analytics: true, necessary: true });
});

it('the message and the policy link are text, not markup', async () => {
    const el = fixture(`<u2-cookiebanner message="<b>we</b> bake" policy-link='/privacy"><x'></u2-cookiebanner>`);
    await until(() => el.querySelector('.-message'));
    equal(el.querySelector('.-message').textContent, '<b>we</b> bake');
    equal(el.querySelector('a').getAttribute('href'), '/privacy"><x');
});

it('only necessary cookies: just an accept button', async () => {
    const el = fixture('<u2-cookiebanner categories="necessary"></u2-cookiebanner>');
    await until(() => el.querySelector('[name=settings]'));
    equal(el.querySelector('[name=settings]').style.display, 'none');
    equal(el.querySelector('[name=decline]').style.display, 'none');
});

it('scripts waiting for a category run once it is accepted', async () => {
    delete window.u2CookieAnalytics; delete window.u2CookieMarketing;
    fixture(`<script type=text/plain data-category=analytics>window.u2CookieAnalytics = 1</script>
             <script type=text/plain data-cookieconsent=marketing>window.u2CookieMarketing = 1</script>`);
    const el = fixture('<u2-cookiebanner categories="analytics marketing"></u2-cookiebanner>');
    (await until(() => el.querySelector('button[name=settings]'))).click();
    el.querySelector('[name=analytics]').checked = true;
    el.querySelector('button[name=save]').click();
    await until(() => window.u2CookieAnalytics, 'the analytics script ran');
    truthy(!window.u2CookieMarketing, 'the marketing one did not');
});

it('OneTrust category ids (C0002 = analytics) are understood', async () => {
    delete window.u2CookieOneTrust;
    fixture('<script type=text/plain data-category=C0002>window.u2CookieOneTrust = 1</script>');
    const el = fixture('<u2-cookiebanner></u2-cookiebanner>');
    (await until(() => el.querySelector('button[name=accept]'))).click();
    await until(() => window.u2CookieOneTrust, 'ran');
});

it('u2ConsentHandlers: a handler added later still gets the consent', async () => {
    document.cookie = `${NAME}=${JSON.stringify({ necessary: true })}; path=/; SameSite=Lax; Secure`;
    const got = [];
    (window.u2ConsentHandlers ??= []).push(c => got.push(c));
    await until(() => got.length, 'called with the consent');
});

it('accessible, main view and settings', async () => {
    const el = fixture('<u2-cookiebanner lang=en></u2-cookiebanner>');
    (await until(() => el.querySelector('button[name=settings]'))).click();
    accessible(el);
});

it('back from the settings, a second opening shows the stored choice', async () => {
    const el = fixture('<u2-cookiebanner categories="analytics marketing"></u2-cookiebanner>');
    (await until(() => el.querySelector('button[name=settings]'))).click();
    el.querySelector('button[name=back]').click();
    equal([el.querySelector('.-main').style.display, el.querySelector('.-settings').style.display], ['block', 'none']);
    el.querySelector('button[name=settings]').click();
    el.querySelector('[name=marketing]').checked = true;
    el.querySelector('button[name=save]').click();
    el.querySelector('button[name=settings]').click();
    const checked = Object.fromEntries([...el.querySelectorAll('.-categories input')].map(b => [b.name, b.checked]));
    equal(checked, { analytics: false, marketing: true, necessary: true });
});

it('a broken cookie counts as no consent', async () => {
    document.cookie = `${NAME}={broken; path=/; SameSite=Lax; Secure`;
    const calls = watchConsole('error');
    const el = fixture('<u2-cookiebanner></u2-cookiebanner>');
    truthy(el.matches(':popover-open'), 'asks again');
    truthy(calls.length, 'reported');
});

it('a waiting script: unknown categories warn, src is kept', async () => {
    const calls = watchConsole('warn');
    const root = fixture(`<script type=text/plain data-category=nonsense>window.u2CookieNonsense = 1</script>
        <script type=text/plain data-category=analytics src="data:text/javascript,window.u2CookieSrc=1"></script>`).parentNode;
    const el = fixture('<u2-cookiebanner></u2-cookiebanner>');
    (await until(() => el.querySelector('button[name=accept]'))).click();
    await until(() => window.u2CookieSrc, 'the src script ran');
    truthy(calls.some(c => c.text.includes('Unknown category nonsense')));
    truthy(!window.u2CookieNonsense);
    root.remove();
});

it('a failing consent handler is reported, the others still run', async () => {
    const calls = watchConsole('error');
    const got = [];
    window.u2ConsentHandlers.push(() => { throw new Error('handler broke'); });
    window.u2ConsentHandlers.push(c => got.push(c));
    const el = fixture('<u2-cookiebanner></u2-cookiebanner>');
    (await until(() => el.querySelector('button[name=decline]'))).click();
    await until(() => got.length >= 2, 'the later handler: once added, once on the update');
    truthy(calls.some(c => String(c.args?.[0] ?? c.text).includes('handler broke')));
});

it('the Google Consent Mode extension: denied by default (necessary granted), updated by the consent', async () => {
    watchConsole('log');
    await import('../extensions/googleConsentMode.js');
    const consent = kind => dataLayer.filter(a => a[0] === 'consent' && a[1] === kind).at(-1)?.[2];
    equal([consent('default').ad_storage, consent('default').security_storage, consent('default').wait_for_update], ['denied', 'granted', 700]);
    const el = fixture('<u2-cookiebanner categories="analytics marketing"></u2-cookiebanner>');
    (await until(() => el.querySelector('button[name=settings]'))).click();
    el.querySelector('[name=analytics]').checked = true;
    el.querySelector('button[name=save]').click();
    await until(() => consent('update')?.analytics_storage === 'granted', 'updated');
    equal([consent('update').ad_storage, consent('update').functionality_storage], ['denied', 'granted']);
});

test('withdrawn consent also deletes data matching a known pattern (_ga_*)', async () => {
    document.cookie = '_ga_TEST123=1; path=/';
    dispatchEvent(new CustomEvent('u2-cookiebanner-consent', { detail: { consent: { necessary: true }, isUpdate: true } }));
    await until(() => !document.cookie.includes('_ga_TEST123'), 'deleted');
});
