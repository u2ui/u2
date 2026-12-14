///////////////////////////
// cssImport

const cssImported = Object.create(null); // keyed by url — an array here means dictionary mode
export function importCss(url, options={}) {
    return new Promise((resolve, reject) => {
        const link = _importCss(url, options);
        if (link==null) resolve({available:true}); // already loaded
        else {
            const settle = () => link.onload = link.onerror = null; // once settled the handlers are done
            link.onload  = () => { settle(); resolve({available:false}); };
            link.onerror = () => { // a later call may try again: no longer "imported"
                settle();
                link.remove();
                delete cssImported[url];
                delete cssImported[link.href]; // the key, if the url was resolved
                reject(new Error('could not load css ' + url)); // which url failed
            };
        }
    });
}

function _importCss(url, options){
    // handle relative urls
    if (url.startsWith('./')) {
        // better?
        // const e = new Error();
        // const lines = e.stack.split('\n');
        // lines[0] === 'Error' && lines.shift();
        // const calledFile = lines[1].match(/[a-z]+:[^?:]+/);
        // url = new URL(calledFile[0]+'/.'+url).toString();
        const own = import.meta.url.split('?')[0];
        const calledFile = new Error().stack.split('\n') // the first file in the stack that is not this one: any engine, also with a port
            .map(line => line.match(/(?:https?|file):\/\/[^\s)]+?(?=:\d+:\d+)/)?.[0])
            .find(file => file && file.split('?')[0] !== own);
        const calledUrl = new URL(calledFile);
        calledUrl.search = '';
        url = new URL(url, calledUrl).toString();
    }

    const rootNode = options.for ?? document.head ?? document.documentElement;

    if (cssImported[url]) return; // check if imported already
    cssImported[url] = true;

    for (const el of rootNode.querySelectorAll('link[rel=stylesheet]')) { // check if manually added
        cssImported[el.href] = true; // cache
        if (el.href === url) return;
    }
    const link = rootNode.ownerDocument.createElement('link');
    link.rel = 'stylesheet';
    if (options.media) link.media = options.media;

    link.href = url;
    rootGetStyleWrapper(rootNode).append(link);
    //styleWrapper.append(link);
    return link;
}


const styleWrappers = new WeakMap();
function rootGetStyleWrapper(root) {
    let styleWrapper = styleWrappers.get(root);
    if (!styleWrapper) {
        styleWrapper = document.createElement('div');
        root.prepend(styleWrapper);
        styleWrappers.set(root, styleWrapper);
    }
    return styleWrapper;
}

