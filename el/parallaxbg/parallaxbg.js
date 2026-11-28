// todo resizeObserver?

const pool = new Set();

const paraxBg = {
    add(element){
        pool.add(element)
        pool.size === 1 && addListeners();
        //element.connect();
    },
    remove(element){
        if (!pool.delete(element)) return; // never added (it was not rendered)
        pool.size === 0 && removeListeners();
    },
    positionize(){
        //requestAnimationFrame(()=>{
            pool.forEach(item=>item.positionize());
        //});
    },
    layout(){
        pool.forEach(item=>item.layout());
    }
}

// cache dimensions. Is it worth it?
let pageY;
let winHeight;
let scrollHeight;
function setVPDimensions(){
    pageY = scrollY;
    winHeight = Math.max(document.documentElement.clientHeight || 0, window.innerHeight || 0); // was innerHeight, better this?: https://stackoverflow.com/questions/1248081/how-to-get-the-browser-viewport-dimensions
    scrollHeight = document.documentElement.scrollHeight;
}
setVPDimensions();

let ctrl, resizeObserver;
function addListeners(){
    ctrl = new AbortController();
    const passive = {passive:true, signal:ctrl.signal};
	addEventListener('DOMContentLoaded', paraxBg.layout, passive);
	addEventListener('load', ()=>{
        paraxBg.layout();
        paraxBg.positionize();
    },passive);
    const onScroll = () => {
        pageY = scrollY;
        paraxBg.positionize(); // schedules its own frame
    };
    const onResize = () => {
        setVPDimensions();
        paraxBg.layout();
        paraxBg.positionize();
    };
	document.addEventListener('scroll', onScroll, passive);
	addEventListener('wheel', onScroll, passive); // for firefox
	addEventListener('resize', onResize, passive);

    resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(document.body);
}
function removeListeners(){
    ctrl.abort();
    resizeObserver.disconnect();
}


export default class U2ParallaxBg extends HTMLElement {
    constructor() {
        super();
        let shadowRoot = this.attachShadow({mode:'open'});

        shadowRoot.innerHTML = `
        <style>
        :host {
            position:absolute;
            inset: -.4px;
            overflow:clip;
        }
        .mover {
            position:absolute;
            inset:0;
            z-index:-1;
            will-change:transform;
            background: inherit;
        }
        .visible {
            display:flex;
            flex-direction:row;
            align-items:stretch;
            justify-content:center;
            position:absolute;
            inset:0;
        }
        </style>
        <div class=mover><slot class=visible></slot></div>
        `;
        // .mover {will-change:transform} brings a lot, but the budget is easily exceeded... we should only do this if in the visible area.

        this.mover   = this.shadowRoot.querySelector('.mover');
        this.visible = this.shadowRoot.querySelector('.visible');

        const style = getComputedStyle(this);
        const speed = style.getPropertyValue('--parallaxbg-speed');
        this.speed = speed === '' ? .5 : parseFloat(speed);
    }
	connectedCallback() {
        this.stage = this.offsetParent;
        if (!this.stage) return; // not rendered (display:none, detached ancestor): nothing to lay out
        if (this.stage.tagName === 'BODY') this.stage.style.position = 'relative'; // what can go wrong?

        //scrollHeight = document.documentElement.scrollHeight; // todo: little slow

        this.layout();
        this.positionize();

        paraxBg.add(this);
    }
    disconnectedCallback(){
        paraxBg.remove(this);
    }
    layout(){
        const rect = this.stage.getBoundingClientRect();
        this.stageRect = { // todo: add border-width
            top:    pageY + rect.top,
            bottom: pageY + rect.bottom,
            height: rect.height,
            yCenter: (rect.top + pageY) + rect.height/2,
        };

        // calculate offset if stage is on top
        let relevantTop = this.stageRect.top;

        // if its faster then normal, calculate offset on bottom of stage
        if (this.speed > 1) relevantTop += this.stageRect.height;

        let offset = this.offsetAtPageY(relevantTop);
        offset = Math.abs(offset);

        // if it moves the opposite, add the stage height to the offset
        if (this.speed < 0) offset += (-this.speed * this.stageRect.height);

        this.mover.style.top    = -offset + 'px';
        this.mover.style.bottom = -offset + 'px';

        // if the element cannot go further down or up
        // the [parallaxbg-visible] element
        // the most complicated part of the lib, seems to work well, but it was born by trial and error
        if (this.speed < 0) {
            console.warn('parallaxbg: parallaxbg-visible attribute is not implemented for speed < 0');
            return;
        }
        //const visibleEl = this.querySelector('[parallaxbg-visible]');
        const visibleEl = this.visible;
        if (visibleEl) {
            let top = 0;
            let bottom = 0;
            const offsetAtElTop    = this.offsetAtPageY(this.stageRect.top);
            const offsetAtTop      = this.offsetAtPageY(0);
            const offsetAtElBottom = this.offsetAtPageY(this.stageRect.bottom - winHeight);
            const offsetAtBottom   = this.offsetAtPageY(scrollHeight - winHeight);
            if (this.speed < 1) {
                top    = Math.min(offsetAtElTop, offsetAtBottom);
                bottom = Math.max(offsetAtTop, offsetAtElBottom);
            }
            if (this.speed > 1) {
                top    = Math.max(offsetAtTop, -offsetAtElBottom);
                bottom = Math.min(-offsetAtElTop, offsetAtBottom);
            }
            visibleEl.style.top    = offset - top  + 'px';
            visibleEl.style.bottom = offset + bottom + 'px';
        }
    }
    offsetAtPageY(pageY){
        const moved = this.stageRect.yCenter - (pageY + winHeight/2);
        return moved*(this.speed-1);
    }

    positionizing = false; // one frame per element, however often it is called
    positionize(){
        if (this.positionizing) return;
        this.positionizing = true;
        requestAnimationFrame(()=>{
            this._positionize()
            this.positionizing = false;
        });
    }
    _positionize(){
        this.mover.style.transform = 'translate3d(0, '+ this.offsetAtPageY(pageY) +'px, 0)';
    }
}

customElements.get('u2-parallaxbg') || customElements.define('u2-parallaxbg', U2ParallaxBg)
