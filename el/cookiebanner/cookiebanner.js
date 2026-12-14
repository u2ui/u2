// Cookie Banner
// consent currently applies to the whole domain

let initialEmitted = false;

export default class U2Cookiebanner extends HTMLElement {
  constructor() {
    super();
    this.consent = {};
  }

  show() {
    import('./ui.js').then(ui => ui.init(this));
    this.showPopover();
  }

  connectedCallback() {
    this.popover = "manual";
    this.id = "u2Cookiebanner";
    const data = getCookie();
    if (!data) this.show();
    else {
      this.consent = data;
      if (!initialEmitted) {
        initialEmitted = true;
        queueMicrotask(()=>this.emitConsent());
      }
    }
  }

  emitConsent(isUpdate) {
    dispatchEvent(new CustomEvent('u2-cookiebanner-consent', {detail: {isUpdate, consent: this.consent}}));
  }

  setConsent(consent) {
    this.consent = consent;
    setCookie(this.consent);
    this.emitConsent(true);
    this.hidePopover();
  }
}


// Helpers
function setCookie(value) {
  document.cookie = `u2-cookiebanner=${JSON.stringify(value)};max-age=${365 * 86400};path=/;SameSite=Lax;Secure`;
}
function getCookie() {
  try {
    const cookieValue = document.cookie.split('; ').find(c => c.startsWith('u2-cookiebanner='))?.split('=')[1];
    return cookieValue ? JSON.parse(cookieValue) : null;
  } catch (error) {
    console.error(error);
    return null; // todo: can go, as null or undefined? is returned otherwise.
  }
}




// load scripts based on consent
// todo: use SelectorObserver
const alternativeCategories = {
  // own
  'necessary': 'necessary', // also Cookiebot
  'functional': 'functional', // also Usercentrics
  'analytics': 'analytics', // also Usercentrics
  'marketing': 'marketing', // also Cookiebot
  // Cookiebot
  'preferences': 'functional',
  'statistics': 'analytics',
  'ignore': null,
  // Usercentrics / other labels
  'essential': 'necessary',
  // OneTrust (ID based, unsure whether the mapping is right)
  'c0001': 'necessary', // lowercase: values are compared lowercased
  'c0002': 'analytics',
  'c0003': 'functional',
  'c0004': 'marketing',
};

addEventListener('u2-cookiebanner-consent', ({ detail: { consent } }) => {
  setTimeout(() => { // needed for type=module?
    document.querySelectorAll('script[type="text/plain"]').forEach(script => {
      const value = (script.dataset.cookieconsent || script.dataset.uc || script.dataset.category)?.toLowerCase();
      if (!value) return;

      const category = alternativeCategories[value];
      if (!category) {
        console.warn(`u2-cookiebanner: Unknown category ${value}`, script);
        return;
      }
      if (consent[category]) {
        const newScript = document.createElement('script');
        for (const {name, value} of script.attributes) if (name !== 'type') newScript.setAttribute(name, value); // async, defer, integrity, crossorigin …
        newScript.nonce = script.nonce; // the nonce attribute reads empty after parsing
        if (script.src) newScript.src = script.src;
        else newScript.textContent = script.textContent;
        newScript.type = 'text/javascript';
        script.replaceWith(newScript);
      }
    });
  }, 10);
});


// delete known data
// todo: delete cookies better
addEventListener('u2-cookiebanner-consent', async ({detail: {consent, isUpdate}}) => {
    if (!isUpdate) return;

    function deleteCookie(name) {
      const domains = [
        '', 
        `.${window.location.hostname}`,
        window.location.hostname
      ];
      const paths = ['/', ''];
      domains.forEach(domain => {
        paths.forEach(path => {
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=${path}${domain ? `; domain=${domain}` : ''}`;
        });
      });
    }

    // a known name may be a pattern like _ga_*: it applies to every existing name it matches
    const matching = (pattern, names) => {
        if (!pattern.includes('*')) return [pattern];
        const re = new RegExp('^' + pattern.split('*').map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
        return names.filter(name => re.test(name));
    };
    const cookieNames = document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(Boolean);

    const clean = (known, names, remove) => {
        for (const [key, { category }] of Object.entries(known)) if (!consent[category]) matching(key, names).forEach(remove);
    };
    const known = await import('./knownItems.js');
    clean(known.cookies, cookieNames, deleteCookie);
    clean(known.localStorage, Object.keys(localStorage), k => localStorage.removeItem(k));
    clean(known.sessionStorage, Object.keys(sessionStorage), k => sessionStorage.removeItem(k));
});


// The best API, to add consent dependent code without guarantee of module loaded?
// deprecated the event?
window.u2ConsentHandlers ??= [] // better: u2ConsentHandlers
let lastConsent = null;
const originalPush = window.u2ConsentHandlers.push;
addEventListener('u2-cookiebanner-consent', ({detail: {consent, isUpdate}}) => {
    lastConsent = consent;
    for (const func of window.u2ConsentHandlers) {
        try { func(consent); } catch(e) { console.error(e); }
    }
    if (!isUpdate) { // initial on page load
        window.u2ConsentHandlers.push = function(func){
            try { func(lastConsent); } catch(e) { console.error(e); }
            return originalPush.call(this, func);
        }
    }
});

// Usage:
// (window.u2ConsentHandlers ??= []).push(function(consent){
//     //
// })
