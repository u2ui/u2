let c2d;
const throttle = (func, ms) => {
    let timeOut;
    return (...args) => {
        if (timeOut) return;
        timeOut = setTimeout(()=>{
            requestAnimationFrame(()=>{
                func(...args);
                timeOut = null;
            });
        }, ms);
    }
}

export default class U2Textfit extends HTMLElement {
    constructor() {
        super();
        let shadowRoot = this.attachShadow({ mode: 'open' });
        shadowRoot.innerHTML = `
        <style>
        :host {
            isolation:isolate;
            contain: inline-size;
            display:block;
            max-width: 100%;
        }
        slot {
            display:block;
        }
        </style>
        <slot></slot>
        `;
        this.slotEl = shadowRoot.querySelector('slot');

        this.render = throttle(this.render.bind(this), 20);
        //this.render = this.render.bind(this);

        this.addEventListener('input',this.render); // contenteditable
        this._rObserver = new ResizeObserver(this.render);  // todo? render can in turn trigger the observer, should we intercept that?
    }

    connectedCallback() {
        addEventListener('load',this.render); // e.g. font switch
        document.fonts?.addEventListener('loadingdone', this.render); // a web font loaded later
        this.render();
        this._rObserver.observe(this);
    }
    disconnectedCallback() {
        removeEventListener('load',this.render); // e.g. font switch
        document.fonts?.removeEventListener('loadingdone', this.render);
        this._rObserver.disconnect();
    }

    render(){
        if (!this.isConnected) return; // a throttled call after removal
        const style = getComputedStyle(this);
        c2d ??= document.createElement('canvas').getContext('2d');
        c2d.direction = 'ltr';
        c2d.font = `${style.fontStyle} ${style.fontWeight} 100px ${style.fontFamily}`;
        const {actualBoundingBoxLeft: left, actualBoundingBoxRight: right} = c2d.measureText(this.innerText);
        //const ascent = measure.actualBoundingBoxAscent;
        //const descent = measure.actualBoundingBoxDescent;

//this.style.fontSize = '1px';
        const space = this.clientWidth; // how wide is the content, with the smallest font-size possible
//this.style.fontSize = '';

        this.slotEl.style.marginLeft = left/100 + 'em';

        const widthAt100px = right + left;
        if (!(widthAt100px > 0) || !space) return; // empty or hidden: no Infinity/NaN/0 font-size
        let fs = (space / widthAt100px) * 100;

        this.style.setProperty('--js-font-size', fs+'px');
    }
}

