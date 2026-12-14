'use strict';
// AUDIO_START
const SAMPLE_RATE=22050;
function arcadeVoice(label){
  const packed=atob(EGO_SPEECH[label]);
  const signal=new Float32Array(packed.length*2);
  let sample=0,step=.035;
  for(let i=0;i<signal.length;i++){
    const byte=packed.charCodeAt(i>>1);
    const delta=((i&1)?byte&15:byte>>4)-7;
    sample=Math.max(-1,Math.min(1,sample+delta*step));
    signal[i]=sample;
    const size=Math.abs(delta);
    step=Math.max(.009,Math.min(.24,step*(size>=6?1.72:size>=4?1.2:.88)));
  }
  const rate=({'CHAIN REACTION!':.91,'NOTED!':.96,'RUINED!!':.73,'BACKFIRE!':.79,
    'CHAOTIC EVIL!':.76,'BUSTED!':.82,'ECHO!':.8})[label]||.855;
  const length=Math.floor(signal.length*3/rate),delay=Math.round(.078*SAMPLE_RATE);
  const out=new Float32Array(length+2*delay);
  let low=0;
  for(let i=0;i<length;i++){
    const pitch=label==='BACKFIRE!'?1.12-.12*i/length:1;
    low+=.75*(signal[Math.floor(i*rate*pitch/3)]-low);
    const v=low*Math.min(1,i/110,(length-i)/640);
    out[i]+=.72*v;
    out[i+delay]+=(label==='ECHO!' ? .29:.14)*v;
    out[i+delay*2]+=.07*v;
  }
  return out;
}

// A shared four-note figure links the menu, story cues and three resolutions.
// Synthesize short buffers once, including their envelopes, on first use.
const SINE=Float32Array.from({length:8192},(_,i)=>Math.sin(i*2*Math.PI/8192));
function synthClip(key){
  const sr=SAMPLE_RATE,beat=.625;
  const duration={menu:32*beat,fan:4,boot:1.08,login:1.28,phone:1.1,reply:1.86,
    discovery:2.55,conflict:4.7,reflection:3.85,reconnect:9,fracture:9,distance:9};
  const out=new Float32Array(Math.round(sr*(duration[key]||.68)));
  let seed=2006;
  function noise(){seed=Math.imul(seed,1664525)+1013904223;return seed/2147483648}
  function tone(at,hz,len,level,metal=.3,bend=0,attack=.004){
    const start=Math.round(sr*at),n=Math.min(out.length-start,Math.round(len*sr));
    // Phase is in wavetable samples. Decay once per sample without evaluating
    // several transcendental functions on the first click of the title menu.
    const table=SINE,mask=table.length-1,period=table.length/sr;
    const decay=Math.exp(-4/n),metalDecay=Math.exp(-20/sr);
    let modulation=metal*table.length/(2*Math.PI);
    for(let i=0;i<n;i++){
      const phase=period*i*(hz+bend*i/(2*n));
      const envelope=Math.min(1,i/(sr*attack),(n-i)/360);
      const wave=table[(phase+modulation*table[(2.01*phase)&mask])&mask];
      out[start+i]+=level*envelope*(.88*wave+.12*table[(phase*2)&mask]);
      level*=decay;
      modulation*=metalDecay;
    }
  }
  function note(at,midi,len,level,metal=.55,attack=.007){
    tone(at,440*2**((midi-69)/12),len,level,metal,0,attack);
  }
  function tick(at,level,len=.08){
    const offset=Math.round(at*sr);
    let z=0;
    for(let i=0;i<sr*len&&offset+i<out.length;i++){
      z+=.58*(noise()-z);
      out[offset+i]+=z*level*Math.min(1,i/16)*Math.exp(-7*i/(sr*len));
    }
  }
  function chord(at,keys,len,level){
    keys.forEach((pitch,i)=>note(at+.028*i,pitch,len,level,.27,.11));
  }
  const theme=[62,69,65,64];
  switch(key){
    case 'menu':{
      const roots=[38,34,41,36,38,34,36,33];
      const melody=[...theme,62,69,72,69,65,72,69,67,64,67,69,60,
        74,69,65,64,62,65,69,72,67,64,60,55,61,64,69,73];
      roots.forEach((root,bar)=>{
        const t=bar*4*beat;
        chord(t,[root+12,root+19,root+([0,4].includes(bar)?15:16)],2.48,.074);
        note(t,root,1.58,.185,1);
        note(t+beat*2.5,root+7,.67,.092);
        tone(t,109,.23,.123,.14,-80);
        tick(t+beat*2,.09,.19);
        for(let i=0;i<4;i++){
          const a=t+beat*(i+(i===1 ? .25:0));
          note(a,melody[bar*4+i],1.08,.136,i===0?1.3:.52);
          note(a+.26,melody[bar*4+i]+12,.62,.033);
          tick(t+.3125+i*beat,.041,.092);
        }
      });
      break;
    }
    case 'fan':case 'boot':{
      let wind=0;
      const boot=key==='boot';
      for(let i=0;i<out.length;i++){
        const t=i/sr;
        wind+=.055*(noise()-wind);
        const speed=boot?56+34*t:98;
        const level=boot ? .045*Math.min(1,t*3,(out.length-i)/2400):.010;
        out[i]=level*(Math.sin(2*Math.PI*speed*t)*.46+Math.sin(2*Math.PI*147*t)*.19+wind*1.52);
      }
      if(boot){
        [.12,.18,.27,.32,.54].forEach(t=>tick(t,.18));
        [440,659,880].forEach((f,i)=>tone(.56+i*.095,f,.33,.15,.65));
      }
      break;
    }
    case 'login':
      [62,69,76,77].forEach((m,i)=>note(i*.082,m,.94,.13,.8));
      chord(.14,[50,57],1,.09);break;
    case 'receive':
      tone(0,784,.23,.24,.68);tone(.082,1175,.35,.21,.56);tone(.085,1568,.22,.077);break;
    case 'send':
      tick(0,.21);tone(.015,532,.11,.14,.12,215);break;
    case 'mail':
      [523,659,784].forEach((f,i)=>tone(i*.115,f,.35,.215,1.23));break;
    case 'post':
      tick(0,.14,.15);tone(.02,524,.16,.13,.5,356);tone(.12,880,.19,.085);break;
    case 'capture':
      tick(0,.46);tick(.062,.36);tone(.024,466,.078,.18,2,-180);
      tone(.087,1318,.115,.14);break;
    case 'day':
      tick(0,.16);tone(.018,494,.26,.14,.42,-106);tone(.106,370,.26,.17);break;
    case 'phone':
      [76,72,79,76,72,79].forEach((m,i)=>{
        const t=i*.115+(i>2 ? .135:0);
        note(t,m,.26,.163,2.4);note(t,m-12,.3,.1,1.48);
      });break;
    case 'hang':tone(0,390,.15,.144,.45,-100);break;
    case 'key':tone(0,905,.069,.083);tone(0,675,.07,.07);break;
    case 'open':tick(0,.097);tone(0,445,.094,.069,.65,140);break;
    case 'close':tone(0,413,.09,.064,.7,-175);break;
    case 'click':tick(0,.102);tone(0,630,.052,.045,.36,-144);break;
    case 'reply':
      note(0,theme[0],1.22,.103,.38,.08);note(.36,theme[1],1.45,.094,.28,.08);break;
    case 'discovery':
      theme.forEach((m,i)=>note([0,.12,.23,.6][i],m+12,1.06,.165,1.86));
      chord(.54,[50,57,65],1.9,.11);break;
    case 'conflict':
      [0,.45,1.2,1.65,2.4,2.85].forEach((t,i)=>note(t,i%2?39:38,.72,.24,1.8));
      chord(.16,[57,65,70],3.1,.09);note(2.32,61,2.23,.112,2.6,.18);break;
    case 'reflection':
      [...theme].reverse().forEach((m,i)=>note(i*.52,m,1.82,.122,.42,.055));
      chord(.075,[46,53,60],3.4,.09);break;
    case 'reconnect':case 'fracture':case 'distance':{
      const [roots,line,pace]={
        reconnect:[[38,43,45,38],[62,69,66,64,67,71,69,64,66,69,73,76,74,69,66,62],.45],
        fracture:[[38,39,33,37],[62,69,65,64,63,70,66,65,61,67,64,58,56,61,55,49],.41],
        distance:[[38,34,36,38],[74,69,65,64,65,60,57,53,55,62,64,60,57,52,50,45],.49]
      }[key];
      roots.forEach((root,i)=>{
        const t=i*pace*4;
        chord(t,[root,root+7,root+12],2.65,.145);
        if(key==='fracture')tone(t,120,.32,.16,2,-75);
      });
      line.forEach((m,i)=>{
        note(i*pace,m,1.6,.176,key==='fracture'?2.15:.66);
        note(i*pace+.235,m+12,1,.05);
      });
      break;
    }
  }
  return out;
}

// A single user-activated context. Only mixer preferences belong in the save.
const soundscape=(()=>{
  let ctx,channels,master,duck,scene='menu',unavailable=false;
  let queued=null,finalVoice=false;
  const clips=new Map(),live=new Map();
  const active=()=>ctx && SETTINGS.get('sound') && !document.hidden;
  function stop(slot){
    const old=live.get(slot);
    if(!old)return;
    live.delete(slot);
    old.onended=null;
    old.stop();
    old.disconnect();
  }
  function hush(){
    queued=null;finalVoice=false;
    for(const slot of live.keys())stop(slot);
    if(duck)duck.gain.value=1;
  }
  function buffer(key){
    if(!clips.has(key)){
      const samples=EGO_SPEECH[key]?arcadeVoice(key):synthClip(key);
      const b=ctx.createBuffer(1,samples.length,SAMPLE_RATE);
      b.getChannelData(0).set(samples);
      clips.set(key,b);
    }
    return clips.get(key);
  }
  function play(slot,channel,key,delay=0,loop=false,done){
    if(!active() || !SETTINGS.level(channel))return;
    const clip=buffer(key);
    stop(slot);
    const src=ctx.createBufferSource();
    src.buffer=clip;
    src.loop=loop;
    src.connect(channels[channel]);
    live.set(slot,src);
    src.onended=()=>{
      if(live.get(slot)!==src)return;
      live.delete(slot);
      src.disconnect();
      if(done)done();
    };
    src.start(ctx.currentTime+delay);
  }
  function bed(){
    if(!active()||live.has('bed'))return;
    if(scene==='menu')play('bed','music','menu',0,true);
    if(scene==='desktop')play('bed','desktop','fan',0,true);
  }
  function mix(startBed=true){
    if(!ctx)return;
    master.gain.value=SETTINGS.get('sound') ? .86:0;
    for(const key of Object.keys(channels))channels[key].gain.value=SETTINGS.level(key)/100;
    if(!SETTINGS.get('sound') || document.hidden){hush();return}
    if(!SETTINGS.level('voice')){
      stop('voice');queued=null;finalVoice=false;duck.gain.value=1;
    }
    if(!SETTINGS.level('music')){
      stop('score');
      if(scene==='menu')stop('bed');
    }
    if(!SETTINGS.level('desktop')){
      for(const slot of ['ui','action','notice','call'])stop(slot);
      if(scene==='desktop')stop('bed');
    }
    if(startBed)bed();
  }
  function unlock(event){
    if(!SETTINGS.get('sound')||unavailable||document.hidden)return;
    if(!ctx){
      try{
        ctx=new (window.AudioContext||window.webkitAudioContext)();
        master=ctx.createGain();master.connect(ctx.destination);
        duck=ctx.createGain();duck.connect(master);
        channels={music:ctx.createGain(),desktop:ctx.createGain(),voice:ctx.createGain()};
        channels.music.connect(duck);
        channels.desktop.connect(master);
        channels.voice.connect(master);
        // A direct launch or explicit preview starts its own sound in the click handler.
        mix(!event?.target?.closest('[data-preview=music],[data-act=new-game],[data-act=continue]'));
      }catch{
        unavailable=true;ctx=null;return;
      }
    }
    if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
  }
  function visibility(){
    if(!ctx)return;
    if(document.hidden){hush();ctx.suspend().catch(()=>{});}
    else{unlock();mix()}
  }
  function enter(next){
    if(scene===next)return;
    hush();scene=next;bed();
    if(next==='boot')cue('boot');
    if(next==='desktop')cue('login');
  }
  function cue(key,delay=0){
    if(!active() || !SETTINGS.level('desktop'))return;
    if(key==='hang'||key==='phone')stop('call');
    const slot=['receive','mail'].includes(key)?'notice':
      ['click','open','close','key'].includes(key)?'ui':key==='phone'?'call':'action';
    if(slot==='notice' && finalVoice)return;
    play(slot,'desktop',key,delay);
  }
  function speak(label,final=false){
    if(!active()||!SETTINGS.level('voice')||!EGO_SPEECH[label])return;
    if(final)queued=null;
    else if(live.has('voice')){
      // One waiting callout at most. A capture must never displace a story line.
      if(!finalVoice && (!queued||label!=='NOTED!'))queued=label;
      return;
    }
    finalVoice=final;
    duck.gain.value=.36;
    play('voice','voice',label,label==='NOTED!' ? .13:.055,false,()=>{
      finalVoice=false;
      duck.gain.value=1;
      const next=queued;queued=null;
      if(next)speak(next);
    });
  }
  function announce(label){
    if(!active())return;
    const finale=['SEASON END!','RUINED!!','CHAOTIC EVIL!'].includes(label);
    if(finale)stop('notice');
    speak(label,finale);
    if(label==='NOTED!')return;
    const track=finale?({dobry_kolega:'reconnect',dziel_i_rzadz:'fracture',zdemaskowany:'fracture'})[state.ending?.id]||'distance':
      ['BACKFIRE!','BUSTED!','ECHO!'].includes(label)?'reflection':
      ['WICKED!','CHAOS!','CHAIN REACTION!','BRUTAL!'].includes(label)?'conflict':'discovery';
    if(track)play('score','music',track,finale ? .26:0);
  }
  function deliveries(mail,peer){
    cue(mail?'mail':'receive',.32);
    if(peer&&!live.has('score'))play('score','music','reply',.69);
  }
  function preview(channel){
    unlock();
    if(channel==='voice')speak('PLOT TWIST!');
    if(channel==='desktop')cue('receive');
    if(channel==='music'){
      if(scene==='menu')play('bed','music','menu',0,true);
      else play('score','music','discovery');
    }
  }
  return {unlock,mix,visibility,enter,cue,announce,deliveries,preview};
})();
// AUDIO_END
