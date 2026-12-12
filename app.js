'use strict';
const M=window.CPFModel;
const $=id=>document.getElementById(id);
const path='cpfSportsV2';
const sport=id=>M.SPORTS.find(s=>s.id===id);
const className=c=>'4e '+c;
const team=(c,id)=>c+sport(id).number;
const f=M.fmt;
let db,auth,root,state=null,loaded=false,connected=false,offset=0,role='',view='public',loginMode='jury',busy=false,error='',lastState=null,podiumKey='',scoreKeys={},draftKey='',adminEdit=null,adminDraft=null;
let messageTimer,celebrationTimer,confettiToken=0,queue=[],celebrating=false,jurySignature='';
let adminPage='home',adminSport='football',adminRenderKey='',adminContext='',adminTimeTarget='global';
let podiumPreviewAt=0,podiumPreviewState=null,podiumDismissedAt=0,podiumDismissedEpoch=0;
const now=()=>Date.now()+offset;
const canWrite=()=>connected&&loaded&&!busy&&!!role;
const attr=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status=m=>!m?'En attente':m.status==='done'?'Terminé':m.status==='skipped'?'Annulé':m.status!=='ready'&&M.remaining(m,now())===0?'Temps écoulé':m.status==='running'?'En cours':m.status==='paused'?'En pause':'À jouer';
const input=(id,label,value,min=0,max=9999)=>'<label>'+label+'<input id="'+id+'" type="number" inputmode="numeric" min="'+min+'" max="'+max+'" step="1" value="'+attr(value)+'"></label>';
const scoreField=(id,label,value)=>'<div class="scoreControl">'+input(id,label,value)+'<div class="scoreButtons"><button type="button" class="outline" data-action="score:'+id+':-1" aria-label="Retirer un point">−</button><button type="button" data-action="score:'+id+':1" aria-label="Ajouter un point">+</button></div></div>';
const buttons=(action,label,cls='')=>'<button type="button" data-action="'+action+'" class="'+cls+'">'+label+'</button>';
const option=(v,l,selected)=>'<option value="'+v+'" '+(v===selected?'selected':'')+'>'+l+'</option>';
const selectClass=(id,value)=>'<div class="classChoices" role="group" aria-label="Choisir une classe"><input type="hidden" id="'+id+'" value="'+value+'">'+M.CLASSES.map(c=>'<label class="classChoice" style="--choice:'+M.COLORS[c]+'"><input type="radio" name="choice-'+id+'" data-class-target="'+id+'" value="'+c+'" '+(c===value?'checked':'')+'><span>'+className(c)+'</span></label>').join('')+'</div>';
const number=id=>{const x=$(id);return x&&x.value.trim()!==''?Number(x.value):NaN;};
function notify(text,bad=false){clearTimeout(messageTimer);$('message').textContent=text;$('message').className=bad?'bad':'good';$('message').hidden=false;messageTimer=setTimeout(()=>$('message').hidden=true,6500);}
function setView(v){
 stopPlayerScan();podiumPreviewAt=0;podiumPreviewState=null;view=v;document.body.dataset.view=v;window.scrollTo(0,0);['public','jury','admin','login'].forEach(k=>$(k).hidden=k!==v);
 if(v!=='public'){document.body.classList.remove('tbi');$('exitTbi').hidden=true;}
 $('logout').hidden=!role;
 if(v==='jury'){draftKey='';jurySignature='';renderJury();}
 if(v==='admin'){adminPage='home';adminSport='football';adminTimeTarget='global';adminRenderKey='';adminContext='';adminEdit=null;adminDraft={};renderAdmin();}
 renderPublic();tick();
}
function openLogin(mode){loginMode=mode;if(mode==='admin'&&role==='admin'){setView('admin');return;}if(mode==='jury'&&sport(role)){setView('jury');return;}
 $('loginTitle').textContent=mode==='admin'?'Administration':'Accès jury';
 $('loginText').textContent=mode==='admin'?'Accès réservé à l’organisateur.':'Sélectionnez votre sport, puis connectez-vous.';
 $('roleLabel').hidden=mode==='admin';$('loginError').hidden=true;$('password').value='';$('password').type='password';$('togglePassword').textContent='Afficher';$('togglePassword').setAttribute('aria-pressed','false');setView('login');}
$('togglePassword').onclick=()=>{const p=$('password'),show=p.type==='password';p.type=show?'text':'password';$('togglePassword').textContent=show?'Masquer':'Afficher';$('togglePassword').setAttribute('aria-pressed',String(show));};
$('home').onclick=()=>setView('public');
$('tbi').onclick=()=>{podiumDismissedAt=0;podiumDismissedEpoch=0;setView('public');document.body.classList.add('tbi');$('exitTbi').hidden=false;window.scrollTo(0,0);document.documentElement.requestFullscreen?.().catch(()=>{});tick();};
$('exitTbi').onclick=()=>{if(state?.config.podiumAt){podiumDismissedAt=state.config.podiumAt;podiumDismissedEpoch=state.epoch;}document.body.classList.remove('tbi');$('exitTbi').hidden=true;document.exitFullscreen?.().catch(()=>{});tick();};
$('juryNav').onclick=()=>openLogin('jury');$('adminNav').onclick=()=>openLogin('admin');
$('logout').onclick=async()=>{try{await auth.signOut();setView('public');}catch(e){console.warn('Sign out',e);notify('Déconnexion impossible. Réessayez.',true);}};

function loginError(text){$('loginError').textContent=text;$('loginError').hidden=false;}
$('loginForm').addEventListener('input',()=>$('loginError').hidden=true);
$('loginForm').onsubmit=async e=>{
 e.preventDefault();$('loginError').hidden=true;
 if(!auth)return loginError('Le service est indisponible. Réessayez dans un instant.');
 const target=loginMode==='admin'?'admin':document.querySelector('input[name="loginSport"]:checked')?.value;
 if(!target||!M.EMAILS[target])return loginError('Choisissez votre activité.');
 const pass=$('password').value;$('loginButton').disabled=true;$('loginButton').textContent='Connexion…';
 try{
  if(auth.currentUser)await auth.signOut();
  await auth.signInWithEmailAndPassword(M.EMAILS[target],pass);role=target;watchPlayers();$('password').value='';setView(target==='admin'?'admin':'jury');
 }catch(e){
  console.warn('Sign in',e.code);
  const code=e.code||'';
  loginError(code==='auth/network-request-failed'?'Connexion impossible. Vérifiez votre accès à Internet.':code==='auth/too-many-requests'?'Trop de tentatives. Réessayez dans quelques minutes.':code==='auth/user-disabled'?'Cet accès est désactivé. Contactez l’organisateur.':['auth/invalid-credential','auth/invalid-login-credentials','auth/wrong-password','auth/user-not-found','auth/invalid-email'].includes(code)?'Mot de passe incorrect. Vérifiez votre activité et réessayez.':'Connexion impossible. Contactez l’organisateur si le problème persiste.');
  $('password').focus();
 }finally{$('loginButton').disabled=false;$('loginButton').textContent='Se connecter';}
};
function connection(){const el=$('connection');el.textContent=error?'Le service est momentanément indisponible. Réessayez.':!loaded?'Connexion en cours…':!connected?'Hors ligne - consultation uniquement':!state?'Le championnat n’a pas encore commencé.':'Connecté';el.className='connection '+(error||!connected?'warning':'');}
function receive(raw){
 const prev=state;state=M.validState(raw)?raw:null;loaded=true;error='';if(!state){jurySignature='';adminRenderKey='';}connection();
 if(prev&&state&&prev.epoch===state.epoch){
  for(const s of M.SPORTS)for(const id of M.IDS){
   const a=prev.sports[s.id].matches[id],b=state.sports[s.id].matches[id];
   if(a.status!=='done'&&b.status==='done'&&(b.scoreA>0||b.scoreB>0))enqueue({s:s.id,m:b});
  }
 }else{queue=[];}
 renderPublic();if(view==='jury')renderJury();if(view==='admin')renderAdmin();tick();
}
async function transact(ref,change,allowEmpty=false){
 if(!canWrite()){notify('Connexion et autorisation nécessaires.',true);return false;}
 busy=true;refreshDisabled();let reason='',applied=false;
 try{
  await ref.once('value');
 const res=await ref.transaction(raw=>{
   applied=false;reason='';
   if(!raw&&!allowEmpty){reason='Données indisponibles. Réessayez.';return;}
   const next=raw?M.copy(raw):null;
   const result=change(next);
   if(typeof result==='string'){reason=result;return;}
   if(!result){reason='Opération impossible.';return;}
   applied=true;return result;
  },undefined,false);
  if(!res.committed||!applied){notify(reason||'Modification non confirmée.',true);return false;}
  notify('Enregistré');return true;
 }catch(e){console.warn('Save rejected',e);notify(String(e.code).toLowerCase().includes('permission')?'Vous n’avez pas l’autorisation de modifier ces informations.':'Enregistrement impossible. Vérifiez votre connexion et réessayez.',true);return false;}
 finally{busy=false;refreshDisabled();}
}
function adminChange(fn){
 if(role!=='admin')return Promise.resolve(false);
 const epoch=state?.epoch;
 return transact(root,s=>{if(!M.validState(s)||s.epoch!==epoch)return 'La compétition a changé. Rechargez la page.';const err=fn(s);return err||s;});
}
function juryChange(id,fn){
 const sid=role,epoch=state?.epoch,m=state?.sports[sid]?.matches[id];
 if(!sport(sid)||!m||state.config.closed||M.nextId(state.sports[sid])!==id)return Promise.resolve(false);
 return transact(root.child('sports/'+sid+'/matches/'+id),v=>{
  if(!v||v.a!==m.a||v.b!==m.b||v.rev!==m.rev||v.epoch!==epoch||state?.epoch!==epoch)return 'Le match a été modifié. Vérifiez les nouvelles informations.';
  const err=fn(v);if(err)return err;v.rev++;return v;
 });
}
function renderPublic(){
 const rows=M.totals(state),played=M.doneCount(state)>0||M.CLASSES.some(c=>state?.adjustments?.[c]);
 const rootEl=$('ranks');
 rows.forEach((r,i)=>{
  let el=rootEl.querySelector('[data-class="'+r.c+'"]');
  if(!el){el=document.createElement('article');el.dataset.class=r.c;el.className='rankCard';el.innerHTML='<div class="rankHead"><b class="place"></b><h3></h3><span class="rankStatus"></span></div><div class="rankScore"><strong></strong><span>POINTS</span></div><div class="sportSplit"></div>';rootEl.append(el);}
  el.style.setProperty('--accent',M.COLORS[r.c]);el.querySelector('.place').textContent=played?r.rank:'-';el.querySelector('h3').textContent=className(r.c);
  const tied=rows.filter(x=>x.points===r.points).length>1;
  el.querySelector('.rankStatus').textContent=played&&!tied&&r.rank===1?'En tête':'';
  const n=el.querySelector('.rankScore strong'),target=r.points,old=Number(n.dataset.value);
  if(n.dataset.value!==String(target)){n.dataset.value=String(target);const token=(n.anim||0)+1;n.anim=token;
   if(state&&Number.isFinite(old)&&old!==target&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){let first;const step=t=>{if(n.anim!==token)return;first??=t;const p=Math.min(1,(t-first)/550);n.textContent=Math.round(old+(target-old)*p).toLocaleString('fr-FR');if(p<1)requestAnimationFrame(step);};requestAnimationFrame(step);}
   else n.textContent=state?target.toLocaleString('fr-FR'):'-';}
  else if(!state)n.textContent='-';else if(n.textContent==='-')n.textContent=target;
  el.querySelector('.sportSplit').innerHTML=M.SPORTS.map(s=>'<span><i style="background:'+s.color+'"></i>'+s.name+' <b>'+r.bySport[s.id]+'</b></span>').join('');
  if(rootEl.children[i]!==el)rootEl.insertBefore(el,rootEl.children[i]||null);
 });
 $('progress').textContent=M.doneCount(state)+' / 18 matchs validés';
 $('sportBoards').innerHTML=M.SPORTS.map(s=>{const ss=state?.sports[s.id],id=M.nextId(ss),m=ss?.matches[id],next=id?M.IDS.slice(M.IDS.indexOf(id)+1).find(k=>!['done','skipped'].includes(ss.matches[k].status)):null;
 return '<article class="sportCard" style="--accent:'+s.color+'"><h3>'+s.name+'</h3><div class="sportMatch">'+(m?team(m.a,s.id)+' <small>contre</small> '+team(m.b,s.id):state?'Tous les matchs terminés':'En attente')+'</div><strong class="sportClock" data-clock="'+s.id+'">'+(m?f(M.remaining(m,now())):'-')+'</strong><p data-status="'+s.id+'">'+status(m)+'</p><small>'+(next?'Ensuite : '+team(ss.matches[next].a,s.id)+' - '+team(ss.matches[next].b,s.id):'')+'</small></article>';}).join('');
}

function readScoreDraft(key){
 try{const x=JSON.parse(sessionStorage.getItem('cpf-jury:'+key)||'null');if(x&&M.integer(x.a,0,9999)&&M.integer(x.b,0,9999))return x;}catch(e){}
 return {a:0,b:0};
}
function saveScoreDraft(){
 if(view!=='jury'||!draftKey||!$('scoreA')||!$('scoreB'))return;
 const a=number('scoreA'),b=number('scoreB');
 if(M.integer(a,0,9999)&&M.integer(b,0,9999)){try{sessionStorage.setItem('cpf-jury:'+draftKey,JSON.stringify({a,b}));}catch(e){}}
}
function forgetScoreDraft(key){try{sessionStorage.removeItem('cpf-jury:'+key);}catch(e){}}
function mobileScoreField(id,cl,sid,value){
 return '<div class="scoreControl" style="--team:'+M.COLORS[cl]+'"><div class="scoreTeam"><b>'+className(cl)+'</b><small>Équipe '+team(cl,sid)+'</small></div><input id="'+id+'" aria-label="Score '+className(cl)+'" type="number" inputmode="numeric" min="0" max="9999" step="1" value="'+attr(value)+'"><div class="scoreButtons"><button type="button" class="outline" data-action="score:'+id+':-1" aria-label="Retirer un point">−</button><button type="button" data-action="score:'+id+':1" aria-label="Ajouter un point">+</button></div>'+(sid==='basketball'?'<div class="basketQuick"><button type="button" class="outline" data-action="score:'+id+':2">+2</button><button type="button" class="outline" data-action="score:'+id+':3">+3</button></div>':'')+'</div>';
}
function updateDurationChoice(){const el=$('juryMinutes');if(!el)return;const n=Number(el.value),m=state?.sports[role]?.matches[M.nextId(state?.sports[role])],exact=el.dataset.edited!=='yes'&&m?m.duration:null;if($('juryDurationLabel'))$('juryDurationLabel').textContent=exact!==null&&exact%60?f(exact):M.integer(n,1,180)?n+' min':'-';document.querySelectorAll('[data-action^="jury-duration:"]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.action.split(':')[1])===n)));}

let players={},playerLoaded={},playerListeners=[],watchedRole='',playerClass='A',playerDraft={},scanToken=0,scanStream=null,scanFrame=0,scanContext='',checking=false;
const playersRef=sid=>db.ref('cpfPlayersV1/'+sid);
function stopPlayerScan(){
 scanToken++;if(scanFrame)cancelAnimationFrame(scanFrame);scanFrame=0;
 if(scanStream){scanStream.getTracks().forEach(t=>t.stop());scanStream=null;}
 if($('playerVideo'))$('playerVideo').srcObject=null;
 if($('playerScanner'))$('playerScanner').hidden=true;
 scanContext='';
}
function watchPlayers(){
 if(!db||watchedRole===role)return;
 stopPlayerScan();playerListeners.forEach(({ref,fn})=>ref.off('value',fn));playerListeners=[];players={};playerLoaded={};playerDraft={};watchedRole=role;
 const access=role==='admin'?M.SPORTS.map(s=>s.id):sport(role)?[role]:[];
 for(const sid of access){
  const ref=playersRef(sid),owner=role;
  const fn=snap=>{if(role!==owner)return;players[sid]=snap.val()||{};playerLoaded[sid]=true;if(view==='admin'&&adminPage==='players'&&adminSport===sid){adminRenderKey='';renderAdmin();}if(view==='jury'&&role===sid)renderAttendance();};
  ref.on('value',fn,e=>{if(role!==owner)return;console.warn('Players access',e.code);playerLoaded[sid]=false;if(view==='admin'&&adminPage==='players'){adminRenderKey='';renderAdmin();}if(view==='jury')renderAttendance();});playerListeners.push({ref,fn});
 }
}
function playerName(sid,id){const n=players[sid]?.names?.[id];return typeof n==='string'?n:'';}
function playerKey(){return adminSport+'|'+playerClass;}
function playerIds(sid,cl){return Array.from({length:6},(_,i)=>M.playerId(sid,cl,i+1));}
function playerPanel(){
 const sid=adminSport,cl=playerClass,key=playerKey(),ids=playerIds(sid,cl);
 const count=M.CLASSES.flatMap(c=>playerIds(sid,c)).filter(id=>playerName(sid,id)).length;
 const tabs='<div class="playerClassTabs">'+M.CLASSES.map(c=>'<button data-action="player-class:'+c+'" class="'+(cl===c?'active':'outline')+'" style="--classColor:'+M.COLORS[c]+'">'+className(c)+'</button>').join('')+'</div>';
 const form=playerLoaded[sid]?'<div class="playerRows">'+ids.map((id,i)=>'<label class="playerRow"><div><strong>Carte '+String(i+1).padStart(2,'0')+'</strong><small>'+id+'</small></div><input type="text" maxlength="100" autocomplete="off" placeholder="Nom et prénom" data-player-id="'+id+'" value="'+attr(playerDraft[key]?.[id]??playerName(sid,id))+'"></label>').join('')+'</div>'+buttons('players-save','Enregistrer les joueurs','full')+'<p class="muted">Laissez une case vide si la carte n’est pas utilisée.</p>':'<p class="muted">Liste indisponible. Vérifiez les autorisations d’accès.</p>';
 return adminSection('Joueurs','Associez chaque carte au nom du joueur.',adminSportsNav()+'<div class="adminFieldTitle">Classe</div>'+tabs+'<div class="rosterProgress"><b>'+sport(sid).name+'</b><span>'+count+' / 24 inscrits</span></div>'+form);
}
async function savePlayers(){
 if(role!=='admin'||!playerLoaded[adminSport]||!connected||busy)return;
 const sid=adminSport,cl=playerClass,key=playerKey(),updates={};
 const fields=[...$('admin').querySelectorAll('[data-player-id]')];
 if(fields.length!==6)return;
 for(const el of fields){const p=M.parsePlayerId(el.dataset.playerId),name=el.value.trim();if(!p||p.sid!==sid||p.cl!==cl||name.length>100)return notify('Vérifiez les noms saisis.',true);if(name!==playerName(sid,p.id)){updates['names/'+p.id]=name||null;for(const mid of M.IDS)if(players[sid]?.checks?.[mid]?.[p.id]!=null)updates['checks/'+mid+'/'+p.id]=null;}}
 if(!Object.keys(updates).length){delete playerDraft[key];return notify('Aucun changement à enregistrer.');}
 busy=true;refreshDisabled();
 try{await playersRef(sid).update(updates);delete playerDraft[key];notify('Joueurs enregistrés');if(view==='admin'&&adminPage==='players'){adminRenderKey='';renderAdmin();}}
 catch(e){console.warn('Players save',e.code);notify('Enregistrement impossible. Vérifiez vos autorisations.',true);}
 finally{busy=false;refreshDisabled();}
}
function attendanceContext(){
 if(view!=='jury'||!sport(role)||!state||state.config.closed)return null;
 const id=M.nextId(state.sports[role]),m=state.sports[role].matches[id];
 return m?{sid:role,id,m,epoch:state.epoch,key:[state.epoch,role,id,m.a,m.b].join('|')}:null;
}
function isPresent(ctx,id){return players[ctx.sid]?.checks?.[ctx.id]?.[id]===ctx.epoch;}
function renderAttendance(){
 const el=$('attendancePanel'),ctx=attendanceContext();
 if(scanContext&&scanContext!==ctx?.key)stopPlayerScan();
 if(!el||!ctx)return;
 const open=!!$('attendanceDetails')?.open,manual=$('playerCode')?.value||'';
 const ids=[ctx.m.a,ctx.m.b].flatMap(cl=>playerIds(ctx.sid,cl)).filter(id=>playerName(ctx.sid,id)),count=ids.filter(id=>isPresent(ctx,id)).length;
 const body=!playerLoaded[ctx.sid]?'<p class="muted">Liste indisponible. Vous pouvez toujours saisir le score.</p>':buttons('players-scan','Scanner une carte','outline scanStart')+'<div class="manualCode"><input id="playerCode" autocomplete="off" autocapitalize="characters" placeholder="Code de la carte" aria-label="Code de la carte" value="'+attr(manual)+'">'+buttons('players-manual','Vérifier','outline')+'</div><div class="presenceList">'+[ctx.m.a,ctx.m.b].map(cl=>'<div><h4>'+className(cl)+'</h4>'+ids.filter(id=>M.parsePlayerId(id).cl===cl).map(id=>'<div class="presenceRow"><span>'+attr(playerName(ctx.sid,id))+'<small>'+id+'</small></span><button class="outline '+(isPresent(ctx,id)?'presentMark':'')+'" data-action="players-toggle:'+id+'">'+(isPresent(ctx,id)?'Présent ✓':'À vérifier')+'</button></div>').join('')+'</div>').join('')+'</div>';
 el.innerHTML='<details id="attendanceDetails" '+(open?'open':'')+'><summary><span>Présences des joueurs</span><b>'+count+' / '+ids.length+'</b></summary><p class="muted">Facultatif : vérifiez les cartes avant le match.</p>'+body+'</details>';
 refreshDisabled();
}
async function markPlayer(raw,toggle=false){
 const ctx=attendanceContext(),p=M.parsePlayerId(raw);
 if(checking||!ctx||!connected||!playerLoaded[ctx.sid])return notify('Vérification indisponible.',true);
 if(!p)return notify('Carte non reconnue.',true);
 if(p.sid!==ctx.sid)return notify('Cette carte appartient à une autre activité.',true);
 if(![ctx.m.a,ctx.m.b].includes(p.cl))return notify('Ce joueur ne participe pas à ce match.',true);
 const name=playerName(ctx.sid,p.id);if(!name)return notify('Cette carte n’est pas encore attribuée.',true);
 const prior=isPresent(ctx,p.id);if(prior&&!toggle)return notify(name+' : déjà vérifié.');if(attendanceContext()?.key!==ctx.key)return notify('Le match a changé.',true);
 checking=true;
 try{await playersRef(ctx.sid).child('checks/'+ctx.id+'/'+p.id).set(prior?null:ctx.epoch);notify(name+(prior?' : présence annulée.':' : présence validée.'));}
 catch(e){console.warn('Attendance',e.code);notify('Impossible de valider cette présence.',true);}
 finally{checking=false;}
}
async function openPlayerScan(){
 const ctx=attendanceContext();if(!ctx||!connected||!playerLoaded[ctx.sid])return;
 stopPlayerScan();scanContext=ctx.key;const token=scanToken,d=$('playerScanner'),v=$('playerVideo'),info=$('scanInfo');d.hidden=false;info.textContent='Autorisez la caméra.';
 if(!navigator.mediaDevices?.getUserMedia){info.textContent='Caméra indisponible. Saisissez le code manuellement.';return;}
 try{
  const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
  if(token!==scanToken){stream.getTracks().forEach(t=>t.stop());return;}
  scanStream=stream;v.srcObject=stream;await v.play();if(token!==scanToken)return;
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{willReadFrequently:true});if(!g)throw Error('camera');
  info.textContent='Placez le QR code face à la caméra.';
  let last=0;
  const loop=t=>{if(token!==scanToken)return;if(attendanceContext()?.key!==ctx.key){stopPlayerScan();return;}
   if(t-last>=140&&v.readyState>=2){last=t;try{const w=Math.min(640,v.videoWidth),height=Math.round(v.videoHeight*w/v.videoWidth);if(w&&height){if(canvas.width!==w||canvas.height!==height){canvas.width=w;canvas.height=height;}g.drawImage(v,0,0,w,height);const img=g.getImageData(0,0,w,height),hit=window.jsQR?.(img.data,w,height,{inversionAttempts:'attemptBoth'});if(hit?.data){stopPlayerScan();markPlayer(hit.data);return;}}}catch(e){stopPlayerScan();notify('Lecture impossible. Saisissez le code.',true);return;}}
   scanFrame=requestAnimationFrame(loop);
  };
  scanFrame=requestAnimationFrame(loop);
 }catch(e){if(token===scanToken){if(scanStream)scanStream.getTracks().forEach(t=>t.stop());scanStream=null;info.textContent='Caméra inaccessible. Saisissez le code manuellement.';}}
}
$('admin').addEventListener('input',e=>{const id=e.target.dataset.playerId;if(id&&adminPage==='players'){const key=playerKey();playerDraft[key]??={};playerDraft[key][id]=e.target.value;}});
$('scanClose').onclick=stopPlayerScan;
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlayerScan();});

function renderJury(){
 const el=$('jury'),s=sport(role);if(!s){setView('public');return;}
 if(!state){el.innerHTML='<div class="card"><h1>'+s.name+'</h1><p>En attente de la préparation du championnat.</p></div>';return;}
 const ss=state.sports[s.id],id=M.nextId(ss),m=ss.matches[id],key=state.epoch+'|'+s.id+'|'+id+'|'+m?.a+'|'+m?.b;
 const signature=JSON.stringify([state.epoch,state.config.closed,ss]);if(signature===jurySignature)return;jurySignature=signature;
 const same=draftKey===key&&$('scoreA'),cached=readScoreDraft(key),focused=document.activeElement?.id,attendanceOpen=!!$('attendanceDetails')?.open;
 const draftA=same?$('scoreA').value:cached.a,draftB=same?$('scoreB').value:cached.b;
 const edited=!!(same&&$('juryMinutes')?.dataset.edited==='yes');
 const duration=edited?$('juryMinutes').value:m?Math.max(1,Math.round(m.duration/60)):10;
 const durationOpen=!!(same&&$('juryDuration')?.open),planningOpen=!!($('juryPlanning')?.open);
 const changed=draftKey!==key;
 if(draftKey&&changed)forgetScoreDraft(draftKey);
 draftKey=key;
 const next=id?M.IDS.slice(M.IDS.indexOf(id)+1).find(k=>!['done','skipped'].includes(ss.matches[k].status)):null;
 const header='<div class="juryTitle"><div><p class="eyebrow">JURY</p><h1>'+s.name+'</h1></div><span class="globalMini">Temps général <b data-global>--:--</b></span></div>';
 let body='';
 if(state.config.closed)body='<div class="card"><h2>Compétition clôturée</h2></div>';
 else if(!m)body='<div class="card"><h2>Tous les matchs sont terminés.</h2></div>';
 else{
  const live=m.status!=='ready';
  body='<div class="card juryMatch" data-match-status="'+m.status+'"><div class="juryMatchHeader"><strong>Match '+(M.IDS.indexOf(id)+1)+' / 6</strong><span id="juryStatus">'+status(m)+'</span></div>'+
  '<div class="juryClockBar"><div class="juryClockReadout"><small>Temps du match</small><strong id="juryClock">'+f(M.remaining(m,now()))+'</strong></div>'+
  (m.status==='ready'?buttons('jury-start','Démarrer le match','juryStart'):m.status==='running'?buttons('jury-pause','Pause','outline juryStart'):buttons('jury-resume','Reprendre','juryStart'))+'</div>'+
  (m.status==='ready'?'<details id="juryDuration" class="juryDuration" '+(durationOpen?'open':'')+'><summary>Durée : <b id="juryDurationLabel">'+attr(duration)+' min</b> <span>Modifier</span></summary><div class="juryPresets">'+[5,8,10,12].map(n=>'<button type="button" class="outline" data-action="jury-duration:'+n+'" aria-pressed="'+(Number(duration)===n)+'">'+n+' min</button>').join('')+'</div>'+input('juryMinutes','Autre durée (minutes)',duration,1,180)+'</details>':'')+
  '<div class="scoreInputs juryScores">'+mobileScoreField('scoreA',m.a,s.id,draftA)+mobileScoreField('scoreB',m.b,s.id,draftB)+'</div>'+
  '<p class="juryHint" id="juryHint">'+(live?'Touchez + ou - pour noter les points.':'Démarrez le match pour saisir les points.')+'</p>'+
  '<div class="juryValidate">'+buttons('jury-finish','Valider le score','full')+'<small id="jurySaveHint">Le prochain match s’affiche après validation.</small></div></div>';
 }
 el.innerHTML=header+body+(m&&!state.config.closed?'<div id="attendancePanel" class="card attendanceCard"></div>':'')+'<div class="card nextCard"><div><p class="eyebrow">PROCHAIN MATCH</p><strong>'+(next?team(ss.matches[next].a,s.id)+' - '+team(ss.matches[next].b,s.id):'Aucun autre match')+'</strong></div><span>'+(next?(M.IDS.indexOf(next)+1)+' / 6':'')+'</span></div>'+
 '<details id="juryPlanning" class="card" '+(planningOpen?'open':'')+'><summary>Voir le planning complet</summary><div class="matchList">'+M.IDS.map((k,i)=>{const x=ss.matches[k];return '<div><span>'+ (i+1)+'. '+team(x.a,s.id)+' - '+team(x.b,s.id)+'</span><b>'+(x.status==='done'?x.scoreA+' - '+x.scoreB:status(x))+'</b></div>';}).join('')+'</div></details>';
 if(focused&&same&&$(focused))$(focused).focus({preventScroll:true});
 if($('juryMinutes')){if(edited)$('juryMinutes').dataset.edited='yes';$('juryMinutes').oninput=()=>{ $('juryMinutes').dataset.edited='yes';updateDurationChoice();};updateDurationChoice();}
 if(changed&&view==='jury'){stopPlayerScan();window.scrollTo(0,0);}renderAttendance();if(!changed&&attendanceOpen&&$('attendanceDetails'))$('attendanceDetails').open=true;
 refreshDisabled();
}
$('jury').addEventListener('input',e=>{if(['scoreA','scoreB'].includes(e.target.id))saveScoreDraft();});

const ADMIN_PAGES=[['home','Accueil'],['time','Chronos'],['matches','Matchs'],['points','Points'],['players','Joueurs'],['podium','Podium'],['settings','Réglages']];
function adminNav(page=adminPage){
 return '<nav class="adminTabs" aria-label="Administration">'+ADMIN_PAGES.map(([id,label])=>'<button type="button" data-action="page:'+id+'" class="'+(page===id?'active':'outline')+'" '+(page===id?'aria-current="page"':'')+'>'+label+'</button>').join('')+'</nav>';
}
function adminSportsNav(){
 return '<div class="adminSportTabs" aria-label="Activité">'+M.SPORTS.map(s=>'<button type="button" data-action="sport:'+s.id+'" style="--sport:'+s.color+'" class="'+(adminSport===s.id?'active':'outline')+'" '+(adminSport===s.id?'aria-current="true"':'')+'>'+s.name+'</button>').join('')+'</div>';
}
function adminTimerReadout(prefix,t){
 return '<div class="adminTimerReadout"><div><strong data-timer="'+prefix+'">'+f(M.remaining(t,now()))+'</strong><span data-timer-status="'+prefix+'">'+status(t)+'</span></div></div>';
}
function timerControls(prefix,t){
 const running=t.status==='running',expired=M.remaining(t,now())===0;
 return adminTimerReadout(prefix,t)+'<div class="adminTimerStart">'+buttons(prefix+(running?'-pause':'-start'),running?'Mettre en pause':t.status==='paused'?'Reprendre':'Démarrer',running?'outline':'')+'</div>'+
 '<div class="adminFieldTitle">Ajuster le temps restant</div><div class="adminTimeDeltas">'+[-2,-1,1,2].map(n=>buttons(prefix+'-delta:'+n,(n>0?'+':'')+n+' min','outline')).join('')+'</div>'+
 '<div class="adminFields adminExactTime">'+input(prefix+'-minutes','Minutes',Math.floor(M.remaining(t,now())/60),0,180)+input(prefix+'-seconds','Secondes',M.remaining(t,now())%60,0,59)+buttons(prefix+'-set','Appliquer')+'</div>';
}
function adminSection(title,subtitle,content){
 return '<div class="card adminSection"><div class="adminSectionHeader"><h2>'+title+'</h2>'+(subtitle?'<p class="muted">'+subtitle+'</p>':'')+'</div>'+content+'</div>';
}
function adminPageContent(s){
 const c=s.config,x=sport(adminSport),ss=s.sports[x.id],id=M.nextId(ss),m=ss.matches[id];
 if(adminPage==='players')return playerPanel();
 if(adminPage==='home'){
  const completed=M.doneCount(s),cancelled=M.SPORTS.reduce((n,x)=>n+M.IDS.filter(id=>s.sports[x.id].matches[id].status==='skipped').length,0);
  return '<div class="adminOverview">'+adminSection('Compétition',c.closed?'Scores clôturés':'Chronomètre général',adminTimerReadout('global',c)+'<div class="adminTimerStart">'+(c.closed?buttons('reopen','Rouvrir la compétition','outline'):buttons('global-'+(c.status==='running'?'pause':'start'),c.status==='running'?'Mettre en pause':c.status==='paused'?'Reprendre':'Démarrer la compétition'))+'</div>'+buttons('page:time','Réglages des chronomètres','outline adminWide'))+
  adminSection('Avancement','18 matchs au programme','<div class="adminProgress"><strong>'+completed+'<small> / 18</small></strong><div class="adminProgressTrack"><i style="width:'+((completed+cancelled)/18*100)+'%"></i></div><p class="muted">'+completed+' validés · '+(18-completed-cancelled)+' à jouer'+(cancelled?' · '+cancelled+' annulés':'')+'</p></div>'+buttons('page:matches','Gérer les matchs','outline adminWide'))+'</div>'+
  '<h2 class="adminSubheading">Activités</h2><div class="adminActivityGrid">'+M.SPORTS.map(q=>{const qs=s.sports[q.id],mid=M.nextId(qs),v=qs.matches[mid],done=M.IDS.filter(k=>qs.matches[k].status==='done').length;return '<article class="card adminActivity" style="--sport:'+q.color+'"><h3>'+q.name+'</h3><p class="muted">'+done+' / 6 matchs validés</p><strong class="adminActivityClock" data-timer="'+q.id+'">'+(v?f(M.remaining(v,now())):'-')+'</strong><p>'+(v?team(v.a,q.id)+' - '+team(v.b,q.id):'Activité terminée')+'</p>'+buttons('time:'+q.id,'Gérer le chrono','outline')+'</article>';}).join('')+'</div>';
 }
 if(adminPage==='time'){
  const tabs=[{id:'global',name:'Général',color:'#007bb6'},...M.SPORTS].map(q=>'<button data-action="clock:'+q.id+'" class="'+(adminTimeTarget===q.id?'active':'outline')+'" style="--sport:'+q.color+'" aria-pressed="'+(adminTimeTarget===q.id)+'">'+q.name+'</button>').join('');
  return '<div class="adminTimePicker">'+tabs+'</div>'+(adminTimeTarget==='global'?adminSection('Chronomètre général','Temps de toute la compétition.',timerControls('global',c)):adminSection(x.name,m?'Match '+(M.IDS.indexOf(id)+1)+' : '+team(m.a,x.id)+' - '+team(m.b,x.id):'Activité terminée',m?timerControls(x.id,m):'<p class="muted">Aucun match restant.</p>'));
 }
 if(adminPage==='matches'){
  const list='<div class="adminMatchList">'+M.IDS.map((k,i)=>{const q=ss.matches[k];return '<div class="adminMatchItem"><div class="adminMatchNumber">'+(i+1)+'</div><div class="adminMatchInfo"><strong>'+team(q.a,x.id)+' - '+team(q.b,x.id)+'</strong><small>'+status(q)+'</small></div><span class="adminMatchScore">'+(q.status==='done'?q.scoreA+' - '+q.scoreB:'-')+'</span>'+buttons('edit:'+x.id+':'+k,'Modifier','outline')+'</div>';}).join('')+'</div>';
  return adminSection('Matchs et résultats','Choisissez une activité, puis le match à modifier.',adminSportsNav()+'<div id="editor" class="adminEditor" '+(adminEdit?'':'hidden')+'></div>'+list);
 }
 if(adminPage==='points'){
  return adminSection('Points des classes','Les ajustements s’ajoutent aux scores des matchs.','<div class="adminPointGrid">'+M.totals(s).map(r=>'<div style="--sport:'+M.COLORS[r.c]+'"><span>'+className(r.c)+'</span><strong>'+r.points+' pts</strong><small>Ajustement : '+(s.adjustments[r.c]>=0?'+':'')+s.adjustments[r.c]+'</small></div>').join('')+'</div><div class="adminFieldTitle">Ajouter ou retirer des points</div><div class="adminFields"><div class="classField"><span>Classe</span>'+selectClass('adjustClass','A')+'</div>'+input('adjustDelta','Points (+ ou -)',0,-9999,9999)+buttons('adjust','Appliquer')+'</div>');
 }
 if(adminPage==='podium'){
  return adminSection('Cérémonie finale',c.podiumAt?'Podium lancé sur les écrans.':'Révélez les trois premières places au moment de votre choix.','<div class="adminPodiumPreview"><span>★★<b>2</b></span><span>★★★<b>1</b></span><span>★<b>3</b></span></div><div class="podiumAdminState"><b>'+M.doneCount(s)+' / 18 matchs validés</b><span>'+(c.closed?'Scores clôturés':'Scores ouverts')+'</span></div><div class="adminActionGrid">'+buttons('podium-launch',c.podiumAt?'Rejouer le podium':'Lancer le podium','podiumAction')+buttons('podium-preview','Tester sur cet appareil','outline')+buttons('podium-hide','Masquer sur tous les écrans','outline')+buttons(c.closed?'reopen':'close',c.closed?'Rouvrir la compétition':'Clôturer les scores','outline')+'</div><p class="muted">Le test local ne clôture pas les scores. Le lancement officiel synchronise la cérémonie sur tous les écrans de classement, y compris le TBI.</p><a class="podiumScreenLink" href="?view=tbi" target="_blank" rel="noopener">Ouvrir le TBI dans un nouvel onglet ↗</a>');
 }
 return adminSection('Durées par défaut','Ces réglages restent disponibles même pendant la compétition.','<div class="adminFields">'+input('globalDuration','Durée totale (min)',c.duration/60,1,180)+buttons('global-duration','Modifier la durée')+'</div><div class="adminFields">'+input('defaultDuration','Futurs matchs (min)',c.matchDuration/60,1,180)+buttons('default-duration','Appliquer')+'</div>')+
 adminSection('Exporter les résultats','Téléchargez les scores et le classement.',buttons('export','Exporter les scores (CSV)','outline adminWide'))+
 '<details class="card adminDanger"><summary>Réinitialisation</summary><p class="muted">Efface les scores de ce championnat après deux confirmations.</p>'+buttons('reset','Réinitialiser le championnat','danger')+'</details>';
}
function renderAdmin(){
 const el=$('admin');if(role!=='admin'){setView('public');return;}
 if(!state){adminRenderKey='';el.innerHTML='<div class="card"><h1>Administration</h1><p>Préparer les 18 matchs. Les anciennes données restent conservées.</p>'+buttons('initialize','Préparer le championnat')+'</div>';refreshDisabled();return;}
 const s=state,c=s.config,ss=s.sports[adminSport],context=[s.epoch,adminPage,adminSport,adminTimeTarget,M.nextId(ss)].join('|');
 if(context!==adminContext){
  if(adminContext&&adminContext.split('|')[0]!==String(s.epoch)){adminDraft={};adminEdit=null;playerDraft={};}
  if(adminContext&&adminPage==='time'){for(const k of Object.keys(adminDraft||{}))if(k.startsWith(adminSport+'-'))delete adminDraft[k];}
  adminContext=context;
 }
 const relevant=adminPage==='players'?[players[adminSport],playerLoaded[adminSport],playerClass]:adminPage==='time'?[c,ss]:adminPage==='matches'?[ss,adminEdit,c.closed]:adminPage==='points'?[M.totals(s),s.adjustments]:adminPage==='settings'?[c.duration,c.matchDuration,c.closed]:adminPage==='podium'?[c.closed,c.podiumAt,M.totals(s),M.doneCount(s)]:[c,s.sports];
 const key=JSON.stringify([s.epoch,adminPage,adminSport,adminTimeTarget,relevant]);
 if(adminRenderKey===key&&el.querySelector('.adminTabs')){const pill=el.querySelector('.adminHeader .pill');if(pill)pill.textContent=c.closed?'Clôturé':M.doneCount(s)+' / 18 matchs';refreshDisabled();return;}
 adminRenderKey=key;
 const focused=document.activeElement?.id;
 el.innerHTML='<div class="adminHeader"><div><p class="eyebrow">CPF QR QUEST</p><h1>Administration</h1></div><span class="pill">'+(c.closed?'Clôturé':M.doneCount(s)+' / 18 matchs')+'</span></div>'+adminNav()+'<div class="adminPanel">'+adminPageContent(s)+'</div>';
 if(adminPage==='matches'&&adminEdit)renderEditor();
 if(adminDraft)Object.entries(adminDraft).forEach(([id,val])=>{if($(id))$(id).value=val;});
 document.querySelectorAll('[data-class-target]').forEach(x=>{x.checked=$(x.dataset.classTarget)?.value===x.value;});
 if(focused&&$(focused))$(focused).focus({preventScroll:true});
 refreshDisabled();
}
function renderEditor(){
 const {sid,id}=adminEdit,m=state.sports[sid].matches[id],changed=state.epoch!==adminEdit.epoch||m.rev!==adminEdit.rev;
 $('editor').innerHTML='<div class="adminEditorHead"><h3>Match '+(M.IDS.indexOf(id)+1)+' · '+sport(sid).name+'</h3>'+buttons('edit-close','Fermer','outline')+'</div>'+
 (changed?'<p class="adminConflict">Ce match a changé. Fermez et rouvrez pour actualiser les valeurs.</p>':'')+
 '<div class="adminEditGroup"><h4>Score</h4><div class="adminFields">'+input('editScoreA',className(m.a),m.scoreA)+input('editScoreB',className(m.b),m.scoreB)+buttons('edit-save','Enregistrer le score')+'</div></div>'+
 '<div class="adminEditGroup"><h4>Équipes et durée</h4><div class="adminFields"><div class="classField"><span>Équipe 1</span>'+selectClass('editA',m.a)+'</div><div class="classField"><span>Équipe 2</span>'+selectClass('editB',m.b)+'</div>'+input('editDuration','Durée (min)',Math.round(m.duration/60),1,180)+'</div>'+buttons('edit-pair','Appliquer les changements','outline adminWide')+'</div>'+
 '<div class="adminEditGroup"><h4>Autres actions</h4><div class="adminActionGrid">'+buttons('edit-reopen','Remettre à jouer','outline')+buttons('edit-skip','Annuler le match','danger')+'</div></div>';
}

function refreshDisabled(){
 document.querySelectorAll('[data-action]').forEach(b=>{const k=b.dataset.action;if(['edit-close','export','podium-preview'].includes(k)||/^(page:|sport:|time:|clock:|edit:|player-class:)/.test(k)){b.disabled=false;return;}b.disabled=!canWrite()||!state&&k!=='initialize';if(view==='admin'&&state?.config.closed&&/^(global|football|basketball|tennis)-(start|pause|delta:|set)/.test(k))b.disabled=true;});
 if(view==='jury'&&state&&sport(role)){const id=M.nextId(state.sports[role]),m=state.sports[role].matches[id],editable=!!m&&m.status!=='ready'&&!state.config.closed&&!busy;const b=document.querySelector('[data-action="jury-finish"]');if(b)b.disabled=!canWrite()||!editable;document.querySelectorAll('#jury [data-action^="score:"]').forEach(b=>b.disabled=!editable);for(const k of ['scoreA','scoreB'])if($(k))$(k).disabled=!editable;if($('jurySaveHint'))$('jurySaveHint').textContent=!connected?'Hors ligne : score conservé sur cet appareil. Reconnectez-vous pour valider.':busy?'Enregistrement en cours…':'Le prochain match s’affiche après validation.';}
}

function confirmAction(message,title='Confirmation',accept='Confirmer'){
 const d=$('confirmDialog');
 if(!d||typeof d.showModal!=='function')return Promise.resolve(window.confirm(message));
 if(d.open)return Promise.resolve(false);
 $('confirmText').textContent=message;$('confirmTitle').textContent=title;$('confirmAccept').textContent=accept;
 $('confirmAccept').classList.toggle('danger',/effacer|réinitialisation|annuler le match/i.test(message));
 d.returnValue='cancel';
 return new Promise(resolve=>{
  d.addEventListener('close',()=>resolve(d.returnValue==='accept'),{once:true});
  d.showModal();
 });
}

function resetDraft(){adminDraft={};adminRenderKey='';}
$('admin').addEventListener('input',e=>{if(e.target.id){adminDraft??={};adminDraft[e.target.id]=e.target.value;}});
$('admin').addEventListener('change',e=>{const id=e.target.dataset.classTarget||e.target.id;if(id){if(e.target.dataset.classTarget&&$(id))$(id).value=e.target.value;adminDraft??={};adminDraft[id]=e.target.value;}});
async function handle(action){
 if(action==='initialize'){if(role==='admin'&&await confirmAction('Créer le nouveau championnat ? Les anciens scores ne seront pas importés.'))await transact(root,s=>s?'Une compétition existe déjà.':M.initial(),true);return;}
 if(!state)return;
 if(action==='players-scan'&&view==='jury')return openPlayerScan();
 if(action==='players-manual'&&view==='jury')return markPlayer($('playerCode')?.value);
 if(action.startsWith('players-toggle:')&&view==='jury')return markPlayer(action.slice('players-toggle:'.length),true);
 if(action==='players-save'&&role==='admin')return savePlayers();
 if(action.startsWith('player-class:')&&role==='admin'){const cl=action.slice('player-class:'.length);if(M.CLASSES.includes(cl)){playerClass=cl;adminRenderKey='';renderAdmin();}return;}
 if(action.startsWith('jury-duration:')&&view==='jury'&&sport(role)){const n=Number(action.split(':')[1]);if($('juryMinutes')&&M.integer(n,1,180)){ $('juryMinutes').value=String(n);$('juryMinutes').dataset.edited='yes';updateDurationChoice();}return;}
 if(action.startsWith('score:')&&view==='jury'&&sport(role)){const [,id,delta]=action.split(':');const m=state.sports[role].matches[M.nextId(state.sports[role])];if(m&&!busy&&!state.config.closed&&m.status!=='ready'&&['scoreA','scoreB'].includes(id)&&$(id)&&([-1,1].includes(Number(delta))||role==='basketball'&&[2,3].includes(Number(delta)))){ $(id).value=String(Math.max(0,Math.min(9999,(Number($(id).value)||0)+Number(delta))));saveScoreDraft();}return;}
 if(action.startsWith('jury-')){
  if(view!=='jury'||!sport(role)||!canWrite())return;
  const id=M.nextId(state.sports[role]);if(!id)return;const m=state.sports[role].matches[id];
  if(action==='jury-start'){const edited=$('juryMinutes')?.dataset.edited==='yes',n=number('juryMinutes');if(edited&&!M.integer(n,1,180))return notify('Durée entre 1 et 180 minutes.',true);await juryChange(id,v=>{if(v.status!=='ready')return 'Match déjà démarré.';if(edited){v.duration=n*60;v.remaining=v.duration;}return M.start(v,now());});}
  if(action==='jury-pause')await juryChange(id,v=>M.pause(v,now()));
  if(action==='jury-resume')await juryChange(id,v=>M.start(v,now()));
  if(action==='jury-finish'){const a=number('scoreA'),b=number('scoreB');if(!M.integer(a,0,9999)||!M.integer(b,0,9999))return notify('Saisissez deux scores valides.',true);const submittedKey=draftKey,submittedRole=role,submittedEpoch=state.epoch,submittedRev=m.rev;if(!await confirmAction(className(m.a)+' : '+a+' point'+(a===1?'':'s')+' · '+className(m.b)+' : '+b+' point'+(b===1?'':'s')+'.'+(M.remaining(m,now())>0?' Le match n’est pas terminé.':'')+' Valider ce résultat ?','Valider le score','Valider'))return;if(role!==submittedRole||state?.epoch!==submittedEpoch||draftKey!==submittedKey||state.sports[role].matches[id]?.rev!==submittedRev||M.nextId(state.sports[role])!==id)return notify('Le match a changé. Vérifiez le score avant de valider.',true);const ok=await juryChange(id,v=>v.status==='ready'?'Démarrez le match d’abord.':M.finish(v,a,b));if(ok)forgetScoreDraft(submittedKey);}
  return;
 }
 if(role!=='admin')return;
 if(/^(page:|sport:|time:|clock:)/.test(action)){const [type,id]=action.split(':');if(type==='page'){if(!ADMIN_PAGES.some(x=>x[0]===id))return;adminPage=id;}else if(type==='clock'){if(id!=='global'&&!sport(id))return;adminTimeTarget=id;if(id!=='global')adminSport=id;}else{if(!sport(id))return;adminSport=id;if(type==='time'){adminPage='time';adminTimeTarget=id;}}adminEdit=null;resetDraft();renderAdmin();return;}
 if(action.startsWith('edit:')){const [,sid,id]=action.split(':');adminEdit={sid,id,epoch:state.epoch,rev:state.sports[sid].matches[id].rev};adminDraft={};renderEditor();$('editor').hidden=false;$('editor').scrollIntoView({block:'nearest',behavior:'smooth'});refreshDisabled();return;}
 if(action==='edit-close'){adminEdit=null;resetDraft();renderAdmin();return;}
 if(action.startsWith('edit-')&&adminEdit){const {sid,id,epoch:editEpoch}=adminEdit,a=$('editA').value,b=$('editB').value,sa=number('editScoreA'),sb=number('editScoreB'),d=number('editDuration'),before=adminEdit.rev;
  if(!await confirmAction('Confirmer la modification de ce match ?'))return;
  const ok=await adminChange(s=>{const m=s.sports[sid].matches[id];if(s.epoch!==editEpoch||m.rev!==before)return 'Le résultat a changé. Rouvrez le match.';
   if(action==='edit-save'){const err=M.finish(m,sa,sb);if(err)return err;}
   if(action==='edit-pair'){if(m.status!=='ready'&&m.status!=='skipped')return 'Remettez le match à jouer avant de changer les équipes.';if(a===b||!M.CLASSES.includes(a)||!M.CLASSES.includes(b)||!M.integer(d,1,180))return 'Deux classes différentes et une durée valide sont nécessaires.';Object.assign(m,M.timer(d*60),{a,b,scoreA:0,scoreB:0});}
   if(action==='edit-reopen'){if(M.IDS.slice(M.IDS.indexOf(id)+1).some(k=>['running','paused'].includes(s.sports[sid].matches[k].status)))return 'Terminez le match en cours avant de rouvrir celui-ci.';Object.assign(m,M.timer(m.duration),{scoreA:0,scoreB:0});}
   if(action==='edit-skip')Object.assign(m,{status:'skipped',remaining:0,endAt:0,scoreA:0,scoreB:0});
   m.rev++;s.config.podiumAt=0;
  });if(ok){adminEdit=null;resetDraft();renderAdmin();}return;
 }
 if(action==='adjust'){const c=$('adjustClass').value,d=number('adjustDelta');if(!M.integer(d,-9999,9999)||!d)return notify('Entrez un nombre de points non nul.',true);if(!await confirmAction('Modifier les points de '+className(c)+' de '+d+' ?'))return;if(await adminChange(s=>{const n=s.adjustments[c]+d;if(!M.integer(n,-99999,99999))return 'Ajustement hors limite.';s.adjustments[c]=n;s.config.podiumAt=0;})){delete adminDraft.adjustDelta;if($('adjustDelta'))$('adjustDelta').value='0';}return;}
 if(action==='default-duration'){const n=number('defaultDuration');if(!M.integer(n,1,180))return notify('Durée invalide.',true);await adminChange(s=>{s.config.matchDuration=n*60;for(const x of M.SPORTS)for(const id of M.IDS){const m=s.sports[x.id].matches[id];if(m.status==='ready'){Object.assign(m,M.timer(n*60));m.rev++;}}});resetDraft();renderAdmin();return;}
 if(action==='global-duration'){const n=number('globalDuration');if(!M.integer(n,1,180))return notify('Durée invalide.',true);await adminChange(s=>M.setDuration(s.config,n*60,now()));resetDraft();renderAdmin();return;}
 if(action==='podium-preview'){
  podiumPreviewState=M.copy(state);podiumPreviewAt=now();podiumKey='';renderPodium();return;
 }
 if(action==='close'||action==='podium-launch'){
  const epoch=state.epoch,launch=action==='podium-launch';
  if(!await confirmAction((launch?'Clôturer les scores et afficher le podium sur tous les écrans ?':'Clôturer les scores ?')+' '+(18-M.doneCount(state))+' match(s) non validé(s).',launch?'Lancer le podium':'Clôturer les scores',launch?'Lancer':'Clôturer'))return;
  if(role!=='admin'||state?.epoch!==epoch)return notify('La compétition a changé. Réessayez.',true);
  const ok=await adminChange(s=>{
   s.config.closed=true;
   if(s.config.status==='running')M.pause(s.config,now());
   for(const x of M.SPORTS)for(const id of M.IDS){const m=s.sports[x.id].matches[id];if(m.status==='running'){M.pause(m,now());m.rev++;}}
   s.config.podiumAt=launch?Math.max(Math.floor(now())+800,(s.config.podiumAt||0)+1):0;
  });
  if(ok&&launch){podiumPreviewState=null;podiumPreviewAt=0;podiumDismissedAt=0;podiumDismissedEpoch=0;podiumKey='';notify('Podium lancé sur tous les écrans.');renderPodium();}
  return;
 }
 if(action==='podium-hide'){if(await adminChange(s=>{s.config.podiumAt=0;})){podiumPreviewAt=0;podiumPreviewState=null;renderPodium();}return;}
 if(action==='reopen'){if(await adminChange(s=>{s.config.closed=false;s.config.podiumAt=0;})){podiumPreviewAt=0;podiumPreviewState=null;renderPodium();}return;}
 if(action==='reset'){if(await confirmAction('Effacer les 18 nouveaux scores et revenir au planning initial ?')&&await confirmAction('Confirmez la réinitialisation définitive.'))await adminChange(s=>{const fresh=M.initial();fresh.epoch=Math.max(s.epoch+1,Date.now());for(const x of M.SPORTS)for(const id of M.IDS)fresh.sports[x.id].matches[id].epoch=fresh.epoch;Object.assign(s,fresh);});return;}
 if(action==='export'){const rows=[['Sport','Match','Classe 1','Classe 2','Score 1','Score 2','Statut']];for(const x of M.SPORTS)M.IDS.forEach((id,i)=>{const m=state.sports[x.id].matches[id];rows.push([x.name,i+1,m.a,m.b,m.scoreA,m.scoreB,m.status]);});rows.push([],['Classe','Ajustement','Total'],...M.totals(state).map(x=>[x.c,state.adjustments[x.c],x.points]));const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.join(';')).join('\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='CPF-QR-QUEST-resultats.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
 const split=action.indexOf('-'),sid=action.slice(0,split),cmd=action.slice(split+1);if(sid!=='global'&&!sport(sid))return;
 const id=sid==='global'?null:M.nextId(state.sports[sid]);if(sid!=='global'&&!id)return;
 const minutes=number(sid+'-minutes'),seconds=number(sid+'-seconds');
 const ok=await adminChange(s=>{const t=sid==='global'?s.config:s.sports[sid].matches[id];if(s.config.closed)return 'Rouvrez la compétition.';if(sid!=='global'&&M.nextId(s.sports[sid])!==id)return 'Le match a changé.';
  let err='';if(cmd==='start')err=M.start(t,now());else if(cmd==='pause')err=M.pause(t,now());else if(cmd==='minus'||cmd==='plus'||cmd.startsWith('delta:')){const delta=cmd.startsWith('delta:')?Number(cmd.slice(6)):cmd==='plus'?1:-1;if(![-2,-1,1,2].includes(delta))return 'Ajustement invalide.';err=M.setTime(t,Math.max(0,Math.min(10800,M.remaining(t,now())+delta*60)),now());}else if(cmd==='set'){if(!M.integer(minutes,0,180)||!M.integer(seconds,0,59))return 'Temps invalide.';err=M.setTime(t,minutes*60+seconds,now());}else return 'Commande inconnue.';
  if(!err&&sid!=='global')t.rev++;return err;
 });if(ok){resetDraft();renderAdmin();}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(b&&!b.disabled)handle(b.dataset.action).catch(err=>{console.warn('Action failed',err);notify('Cette opération n’a pas abouti. Réessayez.',true);});});
function tick(){
 const t=now(),g=state?.config;const time=g?f(M.remaining(g,t)):'--:--';
 $('globalClock').textContent=time;$('globalStatus').textContent=g?(g.closed?'Compétition clôturée':status(g)):'En attente';
 document.querySelectorAll('[data-global]').forEach(e=>e.textContent=time);
 for(const s of M.SPORTS){const ss=state?.sports[s.id],m=ss?.matches[M.nextId(ss)];const c=document.querySelector('[data-clock="'+s.id+'"]'),st=document.querySelector('[data-status="'+s.id+'"]');if(c)c.textContent=m?f(M.remaining(m,t)):'-';if(st)st.textContent=status(m);}
 if(view==='jury'&&sport(role)&&state){const m=state.sports[role].matches[M.nextId(state.sports[role])];if(m&&$('juryClock')){const chosen=$('juryMinutes'),n=number('juryMinutes'),left=m.status==='ready'&&chosen?.dataset.edited==='yes'&&M.integer(n,1,180)?n*60:M.remaining(m,t),expired=left===0&&m.status!=='ready';$('juryClock').textContent=f(left);$('juryStatus').textContent=status(m);$('juryStatus').classList.toggle('timeExpired',expired);$('juryClock').closest('.juryClockBar')?.classList.toggle('timeExpired',expired);if($('juryHint'))$('juryHint').textContent=expired?'Temps écoulé. Vérifiez le score et validez.':m.status==='ready'?'Démarrez le match pour saisir les points.':'Les points sont comptabilisés après validation.';}}
 document.querySelectorAll('[data-timer]').forEach(el=>{const id=el.dataset.timer,ss=state?.sports[id],m=id==='global'?g:ss?.matches[M.nextId(ss)];if(m){const left=M.remaining(m,t);el.textContent=f(left);if(view==='admin'&&adminPage==='time'){for(const [suffix,value] of [['minutes',Math.floor(left/60)],['seconds',left%60]]){const field=$(id+'-'+suffix);if(field&&document.activeElement!==field&&!Object.hasOwn(adminDraft||{},field.id))field.value=String(value);}}}});
 document.querySelectorAll('[data-timer-status]').forEach(el=>{const id=el.dataset.timerStatus,ss=state?.sports[id],m=id==='global'?g:ss?.matches[M.nextId(ss)];if(m)el.textContent=status(m);});
 renderPodium();
}
function enqueue(x){if(view!=='public'||state?.config.podiumAt)return;queue.push(x);if(!celebrating)nextCelebration();}
function nextCelebration(){if(!queue.length||view!=='public'||state?.config.podiumAt){queue=[];celebrating=false;return;}celebrating=true;const {s,m}=queue.shift();const e=$('celebration');e.innerHTML='<p class="eyebrow">'+sport(s).name+' - Points enregistrés</p><div class="gainPair"><div style="--accent:'+M.COLORS[m.a]+'"><b>'+className(m.a)+'</b><strong>+'+m.scoreA+'</strong></div><div style="--accent:'+M.COLORS[m.b]+'"><b>'+className(m.b)+'</b><strong>+'+m.scoreB+'</strong></div></div>';e.hidden=false;confetti(false);clearTimeout(celebrationTimer);celebrationTimer=setTimeout(()=>{e.hidden=true;nextCelebration();},2800);}
function confetti(finale){if(!(finale?!$('podium').hidden:document.body.classList.contains('tbi'))||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const canvas=$('confetti'),ctx=canvas.getContext('2d');if(!ctx)return;const token=++confettiToken,w=innerWidth,h=innerHeight,scale=Math.min(devicePixelRatio||1,1.5);canvas.width=w*scale;canvas.height=h*scale;canvas.hidden=false;const count=finale?200:100,duration=finale?4600:2600,colors=Object.values(M.COLORS),parts=Array.from({length:count},(_,i)=>({x:Math.random()*w,y:-30-Math.random()*h*.5,v:80+Math.random()*180,angle:Math.random()*6,spin:Math.random()*8-4,c:colors[i%4],size:5+Math.random()*10}));let start;
 function frame(t){if(token!==confettiToken)return;start??=t;const dt=(t-start)/1000;if(t-start>duration||(finale?$('podium').hidden:view!=='public'||!document.body.classList.contains('tbi'))){canvas.hidden=true;return;}ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);for(const p of parts){ctx.save();ctx.translate(p.x+Math.sin(dt*3+p.angle)*30,p.y+p.v*dt+h*.12*dt*dt);ctx.rotate(p.angle+p.spin*dt);ctx.fillStyle=p.c;ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size*1.5);ctx.restore();}requestAnimationFrame(frame);}requestAnimationFrame(frame);}
function renderPodium(){
 const preview=!!podiumPreviewState&&podiumPreviewAt>0&&view==='admin'&&role==='admin';
 const source=preview?podiumPreviewState:state,at=preview?podiumPreviewAt:source?.config?.podiumAt;
 const dismissed=podiumDismissedAt===at&&podiumDismissedEpoch===source?.epoch;
 const official=!!at&&source?.config?.closed&&(view==='public'||(view==='admin'&&role==='admin'&&adminPage==='podium'))&&!dismissed;
 const show=preview||official,el=$('podium');
 el.hidden=!show;
 if(!show){if(podiumKey){podiumKey='';confettiToken++;$('confetti').hidden=true;}return;}
 const stage=M.podiumStage(at,now()),ranks=M.totals(source),key=[preview?'preview':'official',source.epoch,at,stage,JSON.stringify(ranks)].join('|');
 if(podiumKey===key)return;
 podiumKey=key;clearTimeout(celebrationTimer);queue=[];celebrating=false;$('celebration').hidden=true;
 $('podiumMode').textContent=preview?'APERÇU LOCAL':'CHAMPIONNAT INTERCLASSES';
 $('podiumClose').textContent=preview||view==='admin'?'Retour à l’administration':'Retour au classement';
 $('podiumTitle').textContent=['Le moment tant attendu…','Troisième place','Deuxième place','Félicitations !'][stage];
 $('podiumPlaces').innerHTML=[2,1,3].map(r=>{
  const reveal=stage>=4-r,rows=ranks.filter(x=>x.rank===r);
  const names=reveal?(rows.length?rows.map(x=>'<div class="podiumTeam"><strong>'+className(x.c)+'</strong><span>'+x.points+' pts</span></div>').join(''):'<span class="emptyPlace">-</span>'):'<strong>?</strong>';
  return '<div class="podiumPlace p'+r+(reveal?' revealed':'')+'"><div class="stars">'+('★ '.repeat(4-r))+'</div><div class="podiumNames">'+names+'</div><div class="step">'+r+'</div></div>';
 }).join('');
 if(stage===3&&now()-at<15000)confetti(true);
}
$('podiumClose').onclick=()=>{
 if(podiumPreviewState){podiumPreviewState=null;podiumPreviewAt=0;renderPodium();return;}
 if(state?.config?.podiumAt){podiumDismissedAt=state.config.podiumAt;podiumDismissedEpoch=state.epoch;}
 renderPodium();
};
function connect(){try{const app=window.firebase.initializeApp(window.CPF_FIREBASE_CONFIG);db=app.database();auth=app.auth();root=db.ref(path);
 let firstAuth=true;auth.onAuthStateChanged(u=>{role=M.role(u?.email);watchPlayers();$('logout').hidden=!role;if(firstAuth){firstAuth=false;if(view==='login'&&((loginMode==='admin'&&role==='admin')||(loginMode==='jury'&&sport(role))))setView(role==='admin'?'admin':'jury');}if(!role&&['jury','admin'].includes(view))setView('public');refreshDisabled();});
 db.ref('.info/serverTimeOffset').on('value',x=>offset=x.val()||0);
 db.ref('.info/connected').on('value',x=>{connected=x.val()===true;connection();refreshDisabled();});
 root.on('value',x=>receive(x.val()),e=>{console.warn('Connection',e);error='connection';loaded=false;connection();refreshDisabled();});
 }catch(e){console.warn('Connection',e);error='connection';connection();}}
const requested=new URLSearchParams(location.search).get('view');document.body.dataset.view='public';renderPublic();connect();if(requested==='admin')openLogin('admin');else if(requested==='jury')openLogin('jury');else if(requested==='tbi'){document.body.classList.add('tbi');$('exitTbi').hidden=false;}setInterval(tick,250);
