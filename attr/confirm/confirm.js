let resentConfirmed = false;

// idea: Alt+click to skip confirmation? but how in the submit path?

// Delegated from the root of the element (capture: before the element's own handlers), so a shadow root
// with its own registry, its own u2, keeps its buttons to itself.
export default {
    capture: {
        // a form with the attribute: its submits, requestSubmit() too
        submit(e, el) {
            if (resentConfirmed || el !== e.target) return;
            confirmEvent(e, el, () => el.requestSubmit(e.submitter));
        },
        // a button with the attribute: submit buttons too, its message comes before the form's
        click(e, el) {
            if (resentConfirmed || el.localName !== 'button') return;
            confirmEvent(e, el, () => el.click());
        },
    },
};

async function confirmEvent(e, element, then){
    e.preventDefault();
    e.stopImmediatePropagation();
    const {confirm} = await import('../../js/dialog/dialog.js');
    const lang = langOf(element);
    const root = element.getRootNode();
    const ok = await confirm({
        body: getMessage(element, lang),
        lang,
        root: root.host && root, // in a shadow root: there, with its styles
    });
    if (ok) {
        resentConfirmed = true;
        then();
        resentConfirmed = false;
    }
}

function getMessage(el, lang) {
    // get lang of el
    const msg = el.getAttribute('u2-confirm') || sure[lang];
    if (msg) return msg;
    console.warn('no translation for lang "'+lang+'" in confirm.js. Please report!');
    return sure.en;
}

// up through shadow roots: a button in one asks in the language of its page
function langOf(el) {
    for (let node = el; node; node = node.getRootNode().host) {
        const lang = node.closest('[lang]')?.lang;
        if (lang) return lang.substring(0,2);
    }
    return navigator.language.substring(0,2) || 'en';
}

const sure = {
    en: 'Are you sure?',
    de: 'Sind Sie sicher?',
    fr: 'Êtes-vous sûr?',
    es: '¿Estás seguro?',
    it: 'Sei sicuro?',
    pt: 'Tem certeza?',
    uk: 'Ви впевнені?',
    ru: 'Вы уверены?',
    ja: '本気ですか？',
    ko: '확실합니까?',
    zh: '你确定吗？',
    nl: 'Weet je het zeker?',
};


/* TODO: button and link confirm?
document.addEventListener('click', async e=>{
    if (resentConfirmed) return;
    let element = e.target.closest('[u2-confirm]');
    if (!element) return;
    if (element.form || element.tagName === 'FORM') {
        console.log('handled by submit event');
        return;
    }
    confirmEvent(e, element, ()=>
        element.click()
    );
},true);
*/
