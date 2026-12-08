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
const now=()=>Date.now()+offset;
const canWrite=()=>connected&&loaded&&!busy&&!!role;
const attr=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status=m=>!m?'En attente':m.status==='done'?'Terminé':m.status==='skipped'?'Annulé':m.status==='running'?(M.remaining(m,now())?'En cours':'Temps écoulé'):m.status==='paused'?'En pause':'À jouer';
const input=(id,label,value,min=0,max=9999)=>'<label>'+label+'<input id="'+id+'" type="number" inputmode="numeric" min="'+min+'" max="'+max+'" step="1" value="'+attr(value)+'"></label>';
const scoreField=(id,label,value)=>'<div class="scoreControl">'+input(id,label,value)+'<div class="scoreButtons"><button type="button" class="outline" data-action="score:'+id+':-1" aria-label="Retirer un point">−</button><button type="button" data-action="score:'+id+':1" aria-label="Ajouter un point">+</button></div></div>';
const buttons=(action,label,cls='')=>'<button data-action="'+action+'" class="'+cls+'">'+label+'</button>';
const option=(v,l,selected)=>'<option value="'+v+'" '+(v===selected?'selected':'')+'>'+l+'</option>';
const selectClass=(id,value)=>'<select id="'+id+'">'+M.CLASSES.map(c=>option(c,className(c),value)).join('')+'</select>';
const number=id=>{const x=$(id);return x&&x.value.trim()!==''?Number(x.value):NaN;};
function notify(text,bad=false){clearTimeout(messageTimer);$('message').textContent=text;$('message').className=bad?'bad':'good';$('message').hidden=false;messageTimer=setTimeout(()=>$('message').hidden=true,6500);}
function setView(v){
 view=v;['public','jury','admin','login'].forEach(k=>$(k).hidden=k!==v);
 if(v!=='public'){document.body.classList.remove('tbi');$('exitTbi').hidden=true;}
 $('logout').hidden=!role;
 if(v==='jury'){draftKey='';jurySignature='';renderJury();}
 if(v==='admin'){adminEdit=null;adminDraft={};renderAdmin();}
 renderPublic();tick();
}
function openLogin(mode){loginMode=mode;if(mode==='admin'&&role==='admin'){setView('admin');return;}if(mode==='jury'&&sport(role)){setView('jury');return;}
 $('loginTitle').textContent=mode==='admin'?'Administration':'Accès jury';
 $('loginText').textContent=mode==='admin'?'Accès réservé à l’organisateur.':'Choisissez votre activité et saisissez son mot de passe.';
 $('roleLabel').hidden=mode==='admin';$('password').value='';setView('login');}
$('home').onclick=()=>setView('public');
$('tbi').onclick=()=>{setView('public');document.body.classList.add('tbi');$('exitTbi').hidden=false;window.scrollTo(0,0);document.documentElement.requestFullscreen?.().catch(()=>{});tick();};
$('exitTbi').onclick=()=>{document.body.classList.remove('tbi');$('exitTbi').hidden=true;document.exitFullscreen?.().catch(()=>{});tick();};
$('juryNav').onclick=()=>openLogin('jury');$('adminNav').onclick=()=>openLogin('admin');
$('logout').onclick=async()=>{try{await auth.signOut();}catch(e){notify(e.message,true);}setView('public');};
$('loginForm').onsubmit=async e=>{e.preventDefault();if(!auth)return notify('Firebase indisponible.',true);const target=loginMode==='admin'?'admin':$('loginRole').value;
 const pass=$('password').value;$('loginButton').disabled=true;
 try{if(auth.currentUser)await auth.signOut();await auth.signInWithEmailAndPassword(M.EMAILS[target],pass);role=target;$('password').value='';setView(target==='admin'?'admin':'jury');}
 catch(e){notify('Mot de passe incorrect ou compte non configuré dans Firebase.',true);}
 finally{$('loginButton').disabled=false;}
};
function connection(){const el=$('connection');el.textContent=error?'Configuration Firebase nécessaire : '+error:!loaded?'Synchronisation...':!connected?'Hors ligne - lecture seule':!state?'Compétition à préparer dans Administration':'Synchronisé';el.className='connection '+(error||!connected?'warning':'');}
function receive(raw){
 const prev=state;state=M.validState(raw)?raw:null;loaded=true;error='';connection();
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
 busy=true;refreshDisabled();let reason='',applied=false,first=true;
 try{
  const res=await ref.transaction(raw=>{
   applied=false;reason='';
   if(!raw&&!allowEmpty){if(first){first=false;return null;}reason='Données indisponibles.';return;}
   first=false;const next=raw?M.copy(raw):null;
   const result=change(next);
   if(typeof result==='string'){reason=result;return;}
   if(!result){reason='Opération impossible.';return;}
   applied=true;return result;
  },undefined,false);
  if(!res.committed||!applied){notify(reason||'Modification non confirmée.',true);return false;}
  notify('Enregistré');return true;
 }catch(e){notify('Enregistrement refusé : '+(e.code||e.message)+'. Vérifiez les règles Firebase.',true);return false;}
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
  el.querySelector('.rankStatus').textContent=played?(tied?'À égalité':r.rank===1?'En tête':''):'';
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
function renderJury(){
 const el=$('jury'),s=sport(role);if(!s){setView('public');return;}
 if(!state){el.innerHTML='<div class="card"><h1>'+s.name+'</h1><p>En attente de la préparation du championnat.</p></div>';return;}
 const ss=state.sports[s.id],id=M.nextId(ss),m=ss.matches[id],key=state.epoch+'|'+s.id+'|'+id+'|'+m?.a+'|'+m?.b;
 const signature=JSON.stringify([state.epoch,state.config.closed,ss]);if(signature===jurySignature)return;jurySignature=signature;
 const focused=document.activeElement?.id;
 const same=draftKey===key&&$('scoreA');const draftA=same?$('scoreA').value:0,draftB=same?$('scoreB').value:0,duration=same&&$('juryMinutes')?.dataset.edited==='yes'?$('juryMinutes').value:m?Math.round(m.duration/60):10;draftKey=key;
 const next=id?M.IDS.slice(M.IDS.indexOf(id)+1).find(k=>!['done','skipped'].includes(ss.matches[k].status)):null;
 el.innerHTML='<div class="juryTitle"><div><p class="eyebrow">PORTAIL JURY</p><h1>'+s.name+'</h1></div><span class="globalMini">Compétition <b data-global>--:--</b></span></div>'+
 (state.config.closed?'<div class="card"><h2>Compétition clôturée</h2></div>':!m?'<div class="card"><h2>Tous les matchs sont terminés.</h2></div>':'<div class="card juryMatch"><p class="eyebrow">MATCH '+(M.IDS.indexOf(id)+1)+' / 6</p><div class="pair"><div style="--accent:'+M.COLORS[m.a]+'">'+team(m.a,s.id)+'<small>'+className(m.a)+'</small></div><span>CONTRE</span><div style="--accent:'+M.COLORS[m.b]+'">'+team(m.b,s.id)+'<small>'+className(m.b)+'</small></div></div><div class="juryTime"><strong id="juryClock">'+f(M.remaining(m,now()))+'</strong><span id="juryStatus">'+status(m)+'</span></div>'+
 (m.status==='ready'?'<div class="actions">'+input('juryMinutes','Durée du match (min)',duration,1,180)+buttons('jury-start','Démarrer le match')+'</div>':m.status==='running'?buttons('jury-pause','Mettre en pause','outline'):buttons('jury-resume','Reprendre'))+
 '<h2>Score du match</h2><div class="scoreInputs">'+scoreField('scoreA',className(m.a)+' - '+s.unit,draftA)+scoreField('scoreB',className(m.b)+' - '+s.unit,draftB)+'</div>'+buttons('jury-finish','Valider le score et passer au match suivant','full')+'<p class="muted">Les points sont ajoutés au classement après validation.</p></div>')+
 '<div class="card nextCard"><h2>Prochain match</h2><strong>'+(next?team(ss.matches[next].a,s.id)+' - '+team(ss.matches[next].b,s.id):'Aucun autre match')+'</strong></div><details class="card"><summary>Planning de '+s.name+'</summary><div class="matchList">'+M.IDS.map((k,i)=>{const x=ss.matches[k];return '<div><span>'+ (i+1)+'. '+team(x.a,s.id)+' - '+team(x.b,s.id)+'</span><b>'+(x.status==='done'?x.scoreA+' - '+x.scoreB:status(x))+'</b></div>';}).join('')+'</div></details>';
 if(focused&&same&&$(focused))$(focused).focus({preventScroll:true});
 if($('juryMinutes'))$('juryMinutes').oninput=()=>{$('juryMinutes').dataset.edited='yes';};
 refreshDisabled();
}
function timerControls(prefix,t){return '<div class="timerLine"><strong data-timer="'+prefix+'">'+f(M.remaining(t,now()))+'</strong><span>'+status(t)+'</span></div><div class="actions">'+buttons(prefix+'-start',t.status==='paused'?'Reprendre':'Démarrer')+buttons(prefix+'-pause','Pause','outline')+buttons(prefix+'-minus','-1 min','outline')+buttons(prefix+'-plus','+1 min','outline')+'</div><div class="actions">'+input(prefix+'-minutes','Minutes restantes',Math.floor(M.remaining(t,now())/60),0,180)+input(prefix+'-seconds','Secondes',M.remaining(t,now())%60,0,59)+buttons(prefix+'-set','Appliquer le temps')+'</div>';}
function snapshotAdminDraft(){if(view!=='admin')return;const ids=['global-minutes','global-seconds','globalDuration','defaultDuration','adjustClass','adjustDelta',...M.SPORTS.flatMap(s=>[s.id+'-minutes',s.id+'-seconds']), 'editA','editB','editScoreA','editScoreB','editDuration'];const out={};ids.forEach(id=>{if($(id))out[id]=$(id).value;});adminDraft=out;}
function renderAdmin(){
 const el=$('admin');if(role!=='admin'){setView('public');return;}
 if(!state){el.innerHTML='<div class="card"><h1>Administration</h1><p>Préparer les 18 matchs. Les anciennes données restent conservées.</p>'+buttons('initialize','Préparer le championnat')+'</div>';refreshDisabled();return;}
 const s=state,c=s.config;
 el.innerHTML='<div class="heading"><div><p class="eyebrow">ORGANISATION</p><h1>Administration</h1></div><span class="pill">'+(c.closed?'Clôturé':M.doneCount(s)+' / 18 matchs')+'</span></div><div class="card adminMain"><h2>Chronomètre général</h2>'+timerControls('global',c)+'<div class="actions">'+input('globalDuration','Durée totale (min)',c.duration/60,1,180)+buttons('global-duration','Modifier la durée')+input('defaultDuration','Durée standard des futurs matchs (min)',c.matchDuration/60,1,180)+buttons('default-duration','Appliquer')+'</div></div>'+
 '<div class="heading"><h2>Contrôle des activités</h2><span>Chaque chrono est indépendant</span></div><div class="adminSports">'+M.SPORTS.map(x=>{const ss=s.sports[x.id],id=M.nextId(ss),m=ss.matches[id];return '<div class="card" style="border-top:5px solid '+x.color+'"><h2>'+x.name+'</h2>'+(m?'<p><b>'+team(m.a,x.id)+' - '+team(m.b,x.id)+'</b> · Match '+(M.IDS.indexOf(id)+1)+'</p>'+timerControls(x.id,m):'<p>Tous les matchs terminés.</p>')+'<details><summary>Modifier les matchs et les scores</summary><div class="matchList">'+M.IDS.map((k,i)=>{const q=ss.matches[k];return '<div><span>'+ (i+1)+'. '+team(q.a,x.id)+' - '+team(q.b,x.id)+'<small>'+status(q)+(q.status==='done'?' · '+q.scoreA+' - '+q.scoreB:'')+'</small></span>'+buttons('edit:'+x.id+':'+k,'Modifier','outline')+'</div>';}).join('')+'</div></details></div>';}).join('')+'</div>'+
 '<div id="editor" class="card" '+(adminEdit?'':'hidden')+'></div><div class="card"><h2>Ajustement du classement</h2><p class="muted">Bonus ou retrait indépendant des scores des matchs.</p><div class="actions"><label>Classe<select id="adjustClass">'+M.CLASSES.map(x=>option(x,className(x),'A')).join('')+'</select></label>'+input('adjustDelta','Points à ajouter (+) ou retirer (-)',0,-9999,9999)+buttons('adjust','Appliquer')+'</div><p>'+M.CLASSES.map(x=>className(x)+' : '+(s.adjustments[x]>=0?'+':'')+s.adjustments[x]).join(' · ')+'</p></div>'+
 '<div class="card"><h2>Podium final</h2><div class="actions">'+buttons('podium-launch','Lancer le podium')+buttons('podium-hide','Masquer','outline')+buttons(c.closed?'reopen':'close',c.closed?'Rouvrir la compétition':'Clôturer les scores','outline')+'</div></div><details class="card"><summary>Options avancées</summary><div class="actions">'+buttons('export','Exporter les scores (CSV)','outline')+buttons('reset','Réinitialiser le nouveau championnat','danger')+'</div></details>';
 if(adminEdit)renderEditor();
 if(adminDraft)Object.entries(adminDraft).forEach(([id,val])=>{if($(id))$(id).value=val;});
 refreshDisabled();
}
function renderEditor(){const {sid,id}=adminEdit,m=state.sports[sid].matches[id];$('editor').innerHTML='<h2>'+sport(sid).name+' - Match '+(M.IDS.indexOf(id)+1)+'</h2><div class="scoreInputs"><label>Équipe 1'+selectClass('editA',m.a)+'</label><label>Équipe 2'+selectClass('editB',m.b)+'</label>'+input('editScoreA','Score équipe 1',m.scoreA)+input('editScoreB','Score équipe 2',m.scoreB)+input('editDuration','Durée (min)',Math.round(m.duration/60),1,180)+'</div><div class="actions">'+buttons('edit-save','Enregistrer le score')+buttons('edit-pair','Modifier les équipes et la durée','outline')+buttons('edit-reopen','Remettre à jouer','outline')+buttons('edit-skip','Annuler le match','danger')+buttons('edit-close','Fermer','outline')+'</div><p class="muted">Une modification du score remplace les points précédents.</p>';}
function refreshDisabled(){
 document.querySelectorAll('[data-action]').forEach(b=>{if(['edit-close','export'].includes(b.dataset.action)||b.dataset.action.startsWith('edit:'))return;b.disabled=!canWrite()||!state&&b.dataset.action!=='initialize';});
 if(view==='jury'&&state&&sport(role)){const id=M.nextId(state.sports[role]),m=state.sports[role].matches[id];const b=document.querySelector('[data-action="jury-finish"]');if(b)b.disabled=!canWrite()||!m||m.status==='ready'||state.config.closed;}
}
function resetDraft(){adminDraft={};}
$('admin').addEventListener('input',e=>{if(e.target.id){adminDraft??={};adminDraft[e.target.id]=e.target.value;}});
$('admin').addEventListener('change',e=>{if(e.target.id){adminDraft??={};adminDraft[e.target.id]=e.target.value;}});
async function handle(action){
 if(action==='initialize'){if(role==='admin'&&confirm('Créer le nouveau championnat ? Les anciens scores ne seront pas importés.'))await transact(root,s=>s?'Une compétition existe déjà.':M.initial(),true);return;}
 if(!state)return;
 if(action.startsWith('score:')&&view==='jury'){const [,id,delta]=action.split(':');if(['scoreA','scoreB'].includes(id)&&$(id))$(id).value=String(Math.max(0,Math.min(9999,(Number($(id).value)||0)+Number(delta))));return;}
 if(action.startsWith('jury-')){
  const id=M.nextId(state.sports[role]);if(!id)return;const m=state.sports[role].matches[id];
  if(action==='jury-start'){const n=number('juryMinutes');if(!M.integer(n,1,180))return notify('Durée entre 1 et 180 minutes.',true);await juryChange(id,v=>{if(v.status!=='ready')return 'Match déjà démarré.';v.duration=n*60;v.remaining=v.duration;return M.start(v,now());});}
  if(action==='jury-pause')await juryChange(id,v=>M.pause(v,now()));
  if(action==='jury-resume')await juryChange(id,v=>M.start(v,now()));
  if(action==='jury-finish'){const a=number('scoreA'),b=number('scoreB');if(!M.integer(a,0,9999)||!M.integer(b,0,9999))return notify('Saisissez deux scores valides.',true);if(!confirm('Valider '+className(m.a)+' '+a+' - '+b+' '+className(m.b)+' ?'+(M.remaining(m,now())>0?' Le chronomètre n’est pas terminé.':'')))return;await juryChange(id,v=>v.status==='ready'?'Démarrez le match d’abord.':M.finish(v,a,b));}
  return;
 }
 if(role!=='admin')return;
 if(action.startsWith('edit:')){const [,sid,id]=action.split(':');adminEdit={sid,id,rev:state.sports[sid].matches[id].rev};adminDraft={};renderEditor();$('editor').hidden=false;$('editor').scrollIntoView({block:'nearest',behavior:'smooth'});refreshDisabled();return;}
 if(action==='edit-close'){adminEdit=null;adminDraft=null;$('editor').hidden=true;return;}
 if(action.startsWith('edit-')&&adminEdit){const {sid,id}=adminEdit,a=$('editA').value,b=$('editB').value,sa=number('editScoreA'),sb=number('editScoreB'),d=number('editDuration'),before=adminEdit.rev;
  if(!confirm('Confirmer la modification de ce match ?'))return;
  const ok=await adminChange(s=>{const m=s.sports[sid].matches[id];if(m.rev!==before)return 'Le résultat a changé. Rouvrez le match.';
   if(action==='edit-save'){const err=M.finish(m,sa,sb);if(err)return err;}
   if(action==='edit-pair'){if(m.status!=='ready'&&m.status!=='skipped')return 'Remettez le match à jouer avant de changer les équipes.';if(a===b||!M.CLASSES.includes(a)||!M.CLASSES.includes(b)||!M.integer(d,1,180))return 'Deux classes différentes et une durée valide sont nécessaires.';Object.assign(m,M.timer(d*60),{a,b,scoreA:0,scoreB:0});}
   if(action==='edit-reopen')Object.assign(m,M.timer(m.duration),{scoreA:0,scoreB:0});
   if(action==='edit-skip')Object.assign(m,{status:'skipped',remaining:0,endAt:0,scoreA:0,scoreB:0});
   m.rev++;s.config.podiumAt=0;
  });if(ok){adminEdit=null;adminDraft=null;renderAdmin();}return;
 }
 if(action==='adjust'){const c=$('adjustClass').value,d=number('adjustDelta');if(!M.integer(d,-9999,9999)||!d)return notify('Entrez un nombre de points non nul.',true);if(!confirm('Modifier les points de '+className(c)+' de '+d+' ?'))return;await adminChange(s=>{const n=s.adjustments[c]+d;if(!M.integer(n,-99999,99999))return 'Ajustement hors limite.';s.adjustments[c]=n;s.config.podiumAt=0;});return;}
 if(action==='default-duration'){const n=number('defaultDuration');if(!M.integer(n,1,180))return notify('Durée invalide.',true);await adminChange(s=>{s.config.matchDuration=n*60;for(const x of M.SPORTS)for(const id of M.IDS){const m=s.sports[x.id].matches[id];if(m.status==='ready'){Object.assign(m,M.timer(n*60));m.rev++;}}});resetDraft();renderAdmin();return;}
 if(action==='global-duration'){const n=number('globalDuration');if(!M.integer(n,1,180))return notify('Durée invalide.',true);await adminChange(s=>M.setDuration(s.config,n*60,now()));resetDraft();renderAdmin();return;}
 if(action==='close'||action==='podium-launch'){
  if(!confirm((action==='close'?'Clôturer les scores ?':'Clôturer et lancer le podium ?')+' '+(18-M.doneCount(state))+' match(s) non validé(s).'))return;
  await adminChange(s=>{s.config.closed=true;if(s.config.status==='running')M.pause(s.config,now());for(const x of M.SPORTS)for(const id of M.IDS){const m=s.sports[x.id].matches[id];if(m.status==='running'){M.pause(m,now());m.rev++;}}s.config.podiumAt=action==='podium-launch'?now()+500:0;});return;
 }
 if(action==='podium-hide'){await adminChange(s=>{s.config.podiumAt=0;});return;}
 if(action==='reopen'){await adminChange(s=>{s.config.closed=false;s.config.podiumAt=0;});return;}
 if(action==='reset'){if(confirm('Effacer les 18 nouveaux scores et revenir au planning initial ?')&&confirm('Confirmez la réinitialisation définitive.'))await adminChange(s=>{const fresh=M.initial();fresh.epoch=Math.max(s.epoch+1,Date.now());for(const x of M.SPORTS)for(const id of M.IDS)fresh.sports[x.id].matches[id].epoch=fresh.epoch;Object.assign(s,fresh);});return;}
 if(action==='export'){const rows=[['Sport','Match','Classe 1','Classe 2','Score 1','Score 2','Statut']];for(const x of M.SPORTS)M.IDS.forEach((id,i)=>{const m=state.sports[x.id].matches[id];rows.push([x.name,i+1,m.a,m.b,m.scoreA,m.scoreB,m.status]);});rows.push([],['Classe','Ajustement','Total'],...M.totals(state).map(x=>[x.c,state.adjustments[x.c],x.points]));const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.join(';')).join('\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='CPF-QR-QUEST-resultats.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
 const [sid,cmd]=action.split('-');if(sid!=='global'&&!sport(sid))return;
 const id=sid==='global'?null:M.nextId(state.sports[sid]);if(sid!=='global'&&!id)return;
 const minutes=number(sid+'-minutes'),seconds=number(sid+'-seconds');
 const ok=await adminChange(s=>{const t=sid==='global'?s.config:s.sports[sid].matches[id];if(s.config.closed)return 'Rouvrez la compétition.';if(sid!=='global'&&M.nextId(s.sports[sid])!==id)return 'Le match a changé.';
  let err='';if(cmd==='start')err=M.start(t,now());else if(cmd==='pause')err=M.pause(t,now());else if(cmd==='minus'||cmd==='plus')err=M.setTime(t,Math.max(0,Math.min(10800,M.remaining(t,now())+(cmd==='plus'?60:-60))),now());else if(cmd==='set'){if(!M.integer(minutes,0,180)||!M.integer(seconds,0,59))return 'Temps invalide.';err=M.setTime(t,minutes*60+seconds,now());}else return 'Commande inconnue.';
  if(!err&&sid!=='global')t.rev++;return err;
 });if(ok){resetDraft();renderAdmin();}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(b&&!b.disabled)handle(b.dataset.action).catch(err=>notify(err.message,true));});
function tick(){
 const t=now(),g=state?.config;const time=g?f(M.remaining(g,t)):'--:--';
 $('globalClock').textContent=time;$('globalStatus').textContent=g?(g.closed?'Compétition clôturée':status(g)):'En attente';
 document.querySelectorAll('[data-global]').forEach(e=>e.textContent=time);
 for(const s of M.SPORTS){const ss=state?.sports[s.id],m=ss?.matches[M.nextId(ss)];const c=document.querySelector('[data-clock="'+s.id+'"]'),st=document.querySelector('[data-status="'+s.id+'"]');if(c)c.textContent=m?f(M.remaining(m,t)):'-';if(st)st.textContent=status(m);}
 if(view==='jury'&&sport(role)&&state){const m=state.sports[role].matches[M.nextId(state.sports[role])];if(m&&$('juryClock')){$('juryClock').textContent=f(M.remaining(m,t));$('juryStatus').textContent=status(m);}}
 document.querySelectorAll('[data-timer]').forEach(el=>{const id=el.dataset.timer,ss=state?.sports[id],m=id==='global'?g:ss?.matches[M.nextId(ss)];if(m)el.textContent=f(M.remaining(m,t));});
 renderPodium();
}
function enqueue(x){if(view!=='public'||state?.config.podiumAt)return;queue.push(x);if(!celebrating)nextCelebration();}
function nextCelebration(){if(!queue.length||view!=='public'||state?.config.podiumAt){queue=[];celebrating=false;return;}celebrating=true;const {s,m}=queue.shift();const e=$('celebration');e.innerHTML='<p class="eyebrow">'+sport(s).name+' - Points enregistrés</p><div class="gainPair"><div style="--accent:'+M.COLORS[m.a]+'"><b>'+className(m.a)+'</b><strong>+'+m.scoreA+'</strong></div><div style="--accent:'+M.COLORS[m.b]+'"><b>'+className(m.b)+'</b><strong>+'+m.scoreB+'</strong></div></div>';e.hidden=false;confetti(false);clearTimeout(celebrationTimer);celebrationTimer=setTimeout(()=>{e.hidden=true;nextCelebration();},2800);}
function confetti(finale){if(!document.body.classList.contains('tbi')||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const canvas=$('confetti'),ctx=canvas.getContext('2d');if(!ctx)return;const token=++confettiToken,w=innerWidth,h=innerHeight,scale=Math.min(devicePixelRatio||1,1.5);canvas.width=w*scale;canvas.height=h*scale;canvas.hidden=false;const count=finale?200:100,duration=finale?4600:2600,colors=Object.values(M.COLORS),parts=Array.from({length:count},(_,i)=>({x:Math.random()*w,y:-30-Math.random()*h*.5,v:80+Math.random()*180,angle:Math.random()*6,spin:Math.random()*8-4,c:colors[i%4],size:5+Math.random()*10}));let start;
 function frame(t){if(token!==confettiToken)return;start??=t;const dt=(t-start)/1000;if(t-start>duration||view!=='public'||!document.body.classList.contains('tbi')){canvas.hidden=true;return;}ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);for(const p of parts){ctx.save();ctx.translate(p.x+Math.sin(dt*3+p.angle)*30,p.y+p.v*dt+h*.12*dt*dt);ctx.rotate(p.angle+p.spin*dt);ctx.fillStyle=p.c;ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size*1.5);ctx.restore();}requestAnimationFrame(frame);}requestAnimationFrame(frame);}
function renderPodium(){const at=state?.config?.podiumAt,show=at&&state.config.closed&&view==='public'&&document.body.classList.contains('tbi');$('podium').hidden=!show;if(!show){podiumKey='';return;}const stage=M.podiumStage(at,now()),key=at+'|'+stage;if(podiumKey===key)return;podiumKey=key;$('celebration').hidden=true;const ranks=M.totals(state);$('podiumTitle').textContent=['Le moment tant attendu...','Troisième place','Deuxième place','Félicitations !'][stage];$('podiumPlaces').innerHTML=[2,1,3].map(r=>{const reveal=stage>=4-r,rows=ranks.filter(x=>x.rank===r);return '<div class="podiumPlace p'+r+'"><div class="stars">'+('★ '.repeat(4-r))+'</div><div class="podiumNames">'+(reveal?(rows.map(x=>'<strong>'+className(x.c)+'</strong><span>'+x.points+' pts</span>').join('')||'<span>Non attribuée</span>'):'<strong>?</strong>')+'</div><div class="step">'+r+'</div></div>';}).join('');if(stage===3&&now()-at<12000)confetti(true);}
function connect(){try{const app=window.firebase.initializeApp(window.CPF_FIREBASE_CONFIG);db=app.database();auth=app.auth();root=db.ref(path);
 auth.onAuthStateChanged(u=>{role=M.role(u?.email);$('logout').hidden=!role;if(!role&&['jury','admin'].includes(view))setView('public');refreshDisabled();});
 db.ref('.info/serverTimeOffset').on('value',x=>offset=x.val()||0);
 db.ref('.info/connected').on('value',x=>{connected=x.val()===true;connection();refreshDisabled();});
 root.on('value',x=>receive(x.val()),e=>{error=e.code||e.message;loaded=false;connection();refreshDisabled();});
 }catch(e){error=e.message;connection();}}
const requested=new URLSearchParams(location.search).get('view');renderPublic();connect();if(requested==='admin')openLogin('admin');else if(requested==='jury')openLogin('jury');else if(requested==='tbi'){document.body.classList.add('tbi');$('exitTbi').hidden=false;}setInterval(tick,250);
