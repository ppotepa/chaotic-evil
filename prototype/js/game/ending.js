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
const {OUTCOMES,FALL_STAGE,TRUST_LOW,SUSPECT_WARY,SUSPECT_HIGH,PROPHET_MIN,SIDE_MIN,TEXT,W,nm,trustOf,suspOf,gone,club,fem,census,deeds,deedText,outcome,KIND,LAST,firstName,causeLines}=ENDING_KIT;
  /* outlook(state) -> {state:'open'|'no_win'|'lost', cause}, at any moment of the week. Pure.
     lost    the outcome would be "zdemaskowany" now; cause = the kind of the latest recorded cause (spam, clash, legend, cut, check, rude) or 'suspicion'/'exposed'.
     no_win  no winning ending is still reachable by this estimate (days left = MAX_DAY - day; the final day counts as none):
             prorok        Marek can still fall (a fallen one, or the stages he lacks in his two worst domains fit in two stages a day),
                           enough people outside the "against" group to follow (as many as the ending needs), and nobody who suspects It
                           at a level that cannot wear off in the days left (one level a day down to below wary);
             dobry_kolega  Marek can still fall, is still here, is not against It, and his suspicion can wear off in time;
             dziel_i_rzadz at least four people are not against It and at least two days remain.
             No winning ending reachable -> 'no_win', cause 'late', 'marek_holds' (Marek cannot fall in time), 'enemies' or 'few_followers'.
     open    otherwise. After the end: 'lost' for zdemaskowany, 'no_win' for the shadow, 'open' for a win. */
  function outlook(state){
    const w=W(state),o=state.ending||outcome(state),all=w.causes||[],lastKind=all.length?all.at(-1).kind:null;
    if(o.id==='zdemaskowany')return {state:'lost',cause:lastKind||(Object.values(w.exposed||{}).some(a=>a.length)?'exposed':'suspicion')};
    if(state.over)return {state:o.id==='cien'?'no_win':'open',cause:null};
    const ids=club(),present=ids.filter(id=>!gone(w,id)),maxDay=MAX_DAY,left=Math.max(0,maxDay-(state.day||0)-1);
    const dom=(w.domains&&w.domains.adam)||{},vals=Object.values(dom).sort((a,b)=>b-a);
    const lacking=Math.max(0,FALL_STAGE-(vals[0]||0))+Math.max(0,FALL_STAGE-(vals[1]||0));
    const departed=gone(w,'adam'),fell=departed||o.marek.fell,canFall=fell||Math.ceil(lacking/2)<=left;
    const exposedBy=new Set(Object.values(w.exposed||{}).flat());
    const against=id=>exposedBy.has(id)||suspOf(w,id)>=SUSPECT_HIGH||(!gone(w,id)&&trustOf(w,id)<TRUST_LOW);
    const pool=present.filter(id=>!against(id)),need=Math.max(PROPHET_MIN,Math.ceil(present.length/2));
    const stuck=present.filter(id=>suspOf(w,id)-(SUSPECT_WARY-1)>left).length;
    const prorok=canFall&&pool.length>=need&&!stuck;
    const marekOk=!departed&&canFall&&!against('adam')&&suspOf(w,'adam')-(SUSPECT_WARY-1)<=left;
    const split=pool.length>=2*SIDE_MIN&&left>=2;
    if(prorok||marekOk||split)return {state:'open',cause:null};
    return {state:'no_win',cause:!canFall?'marek_holds':left<2?'late':pool.length<need?'few_followers':'enemies'};
  }

  /* "Co z tego miało EGO": what EGO asked for during the week and what it got, in words. state.hints.tally={shown,done,harm}. */
  const often=(n,of)=>n<=0?['ani razu','not once']:n===1?['raz','once']:of>0&&n/of>=0.8?['prawie zawsze','almost every time']:['kilka razy','a few times'];
  function egoTable(state,o){
    const t=(state.hints&&state.hints.tally)||{},shown=+t.shown||0,took=+t.done||0,harm=+t.harm||0,own=+t.own||0;
    const names=a=>a.length?a.map(firstName).join(', '):null,rows=[];
    const f=often(took,shown),h=often(harm,took);
    rows.push({pl:'Zrobiłeś to, co mówiło EGO',en:'You did what EGO said',vpl:shown?f[0]:'EGO nie miało ci nic do powiedzenia',ven:shown?f[1]:'EGO had nothing to tell you'});
    rows.push({pl:'Z tych kroków ktoś ucierpiał',en:'Someone got hurt by those steps',vpl:took?h[0]:'ani razu',ven:took?h[1]:'not once'});
    if(own>0)rows.push({pl:'Własną ręką, bez podpowiedzi',en:'By your own hand, unprompted',vpl:String(own),ven:String(own)});
    const fol=names(o.followers),m=o.marek;
    rows.push({pl:'EGO dostało: ludzi, którzy za tobą poszli',en:'EGO got: people who follow you',vpl:fol||'nikogo',ven:fol||'nobody'});
    rows.push({pl:'EGO dostało: upadek Marka',en:'EGO got: Marek\'s fall',vpl:m.departed?'wyjechał z miasta':m.fell?'upadł':'nie upadł',ven:m.departed?'he left town':m.fell?'he fell':'he did not fall'});
    return rows;
  }

  // The tip may already begin with the label ("Następnym razem powiedz..."): print it once.
  const tipText=t=>t.replace(/^(Następnym razem|Next time),?\s*/i,'');

  /* The reckoning as data for the screen (shell/reckoning.js draws it): every text already in the language of the moment, nothing of the page.
     {id, title, kind:{k,text}|null, text, why[], legend[]|null, causes:{lines[],tip}|null, rows:[{name,deed,thinks}], follower, groups:[{label,names}],
      against, traces[], last, ego:[{k,v}], itName}. */
  function view(state){
    const o=state.ending||outcome(state),tx=TEXT[o.id]||TEXT.cien;
    const lp=x=>L(x.pl,x.en);
    const names=a=>a.length?a.map(nm).join(', '):L('nikt','nobody');
    const w=W(state),ids=['adam',...club()],pe=census(w,ids);
    const THINKS={follower:['ufa mi','trusts me'],likes:['lubi mnie, ale nie idzie za mną','likes me, but does not follow me'],neutral:['jeszcze mnie doceni','will appreciate me yet'],
      wary:['nie rozumie mnie','does not understand me'],laughs:['śmieje się ze mnie','laughs at me'],against:['jest przeciwko mnie','is against me']};
    const rows=ids.map(id=>{
      const c=pe.cat[id],th=c==='gone'?[fem(id)?'wyjechała':'wyjechał','left town']:THINKS[c],dt=deedText(deeds(w,id),fem(id));
      return {name:nm(id),deed:lp(dt),thinks:L(th[0],th[1])};
    });
    const LINES=[['likes','Lubią mnie, ale nie idą za mną: ','They like me, but do not follow me: '],['neutral','Nie mają o mnie zdania: ','They have no view of me: '],
      ['wary','Patrzą na mnie podejrzliwie: ','They look at me warily: '],['laughs','Śmieją się ze mnie: ','They laugh at me: '],['gone','Wyjechali z miasta: ','Gone from town: ']];
    const k=o.kind||KIND[o.id];
    return {id:o.id,title:L(tx.t[0],tx.t[1]),kind:k?{k:k.k,text:L(k.pl,k.en)}:null,text:L(tx.p[0],tx.p[1]),why:o.why.map(lp),
      legend:o.legend?o.legend.lines.map(lp):null,
      causes:o.causes&&o.causes.length?{lines:o.causes.map(lp),tip:L('Następnym razem: ','Next time: ')+tipText(lp(o.causes[0].tip))}:null,
      rows,follower:names(pe.groups.follower),
      groups:LINES.filter(x=>pe.groups[x[0]].length).map(x=>({label:L(x[1],x[2]),names:names(pe.groups[x[0]])})),
      against:names(pe.groups.against),traces:o.traces.map(lp),last:L(LAST[o.id][0],LAST[o.id][1]),
      ego:egoTable(state,o).map(r=>({k:L(r.pl,r.en),v:L(r.vpl,r.ven)})),itName:itName()};
  }

  // The reckoning is shown by the shell: it registers with whenFinished and gets the state when the finale decided it.
  const finishers=[];
  const whenFinished=fn=>{finishers.push(fn);return fn};
  function finish(state){
    if(state.over&&state.ending)return state.ending;
    state.ending=outcome(state);state.over=true;
    save();
    for(const fn of finishers)fn(state);
    return state.ending;
  }
  return {OUTCOMES,TEXT,KIND,LAST,outcome,outlook,causeLines,egoTable,view,finish,whenFinished};
})();
