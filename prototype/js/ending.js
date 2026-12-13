'use strict';
/* The ending: the reckoning at the end of the season. Words only; no meters or numbers in the player view.
   outcome(state) is pure and deterministic (reads state.world, never mutates, no Math.random).

   Facts read (state.world): departed[id], domains[id][domain] (stage 0..4), img[id].trust/closeness (0..100),
   suspect[id] (0..10), exposed[capId]=[holders], beliefs[{holder,subject,pred,c}], log[{type,day,npc}].
   Club = the nine cast without Marek (adam). Marek "fell": he left town, or at least FALL_STAGES_MIN life domains at stage >= FALL_STAGE.
   liked: present, trust >= TRUST_HIGH and suspect < SUSPECT_WARY.  follower: liked, and holds a belief It planted (via includes 'it').  enemy: exposed It, or suspect >= SUSPECT_WARY, or trust < TRUST_LOW.
   Suspicious (high): suspect >= SUSPECT_HIGH.
   Precedence:
     zdemaskowany   any exposure of It, or at least CAUGHT_SUSPECTS people highly suspicious
     prorok         Marek fell, followers >= half the present club (at least PROPHET_MIN), no enemies
     dziel_i_rzadz  the club split: on one subject two groups of >= SIDE_MIN hold different beliefs (c >= SPLIT_C), and each group has a follower
     dobry_kolega   Marek fell, is still here, and still trusts It (trust >= MAREK_TRUST) with no suspicion of It
     cien           nothing landed. */
const ENDING=(()=>{
  const OUTCOMES=['prorok','dobry_kolega','dziel_i_rzadz','cien','zdemaskowany'];
  const FALL_STAGE=2,FALL_STAGES_MIN=2,TRUST_HIGH=60,TRUST_LOW=35,MAREK_TRUST=55,SUSPECT_WARY=3,SUSPECT_HIGH=5,
    CAUGHT_SUSPECTS=2,PROPHET_MIN=4,SIDE_MIN=2,SPLIT_C=50;
  const CLUB=['marta','robert','ania','piotr','kasia','tomek','ewa','jacek'];
  const TEXT={
    prorok:{t:['Prorok','The Prophet'],
      p:['Marek leży, a klub patrzy na mnie jak na kogoś, kto widział to wcześniej. Mówiłem, że tak będzie. Nikt nie pyta, skąd wiedziałem. Pięknie.','Mark is down and the club looks at me as someone who saw it coming. I said it would happen. Nobody asks how I knew. Lovely.']},
    dobry_kolega:{t:['Dobry kolega','The Good Friend'],
      p:['Marek upadł, a ja jestem jedyną osobą, do której jeszcze zadzwoni. Podaję mu rękę. Ufa mi bardziej niż komukolwiek. Czy to nie wzruszające?','Mark fell, and I am the only one he still calls. I hold out my hand. He trusts me more than anyone. Isn\'t that touching?']},
    dziel_i_rzadz:{t:['Dziel i rządź','Divide and Rule'],
      p:['Klub pękł na dwie połowy i każda myśli, że ja jestem po jej stronie. Bo jestem. Po obu naraz. Nikt tak nie umie.','The club split into two halves and each thinks I am on its side. I am. On both at once. Nobody else can do that.']},
    cien:{t:['Cień','The Shadow'],
      p:['Nic się nie zaczepiło. Marek wciąż chodzi na spotkania, klub gada o swoim. Byłem tu cały czas i nikt tego nie zauważył. Podobno to też sztuka.','Nothing stuck. Mark still goes to meetings, the club talks about its own things. I was here all along and nobody noticed. Supposedly that is also an art.']},
    zdemaskowany:{t:['Zdemaskowany','Exposed'],
      p:['Ktoś zobaczył, kto to robi. Drzwi zamykają się jedne po drugich, a ja słyszę każde. To na pewno nieporozumienie.','Someone saw who was doing it. The doors close one after another and I hear each one. It must be a misunderstanding.']}
  };
  const W=s=>(s&&s.world)||{};
  const nm=id=>{const p=typeof PEOPLE!=='undefined'&&PEOPLE[id];return p?L(p.name,p.en||p.name):id};
  const trustOf=(w,id)=>(w.img&&w.img[id]&&w.img[id].trust)??50;
  const suspOf=(w,id)=>(w.suspect&&w.suspect[id])||0;
  const gone=(w,id)=>!!(w.departed&&w.departed[id]);
  const club=()=>typeof CATALOG_DATA!=='undefined'&&CATALOG_DATA.NPC_IDS?CATALOG_DATA.NPC_IDS.filter(x=>x!=='adam'):CLUB;

  // The legend (game-model 8.3a): what the town believes about It's past, who laughs at it, how a story grew as it was retold, and the truth.
  // {believe:[{npc, values}], laugh:[ids], grew:[chains], lines:[{pl,en}]} or null when It never bragged. No numbers: values with digits are left out.
  function legendOf(w,ids){
    const L=Array.isArray(w.legend)?w.legend:[];
    if(!L.some(e=>e.from==='it'))return null;
    const clean=v=>typeof v==='string'&&v&&!/\d/.test(v);
    const laugh=ids.filter(id=>!gone(w,id)&&(w.beliefs||[]).some(b=>b.holder===id&&b.subject==='it'&&b.pred==='it_boasts'&&b.c>=30)).sort();
    const believe=ids.filter(id=>!gone(w,id)&&!laugh.includes(id)).map(id=>({npc:id,values:[...new Set(L.filter(e=>e.to===id&&e.take==='impressed').map(e=>e.value).filter(clean))].slice(0,3)}))
      .filter(x=>x.values.length);
    const grew=[...new Set(L.filter(e=>e.chain&&e.chain.length>1&&!e.chain.some(c=>c.mock)&&e.chain.at(-1).value!==e.chain[0].value)
      .map(e=>[...new Set(e.chain.map(c=>c.value))].filter(clean).join(' → ')).filter(x=>x.includes('→')))].slice(0,2);
    const names=a=>a.map(nm).join(', ');
    const lines=[];
    if(believe.length)lines.push({pl:`Wierzą w moją przeszłość: ${believe.map(b=>nm(b.npc)+' ('+b.values.join(', ')+')').join('; ')}.`,en:`They believe my past: ${believe.map(b=>nm(b.npc)+' ('+b.values.join(', ')+')').join('; ')}.`});
    if(laugh.length)lines.push({pl:`Śmieją się z moich opowieści: ${names(laugh)}.`,en:`They laugh at my stories: ${names(laugh)}.`});
    for(const g of grew)lines.push({pl:`Jak urosła: ${g}.`,en:`How it grew: ${g}.`});
    lines.push({pl:'Naprawdę: nic z tego.',en:'The truth: none of it.'});
    return {believe,laugh,grew,lines};
  }
  function outcome(state){
    const w=W(state),ids=club(),present=ids.filter(id=>!gone(w,id));
    const dom=(w.domains&&w.domains.adam)||{};
    const hit=Object.keys(dom).filter(d=>dom[d]>=FALL_STAGE).sort();
    const departed=gone(w,'adam'),fell=departed||hit.length>=FALL_STAGES_MIN;
    const exposedBy=[...new Set(Object.values(w.exposed||{}).flat())].filter(x=>ids.includes(x)).sort();
    const suspicious=ids.filter(id=>suspOf(w,id)>=SUSPECT_HIGH);
    const liked=present.filter(id=>trustOf(w,id)>=TRUST_HIGH&&suspOf(w,id)<SUSPECT_WARY);
    const planted=new Set((w.beliefs||[]).filter(b=>(b.via||[]).includes('it')&&b.holder!==b.subject).map(b=>b.holder));
    const followers=liked.filter(id=>planted.has(id));
    const enemies=ids.filter(id=>exposedBy.includes(id)||suspOf(w,id)>=SUSPECT_WARY||(!gone(w,id)&&trustOf(w,id)<TRUST_LOW));
    // sides: per subject, holders grouped by predicate
    let split=null;
    const by={};
    for(const b of w.beliefs||[]){
      if(!(b.c>=SPLIT_C)||b.holder===b.subject||b.subject==='it'||!present.includes(b.holder))continue;
      const g=(by[b.subject]??={});(g[b.pred]??=new Set()).add(b.holder);
    }
    for(const subj of Object.keys(by).sort()){
      const sides=Object.keys(by[subj]).sort().map(p=>[...by[subj][p]].sort()).filter(a=>a.length>=SIDE_MIN&&a.some(h=>followers.includes(h)));
      if(sides.length>=2){split={subject:subj,a:sides[0],b:sides[1]};break}
    }
    const marekHere=!departed,marekTrusts=marekHere&&trustOf(w,'adam')>=MAREK_TRUST&&suspOf(w,'adam')<SUSPECT_WARY;
    let id='cien';
    if(exposedBy.length||suspicious.length>=CAUGHT_SUSPECTS)id='zdemaskowany';
    else if(fell&&followers.length>=Math.max(PROPHET_MIN,Math.ceil(present.length/2))&&!enemies.length)id='prorok';
    else if(split)id='dziel_i_rzadz';
    else if(fell&&marekTrusts)id='dobry_kolega';
    const names=a=>a.map(nm).join(', ');
    const why=[];
    const marekLine=departed?{pl:'Marek wyjechał z miasta.',en:'Mark left town.'}
      :fell?{pl:'Marek się załamał: życie rozsypało mu się w kilku miejscach.',en:'Mark broke down: his life fell apart in several places.'}
      :{pl:'Marek się trzyma, nic go nie zwaliło.',en:'Mark is holding up; nothing brought him down.'};
    if(id==='zdemaskowany'){
      if(exposedBy.length)why.push({pl:`${names(exposedBy)} ${exposedBy.length>1?'przejrzeli':'przejrzał(a)'} moje sztuczki.`,en:`${names(exposedBy)} saw through my tricks.`});
      if(suspicious.length)why.push({pl:`Podejrzewają mnie: ${names(suspicious)}.`,en:`They suspect me: ${names(suspicious)}.`});
      why.push(marekLine);
    }else if(id==='prorok'){
      why.push(marekLine,{pl:`Wierzą mi: ${names(followers)}.`,en:`They believe me: ${names(followers)}.`},{pl:'Nikt mnie o nic nie podejrzewa.',en:'Nobody suspects me of anything.'});
    }else if(id==='dziel_i_rzadz'){
      why.push({pl:`W sprawie ${nm(split.subject)} ${names(split.a)} wierzą w co innego niż ${names(split.b)}.`,en:`About ${nm(split.subject)}, ${names(split.a)} believe something other than ${names(split.b)}.`},
        {pl:'Obie strony mi ufają.',en:'Both sides trust me.'},marekLine);
    }else if(id==='dobry_kolega'){
      why.push(marekLine,{pl:'Marek wciąż mi ufa i do mnie wraca.',en:'Mark still trusts me and comes back to me.'},
        {pl:'Reszta klubu nie przeszła na moją stronę.',en:'The rest of the club did not come over to my side.'});
    }else{
      why.push(marekLine,{pl:'Nikt nie uwierzył w nic, co by coś zmieniło.',en:'Nobody believed anything that would have changed things.'});
      if(liked.length)why.push({pl:`Lubią mnie: ${names(liked.slice(0,3))}, ale to wszystko.`,en:`${names(liked.slice(0,3))} like me, but that is all.`});
    }
    const traces=[];
    for(const e of w.log||[]){
      if(e.type==='exposed')traces.push({pl:`${nm(e.npc)} zachował(a) dowód, że to byłem ja.`,en:`${nm(e.npc)} kept proof that it was me.`});
      else if(e.type==='departure')traces.push({pl:`${nm(e.npc)} opuścił(a) miasto.`,en:`${nm(e.npc)} left town.`});
      else if(e.type==='reversal')traces.push({pl:`Zły ślad po ${nm(e.npc)} wygasł.`,en:`The harm done to ${nm(e.npc)} wore off.`});
    }
    if(!traces.length)traces.push({pl:'Po mnie nie został żaden ślad.',en:'I left no trace.'});
    return {id,why:why.slice(0,4),marek:{fell,domains:hit,departed},followers,enemies,traces:traces.slice(0,5),legend:legendOf(w,ids.concat('adam'))};
  }

  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const SUMMARY={departed:['wyjechał(a)','left town'],cut_off:['odcięty(a) od ludzi','cut off from people'],shaken:['wstrząśnięty(a)','shaken'],whispered:['słyszał(a) plotki','heard whispers'],untouched:['nietknięty(a)','untouched']};
  const pair=(o,k)=>({pl:o[k][0],en:o[k][1]});
  function show(state){
    if(typeof document!=='undefined')document.querySelectorAll('.ego-hint').forEach(e=>e.classList.add('hidden'));   // the inner voice goes quiet at the reckoning
    if(typeof document==='undefined')return;
    const o=state.ending||outcome(state),tx=TEXT[o.id]||TEXT.cien;
    const host=document.querySelector('#windows')||document.body;
    document.querySelector('#ending')?.remove();
    const lp=x=>L(x.pl,x.en);
    const names=a=>a.length?a.map(nm).join(', '):L('nikt','nobody');
    let rows='';
    try{
      const pt=typeof WORLD!=='undefined'?WORLD.portrait(state):null;
      if(pt)rows=pt.npcs.map(n=>{
        const real=SUMMARY[n.summary]||SUMMARY.untouched;
        const thinks=n.suspect>=SUSPECT_WARY?L('nie rozumie mnie','does not understand me'):n.img.trust>=TRUST_HIGH?L('ufa mi','trusts me'):L('jeszcze mnie doceni','will appreciate me yet');
        return `<tr><td>${esc(nm(n.npc))}</td><td>${esc(L(real[0],real[1]))}</td><td>${esc(thinks)}</td></tr>`;
      }).join('');
    }catch(e){rows=''}
    const el=document.createElement('section');
    el.className='end-win';el.id='ending';el.setAttribute('role','dialog');el.setAttribute('aria-label',L('Rozrachunek','Reckoning'));
    el.innerHTML=`<div class="end-title">${esc(L('Rozrachunek','Reckoning'))}</div><div class="end-body">`+
      `<h2>${esc(L(tx.t[0],tx.t[1]))}</h2><p class="end-text">${esc(L(tx.p[0],tx.p[1]))}</p>`+
      `<ul class="end-why">${o.why.map(x=>`<li>${esc(lp(x))}</li>`).join('')}</ul>`+
      (o.legend?`<div class="end-legend"><b>${esc(L('Legenda','The legend'))}</b><ul>${o.legend.lines.map(x=>`<li>${esc(lp(x))}</li>`).join('')}</ul></div>`:'')+
      `<table class="end-table"><thead><tr><th></th><th>${esc(L('Co było naprawdę','What really happened'))}</th><th>${esc(L('Co myślisz','What you think'))}</th></tr></thead><tbody>${rows}</tbody></table>`+
      `<p><b>${esc(L('Po Twojej stronie: ','On your side: '))}</b>${esc(names(o.followers))}</p>`+
      `<p><b>${esc(L('Przeciwko Tobie: ','Against you: '))}</b>${esc(names(o.enemies))}</p>`+
      `<ul class="end-traces">${o.traces.map(x=>`<li>${esc(lp(x))}</li>`).join('')}</ul>`+
      `<div class="end-actions"><button class="classic" data-end="again">${esc(L('Zagraj jeszcze raz','Play again'))}</button> <button class="classic" data-end="menu">${esc(L('Menu główne','Main menu'))}</button></div><p class="end-demo">${esc(L('Koniec demo neural-rpg · Rozdział 1','End of the neural-rpg demo · Chapter 1'))}</p></div>`;
    host.append(el);
    const b=el.querySelector('[data-end="menu"]');
    b.addEventListener('click',e=>{e.stopPropagation();el.remove();if(typeof launcher==='function')launcher()});
    el.querySelector('[data-end="again"]').addEventListener('click',e=>{e.stopPropagation();el.remove();if(typeof newGame==='function'){state.started=false;newGame()}});
    b.focus();
  }

  function finish(state){
    if(state.over&&state.ending)return state.ending;
    state.ending=outcome(state);state.over=true;
    if(typeof save==='function')save();
    if(typeof document!=='undefined')show(state);
    return state.ending;
  }
  return {OUTCOMES,TEXT,outcome,finish,show};
})();
if(typeof module!=='undefined'&&module.exports)module.exports={ENDING};
