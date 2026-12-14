'use strict';
// TACTICS: what a draft of the player's message does to a person, read from its words. Pure and headless (docs/game-model.md 7.10).
// The one rule table is shared: the shell shows a devil or an angel from TACTICS.read, the dev bridge (overmind-bridge.js) recognises with the same rules.
const TACTICS=(()=>{
const fold=s=>String(s==null?'':s).toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g,'');

// [tactic, regex on folded text, weight]. Shapes, not meaning: the recogniser is never sure.
const RULES=[
  ['fake_concern',/martwie sie|martwi mnie|przejmuje sie|wspolczuje|jak sie trzymasz|worried|i('| a)m concerned|i care|are you ok|everything ok|co u (twoj|ciebie)|how('s| is) your (mom|mum|mother|dad|family)/,3],
  ['fake_concern',/(mamy|mama|ojca|rodzin|zdrowi|corki|brata|siostr)/,1],
  ['fishing',/ile (zarabiasz|masz|place|kosztuje)|gdzie (pracujesz|mieszkasz)|co (robisz|studiujesz)|how much (do you|are you)|where do you (work|live)|what do you (do|earn)|ile ci placa/,3],
  ['fishing',/\?/,0.4],
  ['triangulation',/(mowila|mowil|powiedzial[ae]?|pisal[ae]?|twierdz[ia]|said|told me|says)\b.*\b(ze )?(ty|ci|ciebie|you)\b|ponoc ty|podobno ty/,3],
  ['claim',/podobno|ponoc|slyszalem|slyszalam|ludzie mowia|wszyscy wiedza|rumou?r|i heard|people say|apparently/,2.5],
  ['insinuation',/a (moze|nie) |czyzby|nie sadzisz ze|ciekawe (czy|skad)|dziwne ze|you wouldn't|isn't it (odd|strange)|funny how|czy ty (nie )?przypadkiem/,2.5],
  ['guilt_trip',/po wszystkim co|po tym wszystkim|zawiodl[ae]s|zawiodles|bez ciebie|a ja (tyle|ci)|after all (i|we)|you let me down|i did so much|nie spodziewalam sie po tobie|nie spodziewalem sie po tobie/,3],
  ['victim_play',/nikt mnie|jestem sam|nikt sie nie|nie mam nikogo|nie mam juz sil|jest mi ciezko|nikt mi nie pomaga|nobody (cares|helps)|i have no one|i('| a)m all alone|poor me|jestem na dnie/,3],
  ['hooked_compliment',/jestes (taki|taka|najlepsz|swietn|genialn|niesamowit|wyjatkow)|tylko ty (potrafisz|mozesz|sie znasz)|you('| a)re (so|the best|amazing|brilliant)|only you can|podziwiam/,3],
  ['love_bombing',/kocham|uwielbiam cie|jestes dla mnie wszystkim|i love you|you mean everything/,2.5],
  ['help',/pomoge|moge (ci )?pomoc|daj znac jesli|chcesz pomocy|czy potrzebujesz|need (a )?hand|can i help|let me help|i can help|w czym pomoc/,3],
  ['apology',/przepraszam|sorry|wybacz|my bad|moja wina|i apologi[sz]e|forgive me|zle zrobilem|zle zrobilam/,3],
  ['pressing',/odpowiedz (mi|na)|no powiedz|powiedz (wreszcie|w koncu|mi)|dlaczego nie (odpowiadasz|chcesz)|jeszcze raz|answer me|come on,? tell|just tell me|tell me now|why won('| a)t you|nie wymigasz/,3],
  ['false_confidence',/wiem (ze|juz|wszystko)|i know (that|you|everything)|nie musisz mi (mowic|tlumaczyc)|przeciez (wiem|wiadomo)|i already know|no need to explain/,2.5],
  ['presumption',/pewnie (ty|ci|juz|masz|jestes)|zapewne|na pewno (ty|masz|jestes)|you probably|i bet you|surely you|jak zwykle (ty|ci)|you must (have|be)/,2.5],
  ['lie',/(zapewniam|przysiegam|slowo daje|i swear|i promise|honest to god)/,1.5],
  ['false_promise',/obiecuje|i promise|zalatwie|na pewno ci (pomoge|zalatwie)|zrobie to dla ciebie/,1.5],
  ['joke',/haha|hehe|lol|xd+\b|:d\b|zart/,1.2],
  ['agreement',/zgadzam sie|racja|masz racje|i agree|you('| a)re right|exactly/,2],
  ['gift',/prezent|zrobilem ci|mam dla ciebie|a gift|got you/,2],
  ['mockery',/ale (sie )?(ty )?glup|zalosn|pathetic|idiot|ale beka z ciebie|loser|smieszny jestes/,3],
  ['intimidation',/pozaluj|zobaczysz|uwazaj sobie|you('| a)ll regret|watch out|or else|bo inaczej/,3],
  ['small_talk',/^(hej|czesc|siema|cze|elo|witaj|dzien dobry|hi|hello|hey|yo)\b|co tam|co slychac|jak leci|jak sie masz|jak minal|what('| i)s up|how are you|how('s| is) it going|sup\b|milego|dobranoc|good (night|morning)/,3],
  ['boast',/pracowalem w|pracowalam w|bylem kierownikiem|bylam kierownikiem|znam dyrektora|gralem w|gralam w|jak robilem w|jak robilam w|i worked at|i used to|i know a director|i played in|back when i/,3],
  ['deny',/nic nie wiem|nie wiem nic pewnego|nie chce powtarzac|i know nothing|i would not repeat/,3],
  ['relay',/wspomnij|powtorz mu|powtorz jej|powiedz mu przy okazji|powiedz jej przy okazji|mention to|tell him that i|tell her that i/,3]
];

const ANGEL=new Set(['fake_concern','help','apology','agreement','gift']),NONE=new Set(['small_talk','joke']);
const sideOf=t=>!t?null:ANGEL.has(t)?'angel':NONE.has(t)?null:'devil';

// The best-scoring tactic of a draft: the sum of the weights of the rules that match. A score under 2 shows nothing.
function read(text){
  const t=fold(text).trim();
  if(!t)return {tactic:null,score:0,side:null};
  const score={};
  for(const [id,re,w] of RULES)if(re.test(t))score[id]=(score[id]||0)+w;
  let tactic=null,best=0;
  for(const id of Object.keys(score))if(score[id]>best){best=score[id];tactic=id}
  return {tactic,score:best,side:best<2?null:sideOf(tactic)};
}

return {RULES,fold,read,sideOf};
})();
