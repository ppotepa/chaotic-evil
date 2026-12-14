'use strict';
/* STORAGE (adapter): the one place that reaches the browser's local storage. Every method throws when there is no storage or it is full,
 * as the page's own storage does; the callers decide what a failure means (kernel/state.js: no save; kernel/settings.js: the default).
 *   get(key) / set(key,value) / remove(key)   plain string values
 *   box()                                     the storage object itself, or null when the page has none (mornings keep many keys) */
const STORAGE=(()=>{
const box=()=>{try{return typeof localStorage!=='undefined'?localStorage:null}catch{return null}};   // browser API: storage may be missing or blocked
return {get:key=>localStorage.getItem(key),set:(key,value)=>localStorage.setItem(key,value),remove:key=>localStorage.removeItem(key),box};
})();
