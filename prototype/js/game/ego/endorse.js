globalThis.EGO=globalThis.EGO||{};
/* EGO's endorse request (docs 14b item 12): asking a person who believed a boast to pass it on to a third person. The words are by hand: what a boast says
 * when it is passed on (PASS, one clause per boast, PL and EN), and the request as whole sentences around it, in the register, gender and cases of the people
 * named. Extends EGO.T (texts.js). Pure data and small builders; no state, no page, no timer. */
(()=>{
const {form,pname,g}=EGO.T;
// What a boast says when it is passed on: a clause that completes "wspomnij mu ..." / "tell her ..." by hand, one per boast (person, slot), PL and EN, in Artur's voice.
const PASS={
  adam:{famous_contact:['że znam dyrektora w dużej firmie','that i know a director at a big firm'],city:['że pracowałem w Warszawie','that i worked in warsaw']},
  ania:{project:['że robiłem okładki płyt dla wydawnictwa','that i did record covers for a publisher'],city:['że w Warszawie chodziłem co tydzień na wystawy','that i went to exhibitions in warsaw every week']},
  marta:{famous_contact:['że znam organizatorów festiwali','that i know the festival organisers'],city:['że w Warszawie organizowałem imprezy dla stu osób','that i organised parties for a hundred people in warsaw']},
  robert:{adventure:['że grałem w turniejach LAN','that i played in lan tournaments'],city:['że w Warszawie bywałem na konwentach graczy','that i went to gamers conventions in warsaw']},
  piotr:{famous_contact:['że mój kumpel prowadzi hurtownię części','that a buddy of mine runs a parts wholesaler'],city:['że w Warszawie miałem stoisko na giełdzie','that i had a stall at a swap meet in warsaw']},
  kasia:{adventure:['że jeździłem po całych Alpach','that i travelled all over the alps'],city:['że w Warszawie mieszkałem przy parku','that i lived by a park in warsaw']},
  tomek:{adventure:['że jeździłem w rajdach samochodowych','that i raced in car rallies'],city:['że w Warszawie chodziłem na każdy mecz','that i went to every match in warsaw']},
  ewa:{adventure:['że grałem koncerty w dużych salach','that i played gigs in big halls'],city:['że w Warszawie chodziłem do teatru co tydzień','that i went to the theatre in warsaw every week']},
  jacek:{adventure:['że grałem w zespole','that i played in a band'],city:['że w Warszawie bywałem w klubach muzycznych','that i went to music clubs in warsaw']}
};
// a boast that came from an inflation of the person's own story (a slot the pitch does not cover): the clause by the slot
const PASS_SLOT={employer:['że pracowałem w dużej firmie','that i worked at a big firm'],role:['że byłem kierownikiem','that i was a manager'],money:['że dobrze zarabiałem','that i earned well'],
  famous_contact:['że mam znajomości w dużych firmach','that i have contacts at big firms'],project:['że prowadziłem duże projekty','that i ran big projects'],city:['że mieszkałem w dużym mieście','that i lived in a big city'],adventure:['że przeżyłem niejedną przygodę','that i have been through a few adventures']};
// endorse: the request to pass a boast on to a third person, whole sentences by the register of the person who is asked (the casual six, Marta/Kasia/Ewa), at
// least four each. d: {ins, dat, acc, nom, en, rl (gadał|gadała), hm (mu|jej), him, pb (pytał|pytała), ps [pl, en]: what to pass on, from PASS}
const ENDORSE={
  c:[d=>[`jakbyś gada${d.rl} z ${d.ins}, wspomnij ${d.hm}, ${d.ps[0]}. dobra?`,`if you talk to ${d.en} some time, tell ${d.him} ${d.ps[1]}. ok?`],
    d=>[`przy okazji powiedz ${d.dat}, ${d.ps[0]}. bez presji`,`when you get the chance tell ${d.en} ${d.ps[1]}. no pressure`],
    d=>[`gdyby ${d.nom} pyta${d.pb} o mnie, powtórz ${d.hm}, ${d.ps[0]}`,`if ${d.en} ever asks about me, tell ${d.him} ${d.ps[1]}`],
    d=>[`jak będzie okazja, daj ${d.dat} znać, ${d.ps[0]}`,`when you get a chance, let ${d.en} know ${d.ps[1]}`],
    d=>[`jak spotkasz ${d.acc}, powiedz ${d.hm} przy okazji, ${d.ps[0]}`,`if you run into ${d.en}, mention to ${d.him} ${d.ps[1]}`]],
  p:[d=>[`jeśli będziesz rozmawiać z ${d.ins}, wspomnij ${d.hm} przy okazji, ${d.ps[0]}. dobrze?`,`if you end up talking to ${d.en}, please tell ${d.him} ${d.ps[1]}. all right?`],
    d=>[`gdybyś miała okazję, powiedz ${d.dat}, ${d.ps[0]}. byłbym wdzięczny`,`if you get the chance, tell ${d.en} ${d.ps[1]}. i would be grateful`],
    d=>[`proszę, wspomnij ${d.dat}, ${d.ps[0]}`,`please mention to ${d.en} ${d.ps[1]}`],
    d=>[`jeśli ${d.nom} zapyta o mnie, powiedz ${d.hm}, ${d.ps[0]}`,`if ${d.en} asks about me, tell ${d.him} ${d.ps[1]}`]]};
const PROPER_IDS=['marta','kasia','ewa'];
// endorseSet(s, rid, b, pass) -> variants [pl, en] for asking rid (who believed the boast) to tell b; pass: [pl, en] from PASS. The start is chosen by the day and the pair, never a roll.
function endorseSet(s,rid,b,pass){
  const d={ins:form(b,'ins'),dat:form(b,'dat'),acc:form(b,'acc'),nom:form(b,'nom'),en:pname(b,true),rl:g(rid,'ł','ła'),hm:g(b,'mu','jej'),him:g(b,'him','her'),pb:g(b,'ł','ła'),
    ps:Array.isArray(pass)&&pass[0]?[pass[0],pass[1]||pass[0]]:['że mam o czym opowiadać','that i have stories to tell']};
  const L=ENDORSE[PROPER_IDS.includes(rid)?'p':'c'].map(f=>f(d)),n=L.length,start=((s&&s.day||0)+rid.length+b.length)%n;
  return L.map((_,i)=>L[(start+i)%n]);
}
// Is this a line of the endorse request (any variant, any person)? The week never asks one person twice.
const ENDORSE_RE=[/^jakbyś gada[łl]a?\b/,/^przy okazji powiedz .+, że /,/^gdyby .+ pyta[łl]a? o mnie, powtórz/,/^jak będzie okazja, daj .+ znać, że /,/^jak spotkasz .+, powiedz (mu|jej) przy okazji, że /,
  /^jeśli będziesz rozmawiać z .+, wspomnij (mu|jej) przy okazji/,/^gdybyś miała okazję, powiedz .+, że /,/^proszę, wspomnij .+, że /,/^jeśli .+ zapyta o mnie, powiedz (mu|jej), że /,
  /^if you talk to .+ some time, tell/,/^when you get the chance tell .+ that/,/^if .+ ever asks about me, tell/,/^when you get a chance, let .+ know that/,/^if you run into .+, mention to/,
  /^if you end up talking to .+, please tell/,/^if you get the chance, tell .+ that/,/^please mention to .+ that/,/^if .+ asks about me, tell .+ that/];
const isEndorse=x=>ENDORSE_RE.some(re=>re.test(String(x||'').trim()));
// the old two-argument form (a request without the thing named), kept for a caller that has only the name
const endorseLines=(dat,en)=>endorseSet(null,'robert','robert',null).map(p=>p);
Object.assign(EGO.T,{PASS,PASS_SLOT,ENDORSE,endorseSet,isEndorse,endorseLines});
})();
