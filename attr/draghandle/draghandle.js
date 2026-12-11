import '../../vendor/dragdroptouch/DragDropTouch.js';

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
    // armed: the pointer elsewhere disarms it, so the document is followed until then
    for (const [type, fn] of tracking) document[draggable ? 'addEventListener' : 'removeEventListener'](type, fn, true);
};
const move = e => pressed || update(e);
const down = e => { update(e); pressed = !!activeDraggable; }; // only while armed: the release is followed then
const tracking = [['pointermove', move], ['pointerdown', down], ...['pointerup', 'pointercancel', 'dragend'].map(type => [type, () => pressed = false])];

// a handle arms its container, delegated from its root
export default { capture: { pointermove: move, pointerdown: down } };
