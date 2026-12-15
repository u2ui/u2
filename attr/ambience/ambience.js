/* Reads the colors of an image (video, canvas) inside the element and shares them as custom properties */

// the first one presented: a hidden one, or one in a hidden part inside (an inactive slide, a closed tab), gives no color
const SOURCE = ':scope :is(img, video, canvas):not([hidden], [aria-hidden=true], :scope [hidden] *, :scope [aria-hidden=true] *)';
const SIZE = 64; // pixels on the longer side: enough for a palette, cheap to count
const COUNT = 5; // colors in the palette
const GROUPS = 12; // found first: finer than the palette, a pale sky and a golden field stay apart
const DISTINCT = .1; // oklab distance below which two colors count as one group
const APART = .15; // oklab distance the palette colors keep, as long as the image has enough
const GRAY = .05; // weight of a colorless area against a colorful one (chroma about .1 - .3)

export default {
    connected(el) {
        const selector = el.getAttribute('u2-ambience').trim() || SOURCE;
        try { el.querySelector(selector); } catch (error) { return console.warn('u2-ambience: invalid selector', el, error); }
        let source;
        const read = () => {
            if (!source || !ready(source)) return; // its load event reads it
            let colors;
            try { colors = extract(source); } catch (error) {
                return console.warn('u2-ambience: cannot read the pixels, a cross-origin source needs crossorigin=anonymous', source, error);
            }
            if (!colors) return; // all transparent
            colors.palette.forEach((c, i) => el.style.setProperty(`--u2-ambience-${i + 1}`, c.color));
            el.style.setProperty('--u2-ambience-accent', colors.accent.color);
            el.dispatchEvent(new CustomEvent('u2-ambience.change', {bubbles: true, detail: colors}));
        };
        // the old colors stay until the new source has its own
        const update = () => {
            const found = el.querySelector(selector);
            if (found === source) return;
            source = found;
            read();
        };
        const loaded = e => e.target === source && read(); // also a new src of the same image
        const types = ['load', 'loadeddata', 'seeked']; // they do not bubble: captured
        for (const type of types) el.addEventListener(type, loaded, true);
        const mo = new MutationObserver(update); // a slide, a tab, a new image: the source may change
        mo.observe(el, {subtree: true, childList: true, attributes: true});
        update();
        return () => {
            mo.disconnect();
            for (const type of types) el.removeEventListener(type, loaded, true);
            for (const name of [...el.style]) name.startsWith('--u2-ambience-') && el.style.removeProperty(name);
        };
    },
};

const size = src => src.localName === 'img' ? [src.naturalWidth, src.naturalHeight]
    : src.localName === 'video' ? [src.videoWidth, src.videoHeight] : [src.width, src.height];

const ready = src => src.localName === 'img' ? src.complete && src.naturalWidth
    : src.localName === 'video' ? src.readyState >= 2 : src.width && src.height;

/** The palette of the source: up to five distinct colors, by area and colorfulness (repeating the last if there
 *  are fewer), and the accent (the most vivid), each {color, share}. */
function extract(src) {
    const [w, h] = size(src);
    const scale = Math.min(1, SIZE / Math.max(w, h));
    const canvas = new OffscreenCanvas(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    let step = src;
    if (scale < .25) { // one big step skips most pixels: an intermediate one averages them
        step = new OffscreenCanvas(canvas.width * 4, canvas.height * 4);
        step.getContext('2d').drawImage(src, 0, 0, step.width, step.height);
    }
    ctx.drawImage(step, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data; // throws for a tainted canvas

    // 3 bits per channel: 512 buckets, each the sum of its pixels, for their average color
    const sums = new Float64Array(512 * 4);
    let total = 0;
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue; // transparent: no color
        const r = data[i], g = data[i + 1], b = data[i + 2], k = (r >> 5 << 6 | g >> 5 << 3 | b >> 5) * 4;
        sums[k]++; sums[k + 1] += r; sums[k + 2] += g; sums[k + 3] += b;
        total++;
    }
    if (!total) return;
    const buckets = []; // in oklab: distances and chroma as the eye sees them
    for (let k = 0; k < sums.length; k += 4) {
        const n = sums[k];
        if (n) buckets.push({lab: oklab([sums[k + 1] / n, sums[k + 2] / n, sums[k + 3] / n]), share: n / total});
    }
    // ranked by area and colorfulness: the eye picks the sky or the field, not the larger gray cloud or shadow
    buckets.sort((a, b) => weight(b) - weight(a));

    // groups (k-means): start with the leading buckets that differ, then each bucket to the nearest
    // center, each center the mean of its buckets; an area spread over several buckets ends up as one
    let centers = [];
    for (const c of buckets) {
        if (centers.length === GROUPS) break;
        if (centers.every(p => distance(p, c.lab) > DISTINCT)) centers.push(c.lab);
    }
    let groups;
    for (let round = 0; round < 4; round++) {
        groups = centers.map(() => ({lab: [0, 0, 0], share: 0, members: []}));
        for (const c of buckets) {
            const g = groups[nearest(centers, c.lab)];
            g.share += c.share;
            g.members.push(c.lab);
            for (let i = 0; i < 3; i++) g.lab[i] += c.lab[i] * c.share;
        }
        centers = groups.map((g, i) => g.share ? g.lab.map(v => v / g.share) : centers[i]);
    }
    // each group shown as its bucket nearest the mean: a color of the image, not a muddy mix
    const ranked = groups.map((g, i) => g.share && {lab: g.members[nearest(g.members, centers[i])], share: g.share})
        .filter(Boolean).sort((a, b) => weight(b) - weight(a));
    // the leading ones that differ: a palette, not five shades of the same field; too few: the next ones
    const palette = [];
    for (const c of ranked) if (palette.length < COUNT && palette.every(p => distance(p.lab, c.lab) > APART)) palette.push(c);
    for (const c of ranked) if (palette.length < COUNT && !palette.includes(c)) palette.push(c);
    while (palette.length < COUNT) palette.push(palette.at(-1)); // an image of fewer colors

    // the accent among the buckets that cover enough of the image, else among the palette
    const vivid = buckets.filter(c => c.share >= .02).sort((a, b) => b.share - a.share);
    if (!vivid.length) vivid.push(...palette);
    const most = Math.max(...vivid.map(c => chroma(c.lab)));
    const accent = most < .04 ? palette[0] : vivid.find(c => chroma(c.lab) >= most * .9); // nearly as vivid: the most common

    const entry = ({lab, share}) => ({color: hex(lab), share});
    return {palette: palette.map(entry), accent: entry(accent)};
}

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const nearest = (list, lab) => list.reduce((best, c, i) => distance(c, lab) < distance(list[best], lab) ? i : best, 0);
const chroma = ([, a, b]) => Math.hypot(a, b);
const weight = c => c.share * (GRAY + chroma(c.lab));

// sRGB (0-255) ⇄ OKLab, https://bottosson.github.io/posts/oklab/
function oklab(rgb) {
    const [r, g, b] = rgb.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
    const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
    const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [
        .2104542553 * l + .7936177850 * m - .0040720468 * s,
        1.9779984951 * l - 2.4285922050 * m + .4505937099 * s,
        .0259040371 * l + .7827717662 * m - .8086757660 * s,
    ];
}
function hex([L, a, b]) {
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3;
    const m = (L - .1055613458 * a - .0638541728 * b) ** 3;
    const s = (L - .0894841775 * a - 1.2914855480 * b) ** 3;
    const rgb = [
        4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
        -.0041960863 * l - .7034186147 * m + 1.7076147010 * s,
    ].map(v => Math.round(255 * Math.min(1, Math.max(0, v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055))));
    return '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');
}
