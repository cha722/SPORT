(function(g){
'use strict';
const SPORTS=[{id:'football',name:'Football',unit:'Buts',color:'#009459',number:1},{id:'basketball',name:'Basketball',unit:'Points',color:'#f15b2b',number:2},{id:'tennis',name:'Tennis de table',unit:'Points',color:'#007bb6',number:3}];
const CLASSES=['A','B','C','D'];
const COLORS={A:'#007bb6',B:'#f15b2b',C:'#009459',D:'#ffcf16'};
const PAIRS=[['A','B'],['C','D'],['A','C'],['B','D'],['A','D'],['B','C']];
const IDS=PAIRS.map((_,i)=>'m'+(i+1));
const EMAILS={admin:'admin@cpf.edu.lb',football:'jury.football@cpf.edu.lb',basketball:'jury.basketball@cpf.edu.lb',tennis:'jury.tennis@cpf.edu.lb'};
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const copy=x=>JSON.parse(JSON.stringify(x));
const timer=(duration=600)=>({duration,remaining:duration,endAt:0,status:'ready'});
function initial(){
 const sports={},epoch=Date.now();
 SPORTS.forEach(s=>{const matches={};PAIRS.forEach(([a,b],i)=>matches[IDS[i]]={a,b,...timer(),scoreA:0,scoreB:0,rev:0,epoch});sports[s.id]={matches};});
 return {version:2,epoch,config:{...timer(3600),matchDuration:600,closed:false,podiumAt:0},sports,adjustments:{A:0,B:0,C:0,D:0}};
}
function remaining(t,now){return t.status==='running'?Math.max(0,Math.min(t.duration,Math.ceil((t.endAt-now)/1000))):Math.max(0,t.remaining);}
function start(t,now){if(!['ready','paused'].includes(t.status)||remaining(t,now)<=0)return 'Chronomètre indisponible.';t.status='running';t.endAt=now+t.remaining*1000;return '';}
function pause(t,now){if(t.status!=='running')return 'Le chronomètre n’est pas en cours.';t.remaining=remaining(t,now);t.endAt=0;t.status='paused';return '';}
function setTime(t,seconds,now){if(!integer(seconds,0,10800))return 'Temps invalide.';if(t.status==='done'||t.status==='skipped')return 'Match terminé.';t.duration=Math.max(t.duration,seconds,1);t.remaining=seconds;if(t.status==='running'&&seconds>0)t.endAt=now+seconds*1000;else{t.endAt=0;if(t.status==='running'||t.status==='paused'||seconds!==t.duration)t.status='paused';}return '';}
function setDuration(t,seconds,now){if(!integer(seconds,60,10800))return 'Durée invalide.';if(['done','skipped'].includes(t.status))return 'Match terminé.';const elapsed=t.duration-remaining(t,now);t.duration=seconds;return setTime(t,t.status==='ready'?seconds:Math.max(0,seconds-elapsed),now);}
function nextId(sport){return IDS.find(id=>sport?.matches?.[id]&&!['done','skipped'].includes(sport.matches[id].status))||null;}
function finish(m,a,b){if(!integer(a,0,9999)||!integer(b,0,9999))return 'Saisissez deux scores entiers entre 0 et 9999.';m.scoreA=a;m.scoreB=b;m.status='done';m.remaining=0;m.endAt=0;return '';}
function totals(state){
 const rows=CLASSES.map(c=>({c,points:state?.adjustments?.[c]||0,played:0,bySport:Object.fromEntries(SPORTS.map(s=>[s.id,0]))}));
 if(state)SPORTS.forEach(s=>IDS.forEach(id=>{const m=state.sports?.[s.id]?.matches?.[id];if(m?.status!=='done')return;[[m.a,m.scoreA],[m.b,m.scoreB]].forEach(([c,p])=>{const x=rows.find(r=>r.c===c);if(x){x.points+=p;x.played++;x.bySport[s.id]+=p;}});}));
 rows.sort((a,b)=>b.points-a.points||a.c.localeCompare(b.c));
 return rows.map(r=>({...r,rank:1+rows.filter(x=>x.points>r.points).length}));
}
function validState(s){return !!s&&s.version===2&&!!s.config&&SPORTS.every(x=>IDS.every(id=>s.sports?.[x.id]?.matches?.[id]));}
function doneCount(s){return s?SPORTS.reduce((n,x)=>n+IDS.filter(id=>s.sports[x.id].matches[id].status==='done').length,0):0;}
function role(email){return Object.keys(EMAILS).find(k=>EMAILS[k]===email)||'';}
function fmt(n){n=Math.max(0,Math.ceil(n));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function podiumStage(at,now){const x=now-at;return x<2500?0:x<5500?1:x<8500?2:3;}
const SPORT_CODES={football:'F',basketball:'B',tennis:'T'};
function playerId(sid,cl,n){return SPORT_CODES[sid]&&CLASSES.includes(cl)&&integer(n,1,6)?'P-4'+cl+'-'+SPORT_CODES[sid]+'-'+String(n).padStart(2,'0'):null;}
function parsePlayerId(raw){const x=String(raw||'').trim().toUpperCase().match(/^P-4([ABCD])-([FBT])-(0[1-6])$/);if(!x)return null;return {id:x[0],sid:Object.keys(SPORT_CODES).find(k=>SPORT_CODES[k]===x[2]),cl:x[1],number:Number(x[3])};}
g.CPFModel={playerId,parsePlayerId,SPORTS,CLASSES,COLORS,PAIRS,IDS,EMAILS,integer,copy,timer,initial,remaining,start,pause,setTime,setDuration,nextId,finish,totals,validState,doneCount,role,fmt,podiumStage};
})(globalThis);
