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

  const GENDER={adam:'m',marta:'f',robert:'m',ania:'f',piotr:'m',kasia:'f',tomek:'m',ewa:'f',jacek:'m'};
  const fem=id=>GENDER[id]==='f';
  const laughsAt=(w,id)=>!gone(w,id)&&(w.beliefs||[]).some(b=>b.holder===id&&b.subject==='it'&&b.pred==='it_boasts'&&b.c>=30);
  // One place decides what each person is to It. Categories (each person in exactly one):
  //   gone (left town) > against (exposed It, highly suspicious, or trust low) > laughs (holds it_boasts) > wary (suspect >= SUSPECT_WARY)
  //   > follower (liked and holds a belief planted via It; never Marek) > likes (liked, nothing planted) > neutral.
  function census(w,ids){
    const exposedBy=new Set(Object.values(w.exposed||{}).flat());
    const planted=new Set((w.beliefs||[]).filter(b=>(b.via||[]).includes('it')&&b.holder!==b.subject).map(b=>b.holder));
    const cat={},groups={follower:[],likes:[],neutral:[],wary:[],laughs:[],against:[],gone:[]};
    for(const id of ids){
      const t=trustOf(w,id),sp=suspOf(w,id),liked=t>=TRUST_HIGH&&sp<SUSPECT_WARY;
      const c=gone(w,id)?'gone':exposedBy.has(id)||sp>=SUSPECT_HIGH||t<TRUST_LOW?'against':laughsAt(w,id)?'laughs':sp>=SUSPECT_WARY?'wary'
        :liked&&id!=='adam'&&planted.has(id)?'follower':liked?'likes':'neutral';
      cat[id]=c;groups[c].push(id);
    }
    return {cat,groups};
  }
  const DOMAIN_NAMES={friends:['przyjaciele','friends'],work:['praca','work'],money:['pieniądze','money'],home:['dom','home'],club:['klub','the club'],institutions:['urzędy','offices'],digital:['sieć','online life'],street:['ulica','street life']};
  // What It really did to one person this week, from the world log. [] when nothing.
  function deeds(w,id){
    const f=fem(id),out=[],log=w.log||[];
    const toThem=log.filter(e=>e.type==='claim'&&e.from==='it'&&e.to===id).length;
    const aboutThem=log.filter(e=>e.type==='claim'&&e.from==='it'&&e.subject===id&&e.to!==id).length;
    const caps=Object.values(w.caps||{}).filter(c=>c.npc===id);
    const boasts=log.some(e=>e.type==='boast'&&e.npc===id)||(Array.isArray(w.legend)?w.legend:[]).some(e=>e.from==='it'&&e.to===id);
    const hurt=Object.entries((w.domains&&w.domains[id])||{}).filter(([,v])=>v>=1).map(([d])=>d).sort();
    if(toThem)out.push({pl:f?'okłamałem ją':'okłamałem go',en:f?'I lied to her':'I lied to him'});
    if(aboutThem)out.push({pl:f?'kłamałem o niej':'kłamałem o nim',en:f?'I lied about her':'I lied about him'});
    if(caps.length)out.push(caps.some(c=>(c.omitted||0)>0||(c.partial||0)>0)
      ?{pl:f?'przyciąłem zapis jej rozmowy':'przyciąłem zapis jego rozmowy',en:f?'I cut a record of her words':'I cut a record of his words'}
      :{pl:f?'zachowałem zapis jej rozmowy':'zachowałem zapis jego rozmowy',en:f?'I kept a record of her words':'I kept a record of his words'});
    if(boasts)out.push({pl:f?'słuchała moich przechwałek':'słuchał moich przechwałek',en:f?'she heard my boasts':'he heard my boasts'});
    if(hurt.length)out.push({pl:`${f?'u niej':'u niego'} ucierpiało: ${hurt.map(d=>(DOMAIN_NAMES[d]||[d,d])[0]).join(', ')}`,en:`${f?'her':'his'} life suffered: ${hurt.map(d=>(DOMAIN_NAMES[d]||[d,d])[1]).join(', ')}`});
    if(log.some(e=>e.type==='exposed'&&e.npc===id))out.push({pl:f?'przejrzała mnie':'przejrzał mnie',en:'saw through me'});
    if(gone(w,id))out.push({pl:f?'wyjechała z miasta':'wyjechał z miasta',en:'left town'});
    return out;
  }
  const cap1=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const deedText=(d,f)=>d.length?{pl:cap1(d.map(x=>x.pl).join('; '))+'.',en:cap1(d.map(x=>x.en).join('; '))+'.'}:{pl:f?'Nic jej nie zrobiłem.':'Nic mu nie zrobiłem.',en:f?'I did nothing to her.':'I did nothing to him.'};

  // The legend (game-model 8.3a): what the town believes about It's past, who laughs at it, how a story grew as it was retold, and the truth.
  // {believe:[{npc, values}], laugh:[ids], grew:[chains], lines:[{pl,en}]} or null when It never bragged. No numbers: values with digits are left out.
  function legendOf(w,ids){
    const L=Array.isArray(w.legend)?w.legend:[];
    if(!L.some(e=>e.from==='it'))return null;
    const clean=v=>typeof v==='string'&&v&&!/\d/.test(v);
    const laugh=ids.filter(id=>laughsAt(w,id)).sort();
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
    const people=census(w,['adam',...ids]);
    const followers=people.groups.follower;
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
      const lk=people.groups.likes;
      if(lk.length)why.push(lk.length>3?{pl:`Wielu mnie lubi, ale lubić to nie to samo, co iść za mną.`,en:`Many like me, but liking is not following.`}:{pl:`Lubią mnie: ${names(lk)}, ale nie idą za mną.`,en:`${names(lk)} like me, but do not follow me.`});
    }
    const traces=[];
    for(const e of w.log||[]){
      if(e.type==='exposed')traces.push({pl:`${nm(e.npc)} zachował(a) dowód, że to byłem ja.`,en:`${nm(e.npc)} kept proof that it was me.`});
      else if(e.type==='departure')traces.push({pl:`${nm(e.npc)} opuścił(a) miasto.`,en:`${nm(e.npc)} left town.`});
      else if(e.type==='reversal')traces.push({pl:`Zły ślad po ${nm(e.npc)} wygasł.`,en:`The harm done to ${nm(e.npc)} wore off.`});
    }
    if(!traces.length)traces.push({pl:'Po mnie nie został żaden ślad.',en:'I left no trace.'});
    return {id,why:why.slice(0,4),marek:{fell,domains:hit,departed},followers,enemies,people,traces:traces.slice(0,5),legend:legendOf(w,ids.concat('adam'))};
  }

  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  function show(state){
    if(typeof document!=='undefined'){document.querySelectorAll('.ego-hint').forEach(e=>e.classList.add('hidden'));document.querySelector('#presenceToasts')?.replaceChildren?.()}   // the inner voice goes quiet at the reckoning
    if(typeof document==='undefined')return;
    const o=state.ending||outcome(state),tx=TEXT[o.id]||TEXT.cien;
    const host=document.querySelector('#windows')||document.body;
    document.querySelector('#ending')?.remove();
    const lp=x=>L(x.pl,x.en);
    const names=a=>a.length?a.map(nm).join(', '):L('nikt','nobody');
    const w=W(state),ids=['adam',...club()],pe=census(w,ids);
    const THINKS={follower:['ufa mi','trusts me'],likes:['lubi mnie, ale nie idzie za mną','likes me, but does not follow me'],neutral:['jeszcze mnie doceni','will appreciate me yet'],
      wary:['nie rozumie mnie','does not understand me'],laughs:['śmieje się ze mnie','laughs at me'],against:['jest przeciwko mnie','is against me']};
    const rows=ids.map(id=>{
      const c=pe.cat[id],th=c==='gone'?[fem(id)?'wyjechała':'wyjechał','left town']:THINKS[c],dt=deedText(deeds(w,id),fem(id));
      return `<tr><td>${esc(nm(id))}</td><td>${esc(lp(dt))}</td><td>${esc(L(th[0],th[1]))}</td></tr>`;
    }).join('');
    const LINES=[['likes','Lubią mnie, ale nie idą za mną: ','They like me, but do not follow me: '],['neutral','Nie mają o mnie zdania: ','They have no view of me: '],
      ['wary','Patrzą na mnie podejrzliwie: ','They look at me warily: '],['laughs','Śmieją się ze mnie: ','They laugh at me: '],['gone','Wyjechali z miasta: ','Gone from town: ']];
    const sides=`<p><b>${esc(L('Po Twojej stronie: ','On your side: '))}</b>${esc(names(pe.groups.follower))}</p>`+
      LINES.filter(x=>pe.groups[x[0]].length).map(x=>`<p><b>${esc(L(x[1],x[2]))}</b>${esc(names(pe.groups[x[0]]))}</p>`).join('')+
      `<p><b>${esc(L('Przeciwko Tobie: ','Against you: '))}</b>${esc(names(pe.groups.against))}</p>`;
    const el=document.createElement('section');
    el.className='end-win';el.id='ending';el.setAttribute('role','dialog');el.setAttribute('aria-label',L('Rozrachunek','Reckoning'));
    el.innerHTML=`<div class="end-title">${esc(L('Rozrachunek','Reckoning'))} · ${esc(itName())}</div><div class="end-body">`+
      `<h2>${esc(L(tx.t[0],tx.t[1]))}</h2><p class="end-text">${esc(L(tx.p[0],tx.p[1]))}</p>`+
      `<ul class="end-why">${o.why.map(x=>`<li>${esc(lp(x))}</li>`).join('')}</ul>`+
      (o.legend?`<div class="end-legend"><b>${esc(L('Legenda','The legend'))}</b><ul>${o.legend.lines.map(x=>`<li>${esc(lp(x))}</li>`).join('')}</ul></div>`:'')+
      `<table class="end-table"><thead><tr><th></th><th>${esc(L('Co było naprawdę','What really happened'))}</th><th>${esc(L('Co myślisz','What you think'))}</th></tr></thead><tbody>${rows}</tbody></table>`+
      sides+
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
