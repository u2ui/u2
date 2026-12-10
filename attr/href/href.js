import { customAttributes } from '../../js/customAttribute/customAttribute.js';

const definition = {
	events: {
		click(e, a) { // a: the closest element with u2-href, this registry responsible for it
			if (e.button || e.defaultPrevented) return;
			const href = a.getAttribute('u2-href') || a.querySelector('a[href]')?.href; // get the url, empty: the one of the first link inside
			if (!href) return;

			// the path, not e.target: from a listener above a shadow root that is only its host
			for (const el of e.composedPath()) {
				if (el === a) break;
				if (el.isContentEditable || el.matches?.('a,input,textarea,select,button,label')) return;
			}

			if (getSelection().toString().trim()) return; // not when text is selected, all ranges

			const url = URL.parse(href, a.baseURI); // against <base> too; an invalid url is no link
			if (!url || url.protocol === 'javascript:') return; // security check, as its not a standard attribute, puryfiers will probably not remove it

			const target = e.ctrlKey || e.metaKey ? '_blank' : a.getAttribute('u2-href-target');
			if (target) {
				window.open(url.href, target, 'noopener,noreferrer'); //!e.ctrlKey && win.focus(); // not needed in chrome, not working in ff
			} else {
				location.href = url.href;
			}
		},
	},
};
// another copy of u2 has defined it already: the first definition wins, with its style
if (!customAttributes.get('u2-href')) {
	customAttributes.define('u2-href', definition);
	document.head.insertAdjacentHTML('afterbegin', '<style>:where([u2-href]){cursor:pointer}</style>');
}
export default definition;
