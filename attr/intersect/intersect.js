/* Copyright (c) 2016 Tobias Buschor https://goo.gl/gl0mbf | MIT License https://goo.gl/HgajeK */

export default {
    connected(el) {
        //const el = this.element;
        const style = getComputedStyle(el);
        const threshold = Math.min(1, Math.max(0, parseFloat(style.getPropertyValue('--u2-intersect-threshold').trim()) || 0)); // outside 0..1 the observer throws
        const margin = style.getPropertyValue('--u2-intersect-margin') || '0px';

        const thresholds = new Set([threshold, 0, 1, 0.5]);
        let wasOnTarget;

        el.u2IntersectionObserver = new IntersectionObserver(entries=>{
            let attrValue = '';
            const entry = entries[0];
            const ratio = entry.intersectionRatio;
            let onTarget = false;
            if (entry.isIntersecting) {
                for (const val of thresholds) {
                    if (ratio >= val) attrValue += ' '+val;
                }
                if (ratio >= threshold) onTarget = true;
            }


            if (entry.boundingClientRect.top + entry.boundingClientRect.height / 2 < innerHeight / 2) {
                attrValue += ' above';
            }

            el.setAttribute('u2-intersect', attrValue.trim());
            el.classList.toggle('u2-intersected', onTarget);
            if (onTarget === wasOnTarget) return; // the other thresholds: no enter after enter
            wasOnTarget = onTarget;
            el.dispatchEvent(new CustomEvent('u2-intersect.'+(onTarget?'enter':'leave'), {bubbles:true}));
        }, {
            //root: document.scrollingElement,
            rootMargin: margin,
            threshold: thresholds,
        });
        el.u2IntersectionObserver.observe(el);
        return () => { el.u2IntersectionObserver.disconnect(); delete el.u2IntersectionObserver; };
    },
    changed() {}, // the value is its own output, not its input
};

/*
old code:
import 'https://cdn.jsdelivr.net/npm/wicked-elements@3.1.2/min.js';
wickedElements.define(
    '[u2-intersect]', {
        init() {},
        connected() {
            const el = this.element;
            const style = getComputedStyle(el);
            const threshold = parseFloat(style.getPropertyValue('--u2-intersect-threshold').trim()) || 0;
            const margin = style.getPropertyValue('--u2-intersect-margin') || '0px';

            const thresholds = new Set([threshold, 0, 1, 0.5]);

            this.u2IntersectionObserver = new IntersectionObserver(entries=>{
                let attrValue = '';
                const entry = entries[0];
                let ratio = entry.intersectionRatio;
                let onTarget = false;
                if (entry.isIntersecting) {
                    for (const val of thresholds) {
                        if (ratio >= val) attrValue += ' '+val;
                    }
                    if (ratio >= threshold) onTarget = true;
                }


                if (entry.boundingClientRect.top + entry.boundingClientRect.height / 2 < innerHeight / 2) {
                    attrValue += ' above';
                }

                attrValue = attrValue.trim();
				el.setAttribute('u2-intersect', attrValue);
                el.classList[onTarget?'add':'remove']('u2-intersected');

                //var event = new CustomEvent('u2-intersected-'+(onTarget?'in':'out'), /*{bubbles:true}* / );
                //el.dispatchEvent(event);
			}, {
				//root: document.scrollingElement,
				rootMargin: margin,
				threshold: thresholds,
			});
            this.u2IntersectionObserver.observe(el);
        },
        disconnected() {
            this.u2IntersectionObserver.unobserve(el);
        },
    }
);
*/