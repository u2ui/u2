const itemJsRoot = '../../../../nuxodin/item.js/';
//import { effect } from '../../../../nuxodin/item.js/item.js';

export default class U2Out extends HTMLElement {
    async render() {
        const item = this._item;
        const {effect} = await import(itemJsRoot+'item.js');
        item.read(); // async stores (cookie) load on demand
        this._dispose?.(); // the effect of the item before: it must not write anymore
        this._dispose = effect(async ()=>{
            this.innerText = item.value;
        });
    }
    static observedAttributes = ['item'];
    attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue === newValue) return;
        this._setPath(newValue).catch(e => console.error('u2-out:', e, this)); // not an unhandled rejection
    }
    async _setPath(string) {
        let item;

        const path = string.trim().split('.');
        const first = path.shift();
        switch (first) {
            case 'localStorage':
                item = (await import(itemJsRoot+'adapter/storage.js')).local;
                break;
            case 'cookie':
                item = (await import(itemJsRoot+'adapter/cookie.js')).cookie;
                break;
            case 'navigator':
                item = (await import(itemJsRoot+'drivers/navigator.js')).store();
                break;
            default:
                throw new Error('Unknown item: '+first);
        }
        this._item = item.sub(path);
        this.render();
    }

}

