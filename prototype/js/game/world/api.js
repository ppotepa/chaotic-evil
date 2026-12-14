'use strict';
/* The world model, last part: the public object WORLD, assembled from the parts' shared kit. The members are the
 * ones the rest of the game and the tests call; everything else stays inside the parts. */
const WORLD=(K=>{
const {TH,CATALOG,GRAPH,NPCS,SIDE_IDS,DOMAIN_LIST,DOMAIN_FINAL,DEFENCES,
  rng,roll,ensure,migrate,emptyWorld,paramsOf,neighbours,adjacent,stageOf,maxStage,
  registerCapture,frameOf,egoStyles,holdsOn,holdStamp,detect,compare,showCapture,expose,canDetect,imgDelta,
  createBelief,addBelief,holds,claimConf,hopConf,claim,spread,trace,threads,mutationChance,
  lifeCheck,advanceDomain,reverse,defend,pressure,ruined,depart,dayTick,catchUp,autoSpread,hopCheck,CONSOLE_RE,
  setContactStatus,playerWrote,wroteSince,expectsAnswer,followupFits,pledgeIn,notePledge,keptPledge,pledgesOf,pledgeStep,lateOf,lateSettle,earnEgo,portrait,buildView,buildCtx,applyOps,deriveMood,planOf,lineFeatures,cleanMem,endedToday,NEEDS,PLAN,STANDING,circleMates,warnOne,agendaMotive,
  cause,takeStrike,strikeGuard,rudeAct,LEG,EAR,readBoast,boast,legendPass,legendCompare,legendView,legendLine,legendAbout,inflate,sameValue,impressionable,holdsBoasts}=K;
const api={TH,CATALOG,GRAPH,NPCS,SIDE_IDS,DOMAIN_LIST,DOMAIN_FINAL,DEFENCES,
  rng,roll,ensure,migrate,emptyWorld,paramsOf,neighbours,adjacent,stageOf,maxStage,
  registerCapture,frameOf,egoStyles,holdsOn,holdStamp,detect,compare,showCapture,expose,canDetect,imgDelta,
  createBelief,addBelief,holds,claimConf,hopConf,claim,spread,trace,threads,mutationChance,
  lifeCheck,advanceDomain,reverse,defend,pressure,ruined,depart,dayTick,catchUp,autoSpread,hopCheck,CONSOLE_RE,
  setContactStatus,playerWrote,wroteSince,expectsAnswer,followupFits,pledgeIn,notePledge,keptPledge,pledgesOf,pledgeStep,lateOf,lateSettle,earnEgo,portrait,buildView,buildCtx,applyOps,deriveMood,planOf,lineFeatures,cleanMem,endedToday,NEEDS,PLAN,STANDING,circleMates,warnOne,agendaMotive,
  cause,takeStrike,strikeGuard,rudeAct,LEG,EAR,readBoast,boast,legendPass,legendCompare,legendView,legendLine,legendAbout,inflate,sameValue,impressionable,holdsBoasts};
// A v4 save that state.js has just loaded becomes v5 here.
if(state&&typeof state==='object')migrate(state);
return api;
})(WORLD_KIT);
