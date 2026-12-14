'use strict';
/* ACQUAINT: the people a person knows and how (docs/game-model.md 14b item 16), from the town graph (data-catalog.js TOWN_GRAPH) and the circles.
 * of(state, id) -> [{id, name, how}] with how in: coworker | club | neighbour | family | forum | shop | parish | friend. The nine by their first names
 * (people keep their Polish names in both languages), the side characters that have a first name. A person who left town is not listed.
 * fact(state, id) -> one line about a person of the nine, in the game language (data-people.js: what they do). Pure and deterministic. */
const ACQUAINT=(()=>{
const KEY=(a,b)=>[a,b].sort().join('+');
const PAIR=new Map();
const set=(how,pairs)=>{for(const [a,b] of pairs)PAIR.set(KEY(a,b),how)};
set('coworker',[['adam','tomek']]);                                   // both at Net-SERWIS
set('neighbour',[['adam','ania']]);                                   // both on Lipowa
set('forum',[['robert','jacek']]);                                    // the technical admin and the moderator
const CLUB=new Set(['marta','kasia','ewa','ania','piotr']);          // the club circle of data-catalog.js, and Piotr, who knows It from the club
const SIDE_HOW={neighbour_halina:'neighbour',shop_irena:'shop',priest_henryk:'parish',mother_teresa:'family',father_stefan:'family'};
const lang=st=>st.region==='PL'?0:1;
const nameOf=(id,st)=>{
  const p=PEOPLE[id];
  if(p)return lang(st)?p.en:p.name;
  const s=CATALOG_DATA.SIDE.find(x=>x.id===id);
  return s?s.name[lang(st)]:id;
};
function howOf(a,b){
  const k=KEY(a,b);
  if(PAIR.has(k))return PAIR.get(k);
  if(SIDE_HOW[a])return SIDE_HOW[a];
  if(SIDE_HOW[b])return SIDE_HOW[b];
  return CLUB.has(a)&&CLUB.has(b)?'club':'friend';
}
function of(st,id){
  const gone=(st.world&&st.world.departed)||{};
  const nine=CATALOG_DATA.NPC_IDS,out=[];
  for(const o of (CATALOG_DATA.TOWN_GRAPH[id]||[])){
    if(o===id||gone[o])continue;
    if(nine.includes(o)||SIDE_HOW[o])out.push({id:o,name:nameOf(o,st),how:howOf(id,o)});
  }
  const rank=x=>nine.includes(x.id)?nine.indexOf(x.id):100+x.id.length;
  return out.sort((x,y)=>rank(x)-rank(y)||(x.id<y.id?-1:1));
}
const knows=(st,id,other)=>of(st,id).some(x=>x.id===other);
// One fact about a person of the nine: what they do (PEOPLE[id].role), in the language of the game.
function fact(st,id){
  const p=PEOPLE[id];
  return p&&p.role?String(p.role[lang(st)]).replace(/\s+/g,' ').trim():'';
}
return {of,knows,fact,nameOf,howOf};
})();
