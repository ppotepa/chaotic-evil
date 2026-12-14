'use strict';
// The one HTML escaper. esc(s, {apos:false}) leaves the apostrophe alone (escPlain), for text that never sits in a single-quoted attribute.
const esc=(s,o)=>String(s??'').replace(o?.apos===false?/[&<>"]/g:/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const escPlain=s=>esc(s,{apos:false});
// Authored, entirely fictional campaign. All communication is local to this file.
const B=(a,b)=>[a,b];
