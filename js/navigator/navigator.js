import './url-change-event.js';

// ==================== CONFIG ====================
const CONFIG = {
  cacheSize: 50,
  prefetchDelay: 100,
  mouseProximity: 200,
  cacheDuration: 3 * 60 * 60 * 1000, // 3 hours
  cacheVersion: 'v1',
};

// ==================== STATE ====================
const state = {
  pageCache: new Map(),
  prefetchQueue: new Set(),
  failedUrls: new Set(),
  mouse: { x: 0, y: 0 },
  isIdle: false,
  idleTimer: null,
  persistentCache: null,
};

// ==================== PERSISTENT STORAGE ====================
class PersistentStorage {
  static async init() {
    if ('caches' in globalThis) {
      state.persistentCache = await caches.open(`router-cache-${CONFIG.cacheVersion}`);
      return 'Cache API';
    }
    state.persistentCache = 'localStorage';
    return 'localStorage';
  }
  
  static async get(url) {
    const now = Date.now();
    
    if (state.persistentCache === 'localStorage') {
      try {
        const item = localStorage.getItem(`router:${url}`);
        if (!item) return null;
        
        const data = JSON.parse(item);
        if (now - data.timestamp > CONFIG.cacheDuration) {
          localStorage.removeItem(`router:${url}`);
          return null;
        }
        return data.html;
      } catch {
        return null;
      }
    }
    
    // Cache API
    try {
      const response = await state.persistentCache.match(url);
      if (!response) return null;
      
      const timestamp = Number(response.headers.get('X-Cached-Time') ?? '0');
      if (now - timestamp > CONFIG.cacheDuration) {
        await state.persistentCache.delete(url);
        return null;
      }
      
      return await response.text();
    } catch {
      return null;
    }
  }
  
  static async set(url, html) {
    const now = Date.now();
    
    if (state.persistentCache === 'localStorage') {
      try {
        const data = { html, timestamp: now };
        localStorage.setItem(`router:${url}`, JSON.stringify(data));
        this.cleanup();
      } catch (error) {
        if (error.name === 'QuotaExceededError') this.cleanup(true);
      }
      return;
    }
    
    // Cache API
    try {
      const response = new Response(html, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'X-Cached-Time': String(now),
        },
      });
      await state.persistentCache.put(url, response);
    } catch (error) {
      console.warn('Cache write failed:', error);
    }
  }
  
  static cleanup(force = false) {
    if (state.persistentCache !== 'localStorage') return;
    
    const now = Date.now();
    const keys = Object.keys(localStorage).filter(k => k.startsWith('router:'));
    
    for (const key of keys) {
      try {
        const item = JSON.parse(localStorage.getItem(key));
        if (force || now - item.timestamp > CONFIG.cacheDuration) localStorage.removeItem(key);
      } catch {
        localStorage.removeItem(key);
      }
    }
  }
}

// ==================== DOM MORPHING (IdleCallback optimized) ====================
class Morph {
  static morph(oldNode, newNode) {
    if (oldNode.nodeType === Node.TEXT_NODE) {
      if (oldNode.nodeValue !== newNode.nodeValue) oldNode.nodeValue = newNode.nodeValue;
      return;
    }
    this.#morphAttributes(oldNode, newNode);
    this.#morphChildren(oldNode, newNode);
  }
  
  static #morphAttributes(oldNode, newNode) {
    const oldAttrs = oldNode.attributes;
    const newAttrs = newNode.attributes;
    if (newAttrs) { // Update/Add attributes
      for (const attr of newAttrs) {
        if (oldNode.getAttribute(attr.name) !== attr.value) oldNode.setAttribute(attr.name, attr.value);
      }
    }
    if (oldAttrs) { // Remove old attributes
      for (let i = oldAttrs.length - 1; i >= 0; i--) {
        const attr = oldAttrs[i];
        if (!newNode.hasAttribute(attr.name)) oldNode.removeAttribute(attr.name);
      }
    }
  }
  static #morphChildren(oldNode, newNode) {
    const oldChildren = [...oldNode.childNodes];
    const newChildren = [...newNode.childNodes];
    const maxLen = Math.max(oldChildren.length, newChildren.length);

    for (let i = 0; i < maxLen; i++) {
      const oldChild = oldChildren[i];
      const newChild = newChildren[i];
      
      if (!oldChild && newChild) oldNode.append(newChild);
      else if (oldChild && !newChild) oldChild.remove();
      else if (oldChild && newChild) this.#shouldReplace(oldChild, newChild) ? oldChild.replaceWith(newChild) : this.morph(oldChild, newChild);
    }
  }
  static #shouldReplace(oldNode, newNode) {
    if (oldNode.nodeType !== newNode.nodeType) return true;
    if (oldNode.nodeType === Node.TEXT_NODE) return oldNode.textContent !== newNode.textContent;
    return oldNode.tagName !== newNode.tagName || oldNode.id !== newNode.id;
  }
}

// import morphdom from 'https://esm.sh/morphdom@2.7.4';
// morphdom(oldNode, newNode);
// import nanomorph from 'https://esm.sh/nanomorph@5.4.3';
// nanomorph(oldNode, newNode);
// import Idiomorph from 'https://esm.sh/idiomorph@0.3.0';
// Idiomorph.morph(oldNode, newNode);

function morphDocument(newDoc) {
  // ideally the whole document including the head would be morphed, but then generated css can get lost... :(
  //morphdom(document.body, newDoc.body);
  //morphdom(document.documentElement, newDoc.documentElement);
  document.title = newDoc.title;
  Morph.morph(document.body, newDoc.body);
}


// ==================== UTILITIES ====================
const Utils = {
    isInternalLink(url) {
        try {
            const link = new URL(url, location.origin);
            return link.origin === location.origin;
        } catch {
            return false;
        }
    },
    getDistance(x1, y1, x2, y2) {
        return Math.hypot(x2 - x1, y2 - y1);
    },
    idlePromise(options) {
        return new Promise(resolve => {
            if ('requestIdleCallback' in globalThis) {
                requestIdleCallback(resolve, options);
            } else {
                setTimeout(resolve, 1);
            }
        });
    },
};

// ==================== CACHE MANAGEMENT ====================
class CacheManager {
  static addToCache(url, html) {
    if (state.pageCache.size >= CONFIG.cacheSize) {
      const firstKey = state.pageCache.keys().next().value;
      state.pageCache.delete(firstKey);
    }
    
    state.pageCache.set(url, html);
    PersistentStorage.set(url, html);
  }
  
  static async fetchPage(url) {
    // Blacklist-Check
    if (state.failedUrls.has(url)) return null;

    // 1. Memory Cache
    if (state.pageCache.has(url)) return state.pageCache.get(url);
    
    // 2. Persistent Storage
    const cachedHtml = await PersistentStorage.get(url);
    if (cachedHtml) {
      state.pageCache.set(url, cachedHtml);
      return cachedHtml;
    }
    
    // 3. Network
    try {
      const response = await fetch(url, {
        headers: { 'X-Requested-With': 'SmartRouter' },
      });
      
      
      if (!response.ok) {
        state.failedUrls.add(url); // add to the blacklist
        return null;
      }
      
      const html = await response.text();
      this.addToCache(url, html);
      return html;
    } catch (error) {
        console.error('Fetch failed:', url, error);
        return null;
    }
  }
}


// ==================== PAGE NAVIGATION ====================
let loads = 0; // a newer navigation makes an older one stale
async function loadPage(url, shouldUpdateHistory = true) {
    const load = ++loads;
    const html = await CacheManager.fetchPage(url);
    if (load !== loads) return; // fast clicks / back: an older page must not be shown last
    if (!html) {
        location.href = url;
        return;
    }
    
    // parse with DOMParser
    const newDoc = new DOMParser().parseFromString(html, 'text/html');
    
    document.startViewTransition ? document.startViewTransition(() => morphDocument(newDoc)) : morphDocument(newDoc);
    
    if (shouldUpdateHistory) history.pushState({ url }, '', url);

    scrollTo({ top: 0, behavior: 'instant' });
    
    Prefetch.scheduleIdlePrefetch();
}

// ==================== PREFETCHING ====================
class Prefetch {
    static getAllInternalLinks() {
        const links = [];

        for (const link of document.querySelectorAll('a[href]')) {
            const href = link.href;
            if (!href || !Utils.isInternalLink(href) || link.hasAttribute('download')) continue;

            const url = new URL(href, location.origin).href;
            if (url.split('#')[0] === location.href.split('#')[0]) continue; // the page itself (hash link)
            if (state.pageCache.has(url)) continue;

            const rect = link.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;
            const distance = Utils.getDistance(state.mouse.x, state.mouse.y, centerX, centerY);

            links.push({ url, distance, element: link });
        }

        return links;
    }

    static async prefetchLinks() {
        if (!state.isIdle || navigator.connection?.saveData) return; // the user asked to save data

        const links = this.getAllInternalLinks();
        links.sort((a, b) => a.distance - b.distance);

        // priority: links near the mouse
        const nearbyLinks = links.filter(l => l.distance < CONFIG.mouseProximity);
        const otherLinks = links.filter(l => l.distance >= CONFIG.mouseProximity);

        // Prefetch
        for (const link of nearbyLinks.slice(0, 3)) {
            if (!state.isIdle || state.prefetchQueue.has(link.url)) continue;
            await Utils.idlePromise({ timeout: 2000 });
            state.prefetchQueue.add(link.url);
            await CacheManager.fetchPage(link.url);
            state.prefetchQueue.delete(link.url);
        }

        // the remaining links (rate-limited)
        for (const link of otherLinks.slice(0, 10)) {
            if (!state.isIdle || state.prefetchQueue.has(link.url)) break;
            await Utils.idlePromise({ timeout: 2000 });
            state.prefetchQueue.add(link.url);
            await CacheManager.fetchPage(link.url);
            state.prefetchQueue.delete(link.url);
            await new Promise(resolve => setTimeout(resolve, 100));
        }
    }

    static scheduleIdlePrefetch() {
        clearTimeout(state.idleTimer);
        state.isIdle = false;

        state.idleTimer = setTimeout(() => {
            state.isIdle = true;
            this.prefetchLinks();
        }, CONFIG.prefetchDelay);
    }
}

// ==================== EVENT HANDLERS ====================
class EventHandlers {
    static setupLinkInterception() {
        document.addEventListener('click', (e) => {
            if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return; // native: new tab, window, download …

            const link = e.target.closest('a');
            const href = link?.href;

            if (!href || link.target || link.hasAttribute('download') || link.relList.contains('external') || link.isContentEditable || !Utils.isInternalLink(href)) return;

            const sameDoc = location.href.replace(/#.*$/, '') === href.replace(/#.*$/, '');

            if (link.hash && sameDoc) return; // same document, but hash-link: don't preventDefault
            e.preventDefault();
            if (sameDoc) return; // same document, nothing to load, but prevent reload

            loadPage(link.href);

        }, { passive: false });
    }

    static setupHistoryNavigation() {
        addEventListener('popstate', (e) => {
            if (e.state === null) return; // hash-links only? ok?
            if (e.state.source === 'u2-target') { // todo, make it generic
              console.log('new url handled by u2-navigable');
              return;
            }
            const url = e.state?.url ?? location.href;
            // todo: from hash-link to same document without hash, it is should not load
            loadPage(url, false);
        });
    }

    static setupMouseTracking() {
        document.addEventListener('mousemove', (e) => {
            state.mouse.x = e.clientX;
            state.mouse.y = e.clientY;
        }, { passive: true });
    }

    static setupIdleDetection() {
        for (const event of ['scroll', 'mousemove', 'keydown', 'click', 'touchstart']) {
            addEventListener(event, () => Prefetch.scheduleIdlePrefetch(), {
                passive: true
            });
        }
    }
}

// ==================== INITIALIZATION ====================
async function init() {
  // Persistent Storage
  const storageType = await PersistentStorage.init();
  //console.log(`🚀 Smart Router initialized (${storageType})`);
  
  // Cleanup
  PersistentStorage.cleanup();
  
  // Cache current page
  CacheManager.addToCache(location.href, document.documentElement.outerHTML);
  
  // History state
  history.replaceState({ url: location.href }, '', location.href);
  
  // Event listeners
  EventHandlers.setupLinkInterception();
  EventHandlers.setupHistoryNavigation();
  EventHandlers.setupMouseTracking();
  EventHandlers.setupIdleDetection();
  
  // Start prefetching
  Prefetch.scheduleIdlePrefetch();
}

// Auto-init
init();
