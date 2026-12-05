import '../../vendor/dragdroptouch/DragDropTouch.js';

const css = `
[u2-draghandle] {
    cursor: grab;
    touch-action: none; /* needed? probably yes */
}
`;
document.head.insertAdjacentHTML('afterbegin', `<style>${css}</style>`);


// pointermove instead of pointerover/-out: moves INSIDE a shadow root fire no over/out events for a
// document listener (target & relatedTarget are both retargeted to the host -> same node -> the
// event is suppressed). pointermove fires continuously, and composedPath()[0] is the real element
// under the pointer – in shadow DOM as well.
let activeDraggable = null;
// Pressed: a drag may be starting, and the pointer leaves a small handle before it does. Tracked here,
// not by e.buttons: some setups (pen + touch + mouse on X11) report buttons=1 on every move.
let pressed = false;
const update = e => {
    const handle = e.composedPath()[0]?.closest?.('[u2-draghandle]');
    const draggable = handle?.closest('[draggable]') ?? null;
    if (draggable === activeDraggable) return; // no change -> nothing to do
    activeDraggable?.setAttribute('draggable', 'false');
    activeDraggable = draggable;
    draggable?.setAttribute('draggable', 'true');
};
document.addEventListener('pointermove', e => pressed || update(e), true);
document.addEventListener('pointerdown', e => { update(e); pressed = true; }, true);
for (const type of ['pointerup', 'pointercancel', 'dragend']) document.addEventListener(type, () => pressed = false, true);
