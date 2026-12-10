import { importCss } from "./utils.js";
import { define } from "./Element.js";

// exports, not a global: every copy of u2 on a page loads its own version

/** Load the module of js/`name`. */
export function js(name){
    return import(import.meta.resolve('../js/'+name+'/'+name+'.js'));
}

/** Load el/`name`, its css into the document and its element into the global registry. */
export function el(name, options){
    importCss(import.meta.resolve('../el/'+name+'/'+name+'.css'), options);
    return import(import.meta.resolve('../el/'+name+'/'+name+'.js')).then(mod => (define(customElements, name, mod), mod));
}
