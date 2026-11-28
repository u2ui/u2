import { test, truthy, equal, near, fixture, frame, after } from '../../../u2/tests/harness.js';
import { Placer } from '../Placer.js';

after(() => scrollTo(0, 0));
const vw = () => document.documentElement.clientWidth, vh = () => document.documentElement.clientHeight;
/** A fixed layer of 100x50 and a target box at x/y (viewport px). */
function scene(x, y) {
    const root = fixture(`<div style="position:fixed; left:${x}px; top:${y}px; width:80px; height:30px" id=target></div>
        <div style="position:fixed; width:100px; height:50px; margin:0" id=layer></div>`).parentNode;
    return [root.querySelector('#target'), root.querySelector('#layer')];
}
const place = async (options, x = 200, y = 200) => {
    const [target, layer] = scene(x, y);
    const placer = new Placer(layer, options);
    placer.toElement(target);
    await frame();
    return [layer.getBoundingClientRect(), target.getBoundingClientRect(), placer];
};

test('default: below the target, left aligned', async () => {
    const [l, t, placer] = await place();
    near(l.top, t.bottom, 'below');
    near(l.left, t.left, 'left aligned');
    equal([placer.positionX, placer.positionY], ['prepend', 'after']);
});

test('x/y: before, after, append, center', async () => {
    let [l, t] = await place({ x: 'after', y: 'prepend' });
    near(l.left, t.right, 'right of it'); near(l.top, t.top, 'top aligned');
    [l, t] = await place({ x: 'append', y: 'before' });
    near(l.right, t.right, 'right aligned'); near(l.bottom, t.top, 'above');
    [l, t] = await place({ x: 'center', y: 'center' });
    near(l.left + 50, t.left + 40, 'centered'); near(l.top + 25, t.top + 15, 'centered');
});

test('margin keeps a distance', async () => {
    const [l, t] = await place({ margin: 10 });
    near(l.top, t.bottom + 10, 'gap below');
});

test('no room below: it switches to above', async () => {
    const [l, t, placer] = await place({}, 200, vh() - 40);
    near(l.bottom, t.top, 'above');
    equal(placer.positionY, 'before');
});

test('no room on the right: aligned to the right edge of the target instead', async () => {
    const [l, t, placer] = await place({}, vw() - 90, 200);
    near(l.right, t.right, 'right aligned');
    equal(placer.positionX, 'append');
});

test('stays in the window', async () => {
    const [l] = await place({ x: 'after', switchSide: false }, vw() - 30, 200);
    truthy(l.right <= vw() + .5, `inside (${l.right} <= ${vw()})`);
});

test('switchSide and stayInWindow can be turned off', async () => {
    const [l, t] = await place({ switchSide: false, stayInWindow: false }, 200, vh() - 40);
    near(l.top, t.bottom, 'below even if it overflows');
});

test('an absolute layer in a scrolled page', async () => {
    const root = fixture(`<div style="height:200vh"><div style="height:450px"></div><div id=target style="width:80px; height:30px"></div></div>
        <div id=layer style="position:absolute; width:100px; height:50px"></div>`).parentNode;
    scrollTo({ top: 400, behavior: 'instant' }); // a smooth scroll would still be on its way
    const [target, layer] = [root.querySelector('#target'), root.querySelector('#layer')];
    new Placer(layer).toElement(target);
    await frame();
    near(layer.getBoundingClientRect().top, target.getBoundingClientRect().bottom, 'below, scroll offset included');
    scrollTo(0, 0);
});

test('followElement: follows the target while it moves', async () => {
    const [target, layer] = scene(100, 100);
    const placer = new Placer(layer);
    after(() => placer.unfollow());
    placer.followElement(target);
    await frame();
    target.style.top = '150px';
    document.dispatchEvent(new Event('scroll'));
    await frame();
    near(layer.getBoundingClientRect().top, 180, 'moved along');
    placer.unfollow();
    target.style.top = '50px';
    document.dispatchEvent(new Event('scroll'));
    await frame();
    near(layer.getBoundingClientRect().top, 180, 'not after unfollow');
});

test('following stops by itself when the target is gone', async () => {
    const [target, layer] = scene(100, 100);
    const placer = new Placer(layer);
    placer.followElement(target);
    target.remove();
    document.dispatchEvent(new Event('scroll'));
    equal(placer.following, null);
});

test('an absolute layer inside a positioned parent: placed relative to that parent', async () => {
    const root = fixture(`<div style="position:relative; margin:100px 0 0 150px; width:400px; height:300px" id=parent>
        <div style="position:absolute; left:40px; top:60px; width:80px; height:30px" id=target></div>
        <div style="position:absolute; width:100px; height:50px" id=layer></div></div>`).parentNode;
    const [target, layer] = ['#target', '#layer'].map(s => root.querySelector(s));
    new Placer(layer).toElement(target);
    await frame();
    const l = layer.getBoundingClientRect(), t = target.getBoundingClientRect();
    near(l.top, t.bottom, 'below');
    near(l.left, t.left, 'left aligned');
});

test('switching sides: after → before at the right edge, prepend → append at the bottom', async () => {
    let [l, t, p] = await place({ x: 'after', y: 'center' }, vw() - 90, 200);
    near(l.right, t.left, 'left of it');
    equal(p.positionX, 'before');
    [l, t, p] = await place({ x: 'center', y: 'prepend' }, 200, vh() - 35);
    near(l.bottom, t.bottom, 'bottom aligned to it');
    equal(p.positionY, 'append');
});

test('no room on the left or above: the other side, also without stayInWindow', async () => {
    let [l, t] = await place({ x: 'before', y: 'center', stayInWindow: false }, 20, 200);
    near(l.left, t.right, 'right of it instead');
    [l, t] = await place({ x: 'center', y: 'before', stayInWindow: false }, 200, 10);
    near(l.top, t.bottom, 'below it instead');
});

test('followElement(): the same element again is a no-op, null stops following', async () => {
    const [target, layer] = scene(200, 200);
    const placer = new Placer(layer);
    placer.followElement(target);
    const interval = placer.followInterval;
    placer.followElement(target);
    equal(placer.followInterval, interval, 'not restarted');
    placer.followElement(null);
    equal(placer.following, null);
});

test('stays in the window at the bottom right too', async () => {
    const [l] = await place({ x: 'after', y: 'after', switchSide: false }, vw() - 20, vh() - 10);
    truthy(l.right <= vw() + 0.5 && l.bottom <= vh() + 0.5, `inside (${l.right}, ${l.bottom})`);
});
