// u2-drawer Custom Element
export default class U2Drawer extends HTMLElement {
    constructor() {
        super();
        this.startX = 0;
        this.startY = 0;
        this.currentX = 0;
        this.currentY = 0;
        this.isDragging = false;
    }

    connectedCallback() {
        if (!this.hasAttribute('popover')) this.setAttribute('popover', 'auto');
        if (this._setUp) return; // moved in the document: shadow root and listeners exist already
        this._setUp = true;
        this.update();
        this.setupSwipe();
    }

    get placement(){ return this.getAttribute('placement') || 'right'; }

    update() {
        if (this.hasAttribute('contained')) {
            this.attachShadow({ mode: 'open' });
            this.shadowRoot.innerHTML = `
                <slot class="wrapper"></slot>
                <div class="backdrop"></div>
                <style>
                :host {
                     visibility: hidden !important;
                     position:absolute;
                     inset:0 !important;
                     transform:none !important;
                     z-index:99999;
                     xanchor-name: --box; /* not working cross light/shadow dom :( */
                }
                .backdrop {
                    visibility: visible;
                    position:absolute;
                    inset:0;
                    background: #0002;
                    z-index:1;
                    opacity:0;
                    transition:inherit;
                    transition-property:opacity;
                }
                :host(.xOpen) > .backdrop { opacity:1; }
                .wrapper {
                    all:inherit;
                    visibility: visible;
                    inset: 0;
                    xposition-anchor: --box;
                    xposition-area:center center;
                    xheight:100%;
                    xwidth:100%;
                }

                :host([placement="right"]) > .wrapper { transform: translateX(100%); }
                :host([placement="left"]) > .wrapper { transform: translateX(-100%); }
                :host([placement="top"]) > .wrapper { transform: translateY(-100%); }
                :host([placement="bottom"]) > .wrapper { transform: translateY(100%); }

                :host([placement="right"].xOpen) > .wrapper {
                    left: auto;
                    width: fit-content;
                    transform: translateX(0);
                }
                :host([placement="left"].xOpen) > .wrapper {
                    right: auto;
                    width: fit-content;
                    transform: translateX(0);
                }
                :host([placement="top"].xOpen) > .wrapper {
                    bottom: auto;
                    width: fit-content;
                    transform: translateY(0);
                }
                :host([placement="bottom"].xOpen) > .wrapper {
                    top: auto;
                    width: fit-content;
                    transform: translateY(0);
                }
                </style>
            `
            this.addEventListener('beforetoggle', e => {
                if (e.newState === "open") {
                    this.removeAttribute('popover');
                    this.classList.add('xOpen');
                } else {
                    this.setAttribute('popover', 'auto');
                    this.classList.remove('xOpen');
                }
            });
        }
    }

    setupSwipe() {
        this.addEventListener('touchstart', (e) => {
            if (!this.matches(':popover-open')) return;

            this.currentX = this.startX = e.touches[0].clientX;
            this.currentY = this.startY = e.touches[0].clientY;
            this.isDragging = true;
            this.style.transition = 'none';
        }, { passive: true });

        this.addEventListener('touchmove', (e) => {
            if (!this.isDragging) return;
            const placement = this.placement;

            this.currentX = e.touches[0].clientX;
            this.currentY = e.touches[0].clientY;

            const deltaX = this.currentX - this.startX;
            const deltaY = this.currentY - this.startY;

            // Only allow swipe in close direction
            if ((placement === 'right' && deltaX > 0) ||
                (placement === 'left' && deltaX < 0) ||
                (placement === 'top' && deltaY < 0) ||
                (placement === 'bottom' && deltaY > 0)) {

                this.style.transform = placement === 'right' || placement === 'left'
                    ? `translateX(${deltaX}px)`
                    : `translateY(${deltaY}px)`;
            }
        }, { passive: true });

        const end = () => {
            if (!this.isDragging) return;
            const placement = this.placement;
            this.isDragging = false;

            this.style.transition = '';

            const deltaX = this.currentX - this.startX;
            const deltaY = this.currentY - this.startY;
            const threshold = 100;

            const shouldClose =
                (placement === 'right' && deltaX > threshold) ||
                (placement === 'left' && deltaX < -threshold) ||
                (placement === 'top' && deltaY < -threshold) ||
                (placement === 'bottom' && deltaY > threshold);

            if (shouldClose) {
                this.hidePopover();
            } else {
                this.style.transform = placement === 'right' || placement === 'left' ? 'translateX(0)' : 'translateY(0)';
            }
        };
        this.addEventListener('touchend', end);
        this.addEventListener('touchcancel', () => { // interrupted swipe: no distance, back to the open position
            this.currentX = this.startX;
            this.currentY = this.startY;
            end();
        });
    }
}

// Register custom element
