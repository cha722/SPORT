'use strict';
function verify(app,html){
 new Function(app);
 const assert=(x,m)=>{if(!x)throw Error(m)};
 const take=(x,y)=>{const i=app.indexOf(x),j=app.indexOf(y,i+1);assert(i>=0&&j>i,'Missing '+x);return app.slice(i,j)};
 const prefix=app.slice(0,app.indexOf('function receive'));
 const pure=prefix+'\n'+take('function pts(','function line(')+'\n'+take('function setRemaining(s,n)','let durationDirty')+'\n'+take('function podiumRanks(s)','let podiumRenderKey')+'\n'+take('function scheduleIssue(s,id,teams)',"$('competitionMode').onchange")+'\n'+take('const scoreNumber=','function renderScoreCards');
 const checks=String.raw`
 const assert=(x,m)=>{if(!x)throw Error(m)};
 const s=blank();assert(activePlan(s).length===24&&TEAMS.length===8,'Schedule');
 for(const t of TEAMS){const ms=activePlan(s).filter(m=>m.teams.includes(t));assert(ms.length===6&&new Set(ms.map(m=>m.s)).size===6&&new Set(ms.map(m=>m.teams.find(x=>x!==t))).size===6,'Balanced rotation '+t);}
 const m=defaultById['0-0'];assert(!recordResult(s,m,'4A-01',1),'Win');
 assert(pts(s.matches[m.id],'4A-01')===100&&pts(s.matches[m.id],'4B-01')===25,'Scoring');
 assert(!!recordResult(s,m,'draw',2),'Duplicate');
 s.mode='scan';s.absent['4B-01']=true;
 const other=freeMatch(s,1,['4A-01','4B-02']);assert(!recordResult(s,other,'draw',2),'Flexible QR pairing');
 assert(pts(s.matches[other.id],'4B-02')===50,'Draw');
 assert(!!recordResult(s,freeMatch(s,1,['4A-01','4C-01']),'draw',3),'Duplicate per station');
 assert(!!recordResult(s,freeMatch(s,2,['4B-01','4D-01']),'draw',3),'Absent team');
 assert(!!scheduleIssue(s,'0-0',['4A-02','4C-02']),'Completed match immutable');
 const n=normalize(JSON.parse(JSON.stringify({...s,revision:4,epoch:3})));
 assert(n.epoch===3&&n.revision===4&&n.matches[other.id].teams.includes('4B-02'),'Persistence');
 assert(!changeDuration(n,3600)&&n.remaining===3600,'Duration');
 assert(!setRemaining(n,3000)&&round(n)===1,'Rotation');
 n.phase='finished';n.podium={at:10000,signature:podiumSignature(n)};
 assert(normalize(n).podium!==null,'Podium');
 assert([10000,12500,16500,20500].every((t,i)=>podiumStage(n.podium,t)===i),'Reveal order');
 n.scoring.win=200;assert(!normalize(n).podium,'Stale podium');
 const r=[{p:100},{p:100},{p:50},{p:25}];assert(scoreRank(r,r[0],true).tag==='À égalité'&&scoreRank(r,r[2],true).rank===3,'Ties');
 const e={dataset:{},textContent:'',isConnected:true};scoreCount(e,100,false);scoreCount(e,225,true);assert(e.dataset.shown==='225','Score count');
 assert(qrBits.length===8,'QR count');
 return 'PASS: schedule, win/draw, free mode, absent teams, duplicates, clock, revisions, podium and animated score';
 `;
 let stamp=0;
 return new Function('document','location','URLSearchParams','window',pure+'\n'+checks)({getElementById:()=>null},{search:''},class{get(){return null}},{requestAnimationFrame:fn=>fn(stamp+=350)});
}
if(typeof require==='function'&&typeof module!=='undefined'&&require.main===module){
 const fs=require('node:fs'),path=require('node:path');
 const root=path.join(__dirname,'..');
 console.log(verify(fs.readFileSync(path.join(root,'app.js'),'utf8'),fs.readFileSync(path.join(root,'index.html'),'utf8')));
}
