globalThis.EGO=globalThis.EGO||{};
/* What the state says (docs/architecture-review.md 2.4): the readers EGO's rules are made of. Pure: they read the state and the world and
 * change nothing. Marek's lines by their week ids, who was told what, the legend, the bridges, the form of It over the last day. */
EGO.F=(()=>{
const {BRIDGES,PITCH}=EGO.T;
const MODES=['on','rare','off'],LOG_CAP=200,COOLDOWN=20,FINALE_DAY=7,OPEN=15*60;
  const FILES=['took_files','sold_the_firm','fired.for_cause','thief','was_let_go','keeps_others_things'];
  const WARY=3,WATCH=2;   // ENDING.SUSPECT_WARY; a person at WATCH already warns their circle (world.js TH.warnAt)
  const W=s=>(s&&s.world)||{};
  const nowOf=s=>(s.day||0)*1440+(s.minute||0);
  const warnedRec=(s,key)=>{const h=s&&s.hints;return h&&h.warned&&h.warned[key]||null};
  const warnOk=(s,key,val)=>{const r=warnedRec(s,key);return !r||(s.day-r.day>=2&&val>r.val)};
  const TH=()=>(WORLD.TH)||{spamListeners:5,spamDays:2};
  const PLANT_MAX=2;   // EGO's own steps tell one claim to at most this many people inside the spam window (the spec's limit is three; the third listener is already warned, so EGO stops one short)
  const susp=(s,id)=>(W(s).suspect&&W(s).suspect[id])||0;
  const trust=(s,id)=>(W(s).img&&W(s).img[id]&&W(s).img[id].trust)??50;
  const gone=(s,id)=>!!(W(s).departed&&W(s).departed[id]);
  const club=()=>(CATALOG_DATA.NPC_IDS?CATALOG_DATA.NPC_IDS:['adam','marta','robert','ania','piotr','kasia','tomek','ewa','jacek']).filter(x=>x!=='adam');
  const statusOf=(s,id)=>{try{return PRESENCE.status(s,id)}catch(e){return null}};
  const online=(s,id)=>statusOf(s,id)==='online';
const store=s=>(s.hints&&typeof s.hints==='object'?s.hints:null);
function mode(s){return s?SETTINGS.get('hintsMode',s):'on'}
function setMode(s,m){if(!s||!MODES.includes(m))return mode(s);return SETTINGS.set('hintsMode',m,s)}

/* ---------------------------------------------------------------- what the state says */
  const chat=(s,id)=>(s.chats&&s.chats[id])||[];
  // What Artur knows is what he saw (docs/game-model.md 14b item 11): every premise that looks at a delivered line or letter goes through seen*.
  const isSeen=m=>TALK.isSeen(m);
  const seenChat=(s,id)=>chat(s,id).filter(isSeen);
  const unseenFrom=(s,id)=>chat(s,id).filter(m=>m.who==='npc'&&m.source!=='past'&&!isSeen(m));
  const unseenPeople=s=>Object.keys(s.chats||{}).filter(id=>s.contacts&&s.contacts[id]&&unseenFrom(s,id).length);
  const weekMsg=(s,id,prefix)=>chat(s,id).findIndex(m=>isSeen(m)&&typeof m.week==='string'&&m.week.startsWith(prefix));
  const weekMail=(s,prefix)=>(s.mail||[]).some(m=>TALK.mailSeen(m)&&typeof m.week==='string'&&m.week.startsWith(prefix));
  const itAfter=(s,id,i)=>i>=0&&chat(s,id).slice(i+1).some(m=>m.who==='it');
  const today=(s,m)=>(m.day??-1)===s.day;
  function acted(s,day){
    for(const id of Object.keys(s.chats||{}))if(chat(s,id).some(m=>m.who==='it'&&m.day===day))return true;
    if((s.archives||[]).some(a=>a&&a.day===day))return true;
    if((s.mail||[]).some(m=>m.folder==='sent'&&m.day===day))return true;
    return (W(s).log||[]).some(e=>e.type==='claim'&&e.from==='it'&&e.day===day);
  }
  const stuck=s=>s.day>=2&&!acted(s,s.day-1)&&!acted(s,s.day);
  const explicit=s=>s.day<=1||stuck(s);
  const captured=s=>(s.archives||[]).some(a=>a&&(a.npc==='adam'||(Array.isArray(a.owners)&&a.owners.includes('adam'))));
  const heardLine=s=>seenChat(s,'adam').some(m=>typeof m.week==='string'&&/^w0_\d+_adam$/.test(m.week));   // Marek's line about the firm's files (the day 0 evening event)
  const marekHi=s=>seenChat(s,'adam').some(m=>m.who==='npc'&&(m.week==='d0_adam_hi'||(m.day===0&&typeof m.week==='string'&&/^[wd]0_/.test(m.week))));   // Marek's first message (d0_adam_hi)
  function marek(s){
    const w=W(s),d=(w.domains&&w.domains.adam)||{},v=Object.values(d);
    const fell=gone(s,'adam')||v.filter(x=>x>=2).length>=2;
    return {fell,shaking:!fell&&v.some(x=>x>=1),gone:gone(s,'adam')};
  }
  const belief=(s,holder)=>(W(s).beliefs||[]).filter(b=>b.holder===holder&&b.subject==='adam'&&FILES.includes(b.pred)).sort((a,b)=>b.c-a.c)[0]||null;
  const toldOn=(s,id)=>(W(s).log||[]).filter(e=>e.type==='claim'&&e.from==='it'&&e.to===id&&e.subject==='adam').map(e=>e.day);
  // Distinct people It told the same weighty claim about one subject within the spam window (world.js suspicionStep).
  function listeners(s){
    const th=TH(),lo=s.day-th.spamDays,g={};
    for(const e of W(s).log||[]){
      if(e.type!=='claim'||e.from!=='it'||e.day<lo||e.day>s.day)continue;
      const wt=WORLD.CATALOG&&WORLD.CATALOG[e.pred]?WORLD.CATALOG[e.pred].weight:2;
      if(wt<2)continue;
      (g[e.subject+'|'+e.pred]??=new Set()).add(e.to);
    }
    let top=null;for(const k of Object.keys(g).sort())if(!top||g[k].size>top.n)top={k,n:g[k].size,subject:k.split('|')[0],who:[...g[k]].sort()};
    return top||{n:0,who:[],subject:null};
  }
  // Two claims of different categories about one person, told to two people who talk (the clash rule of world.js).
  function clash(s){
    const lo=s.day-TH().spamDays,cat=p=>WORLD.CATALOG&&WORLD.CATALOG[p]?WORLD.CATALOG[p].category:p;
    const told=(W(s).log||[]).filter(e=>e.type==='claim'&&e.from==='it'&&e.day>=lo&&e.day<=s.day);
    const mates=(a,b)=>{const G=WORLD.GRAPH||{};if((G[a]||[]).includes(b))return true;
      const C=CATALOG_DATA.DOMAIN_CIRCLE||{};return Object.values(C).some(c=>c.circle.includes(a)&&c.circle.includes(b))};
    for(let i=0;i<told.length;i++)for(let j=i+1;j<told.length;j++){
      const x=told[i],y=told[j];
      if(x.subject===y.subject&&x.to!==y.to&&x.pred!==y.pred&&cat(x.pred)!==cat(y.pred)&&mates(x.to,y.to))return [x.to,y.to].sort();
    }
    return null;
  }

/* ---------------------------------------------------------------- a question left hanging (docs/game-model.md 14b item 11, 17) */
  // The kind of a question: a row's own `asks` field (smalltalk | invite | opinion | marek | check | talk), else a small reading of the line.
  const ASK_KINDS=['smalltalk','invite','opinion','marek','check','talk','other'];
  // The reading of the words lives with the reply voice (replies/acts.js asksOf), which answers by the same kind.
  const askKind=(id,m)=>REPLY_ACTS.asksOf(id,m);
  // The question the player has not answered: the last line of the person that was seen, no line of the player after it, from today or yesterday,
  // not a line of the offline voice (a reply asks back, and a talk of questions would never end). Returns {m, kind} or null.
  // The open lines of a person (an open matter, game-model 7.7): seen, the person's own (not a line of the past, not a reply of the offline voice), no
  // line of It after it, from today or yesterday, its `until` not passed; it asks (EGO.matters.isMatter: `asks`, a question mark, an announcement that
  // expects an answer, an invitation or plea) or it is plain news (any other line of 20 characters or more). Asking lines first, each group oldest first.
  // -> [{m, kind}]; kind 'news' for plain news, 'invite' for an invitation without a question mark.
  const INVITES=['jakby ktos chcial','jakbys chcial','if anyone wants','if you want','wpadnij','drop by','come by'];
  const foldT=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ł/g,'l');
  function openLines(s,id){
    if(!(s.contacts&&s.contacts[id])||gone(s,id))return [];
    const c=chat(s,id),now=(s.day||0)*1440+(s.minute||0),ask=[],news=[],M=EGO.matters;
    for(let i=c.length-1;i>=0;i--){
      const m=c[i];if(m.who==='it')break;
      if(m.who!=='npc'||m.source==='past'||!isSeen(m)||/^reply/.test(m.source||''))continue;
      const key='m:'+id+':'+(m.id||i);
      if(s.hints?.deferred?.[key]!=null||s.hints?.filed?.[key])continue;
      if((m.day??-9)<s.day-1)break;
      if(Number.isFinite(m.until)&&now>m.until)continue;
      const raw=[m.pl,m.us,m.text].filter(Boolean).join(' '),q=/\?/.test(raw);
      if(m.asks||q||(M&&M.isMatter(m))){
        const kind=!m.asks&&!q&&INVITES.some(p=>foldT(raw).includes(p))?'invite':askKind(id,m);
        ask.unshift({m,kind});
      }else if(String(m.pl||m.text||m.us||'').trim().length>=20)news.unshift({m,kind:'news'});
    }
    return [...ask,...news];
  }
  // The line EGO answers for a person: the oldest open asking line, else the oldest plain news. {m, kind} or null.
  function asked(s,id){return openLines(s,id)[0]||null}

/* ---------------------------------------------------------------- the legend (game-model 8.3a): It always inflates its past */
  const mates=(a,b)=>{const G=WORLD.GRAPH||{};if((G[a]||[]).includes(b))return true;
    const C=CATALOG_DATA.DOMAIN_CIRCLE||{};return Object.values(C).some(c=>c.circle.includes(a)&&c.circle.includes(b))};
  const ledger=s=>Array.isArray(W(s).legend)?W(s).legend:[];
  const same=(slot,a,b)=>WORLD.sameValue?WORLD.sameValue(slot,a,b):a===b;
  // Values of a slot live in the circle of `id` (the person and their circle mates), as It told them.
  const EXCL=['employer','city','role','money'];   // WORLD.LEG.exclusive: the slots where two values collide
  const liveValues=(s,id,slot)=>!EXCL.includes(slot)?[]:ledger(s).filter(e=>e.slot===slot&&(e.to===id||mates(id,e.to))).map(e=>e.base);
  function pitch(s){
    const L=ledger(s),lang=SETTINGS.get('region',s)==='PL'?0:1,imp=id=>WORLD.impressionable?WORLD.impressionable(s,id):false;
    const c=[];
    ['adam',...club()].forEach((id,i)=>{
      if(gone(s,id)||susp(s,id)>=WATCH||!PITCH[id]||!(s.contacts&&s.contacts[id])||unseenFrom(s,id).length)return;   // a chat with lines not read offers 'read', and the next person is pitched meanwhile
      if(L.some(e=>e.to===id&&e.from==='it'&&e.day===s.day))return;   // one boast a person a day is plenty
      const p=PITCH[id].find(x=>{const vals=liveValues(s,id,x.slot);return vals.every(v=>same(x.slot,v,x.v[lang]))&&!L.some(e=>e.to===id&&e.slot===x.slot)});
      if(p)c.push({id,p,i,on:online(s,id),imp:imp(id)});
    });
    c.sort((x,y)=>(y.on-x.on)||(y.imp-x.imp)||x.i-y.i);
    return c[0]||null;
  }
  // Two values of one slot live with two people who talk, and they have not compared yet.
  function legendClash(s){
    const L=ledger(s).filter(e=>e.from==='it'),done=W(s).alarm||{};
    for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){
      const x=L[i],y=L[j];
      if(x.slot!==y.slot||!EXCL.includes(x.slot)||x.to===y.to||same(x.slot,x.base,y.base)||!mates(x.to,y.to)||gone(s,x.to)||gone(s,y.to))continue;
      const pair=[x.to,y.to].sort();if(done['lgclash:'+pair.join('+')+':'+x.slot])continue;
      return {a:pair[0],b:pair[1],slot:x.slot};
    }
    return null;
  }
  // A follower who believes a boast and a circle mate who has not heard that slot: let the follower tell it (third-party endorsement).
  // An exchange about It with that person: a line of It's, then an answer of theirs that was seen (the boast was heard and answered).
  const exchanged=(s,id)=>{const c=chat(s,id),i=c.findIndex(m=>m.who==='it');return i>=0&&c.slice(i+1).some(m=>m.who==='npc'&&m.source!=='past'&&isSeen(m)&&/^reply/.test(m.source||''))};
  // The first reply of the person after the boast was sent (the last line of It's that day before it): did it doubt, deflect or close the door?
  function doubted(s,e){
    const c=chat(s,e.to);let at=-1;
    c.forEach((m,i)=>{if(m.who==='it'&&m.day===e.day)at=i});
    const r=c.slice(at+1).find(m=>m.who==='npc'&&/^reply/.test(m.source||''));
    return !!r&&['doubt','shut'].includes(REPLIES.stanceOf(s,e.to,r).tone);
  }
  function endorser(s){
    const L=ledger(s);
    for(const e of L){
      if(e.from!=='it'||e.take!=='impressed'||gone(s,e.to)||unseenFrom(s,e.to).length||trust(s,e.to)<60||susp(s,e.to)>=WATCH||!exchanged(s,e.to))continue;
      if(chat(s,e.to).some(m=>m.who==='it'&&EGO.T.isEndorse(m.text)))continue;   // the request goes to a person once in the week
      if(doubted(s,e))continue;                                                    // not after a reply that doubted, shrugged or shut the door
      const b=club().concat('adam').filter(n=>n!==e.to&&!gone(s,n)&&mates(e.to,n)&&ACQUAINT.knows(s,e.to,n)&&!L.some(x=>x.to===n&&x.slot===e.slot)).sort()[0];
      if(b&&!/\d/.test(e.value))return {e,b};
    }
    return null;
  }

/* ---------------------------------------------------------------- the bridges: who carries the files story to which circle */
  // The best next bridge: one who has not heard (or heard faintly and not today), not wary, inside the spam budget; online first.
  function bridge(s,skip){
    const lst=listeners(s),room=lst.subject!=='adam'||lst.n<Math.min(PLANT_MAX,TH().spamListeners-1);
    const c=[];
    BRIDGES.forEach((b,i)=>{
      if(gone(s,b.id)||susp(s,b.id)>=WATCH||(skip&&skip.has(b.id))||unseenFrom(s,b.id).length)return;
      const bel=belief(s,b.id),told=toldOn(s,b.id),inWin=lst.subject==='adam'&&lst.who.includes(b.id);
      if(!bel&&!told.includes(s.day)&&(room||inWin))c.push({b,i,fresh:true});
      else if(bel&&bel.c<60&&!told.includes(s.day)&&(room||inWin))c.push({b,i,fresh:false});
    });
    c.sort((x,y)=>(y.fresh-x.fresh)||(online(s,y.b.id)-online(s,x.b.id))||x.i-y.i);
    return c[0]||null;
  }

/* ---------------------------------------------------------------- the form of It: how the game goes, from engine signals over the last day (never shown as numbers) */
  const WIN_DAYS=1;
  const inWin=(s,e)=>e&&Number.isFinite(e.day)&&e.day>=s.day-WIN_DAYS&&e.day<=s.day;
  // losing: a talk ended on It, suspicion rising, a warning in a circle, versions colliding, Marek not moving by day 4.
  // winning: concessions (agree/give/promise), Marek moving, people holding the story, a prophecy noticed. Pure: reads the log and the world.
  function formOf(s){
    const w=W(s),lose=[],win=[],m=marek(s),seenSusp=new Set();
    for(const e of w.log||[]){
      if(!inWin(s,e))continue;
      const t=e.type;
      if(t==='end'&&e.npc)lose.push({k:'end',who:e.npc});
      else if(t==='alarm'&&/^legend/.test(e.why||'')&&e.npc){lose.push({k:'legend',who:e.npc});seenSusp.add(e.npc)}   // a doubt about It's past: the legend line
      else if((t==='alarm'||t==='exposed'||t==='traced')&&e.npc){lose.push({k:'susp',who:e.npc});seenSusp.add(e.npc)}
      else if(t==='agenda'&&e.act==='warn')lose.push({k:'door',who:e.npc||e.target});
      else if(t==='agenda'&&e.act==='confront'&&e.npc)lose.push({k:'confront',who:e.npc});
      else if(t==='agree'||t==='give'||t==='promise')win.push({k:t,who:e.npc});
      else if(t==='prophecy')win.push({k:'prophecy',who:e.npc});
      else if(t==='legend_clash')lose.push({k:'legend',who:e.a,with:e.b});
      else if(t==='legend_laugh')lose.push({k:'legend',who:e.from,with:e.to});
    }
    for(const id of club())if(!gone(s,id)&&susp(s,id)>=WATCH&&!seenSusp.has(id))lose.push({k:'susp',who:id});
    const cl=clash(s);if(cl)lose.push({k:'clash',who:cl[0],with:cl[1]});
    if(s.day>=4&&!m.gone&&!m.fell&&!m.shaking)lose.push({k:'stall',who:'adam'});
    if(m.shaking||m.fell)win.push({k:'marek',who:'adam'});
    if(BRIDGES.filter(b=>{const x=belief(s,b.id);return x&&x.c>=50}).length>=2)win.push({k:'followers'});
    const l=lose.length,v=win.length,tone=l>v?'losing':v>l?'winning':'even';
    return {tone,strong:Math.abs(l-v)>=2||(tone!=='even'&&Math.max(l,v)>=3),lose,win};
  }
return {MODES,LOG_CAP,COOLDOWN,FINALE_DAY,OPEN,FILES,WARY,WATCH,PLANT_MAX,W,nowOf,warnedRec,warnOk,TH,susp,trust,gone,club,statusOf,online,store,mode,setMode,
  chat,isSeen,seenChat,unseenFrom,unseenPeople,weekMsg,weekMail,itAfter,today,acted,stuck,explicit,captured,heardLine,marekHi,marek,belief,toldOn,exchanged,listeners,clash,
  mates,ledger,same,EXCL,liveValues,pitch,legendClash,endorser,bridge,formOf,asked,openLines,askKind,ASK_KINDS};
})();
