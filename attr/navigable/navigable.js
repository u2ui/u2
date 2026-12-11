import {TargetObserver} from './TargetObserver.js';
import {U2TargetObserver, toggleParam} from './U2TargetObserver.js';


// translate hash-links to "u2-navigable"-elements into "u2-target"-params
new TargetObserver({
	on: (el) => {
		toggleParam(el.id, true, true);
		const url = new URL(location);
		url.hash = '';
		history.replaceState(null, '', url.href);
	},
	matches: '[u2-navigable]'
})


/* dialog element */
// TODO: there is no open-event, so we can not change the url if its opened by .showModal() mybe "invoke-event" some day?
new U2TargetObserver({
    on:  el => !el.open && el.showModal(),
    off: el => el.close(),
    matches: 'dialog[u2-navigable]',
});
function close(e, el) {
	if (el !== e.target || !el.matches('dialog')) return;
	toggleParam(el.id, false);
}


/* details */
new U2TargetObserver({
	on:  el => el.open = true,
	off: el => el.open = false,
	matches: 'details[u2-navigable]',
});
function toggleDetails(el) {
	if (!el.matches('details[id]')) return;
	toggleParam(el.id, el.open);
}


/* checkbox and radio */
new U2TargetObserver({
	on:  el => el.checked = true,
	off: el => el.checked = false,
	matches: 'input:is([type=checkbox],[type=radio])[u2-navigable]',
});
function change(e, el) {
	if (el !== e.target || !el.matches('input:is([type=checkbox],[type=radio])[id]')) return;

	if (el.type === 'radio') {
		const elements = el.form ? el.form.elements[el.name] : document.getElementsByName(el.name);
		elements.forEach(e => toggleParam(e.id, false)); // toggleParam(e.id, false, TRUE) does not work as expected, why?
	}

	toggleParam(el.id, el.checked);
}


/* popover */
new U2TargetObserver({
    on: el => el.showPopover(),
    off: el => el.hidePopover(),
    matches: '[popover][u2-navigable]',
});
function togglePopover(e, el) {
    if (!el.matches('[popover][id]')) return;
	toggleParam(el.id, e.newState === 'open');
}



// beta
// u2 unified api
function activate(e, el) {
    if (el !== e.target) return;
	if (!el.hasAttribute('id')) { console.warn('element with a u2-navigable attribute must have an id'); return; }
	//e.preventDefault(); // needed?
	location.href = '#' + el.id;
}

// The url is the page's: its observers above are the module's. What the elements report is delegated,
// toggle and close in the capture phase, as they do not bubble.
export default {
	capture: {
		close,
		toggle: (e, el) => el === e.target && (el.matches('details') ? toggleDetails(el) : togglePopover(e, el)),
	},
	events: { change, 'u2-activate': activate },
};
