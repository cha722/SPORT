
'use strict';

const $ = id => document.getElementById(id);

const CLASSES = ['4A','4B','4C','4D'];
const COLORS = ['#007bb6','#f15b2b','#009459','#b38a00'];

const TEAMS = CLASSES.flatMap(c => [
    c + '-01',
    c + '-02'
]);

const STATIONS = [
    'Basketball',
    'Relais',
    'Précision',
    'Énigmes',
    'Observation',
    'Coopération'
];

// PLANNING DES SIX ROTATIONS

const ROUNDS = [
    ['A1 B1','A2 B2','C1 D1','C2 D2','',''],
    ['C2 D1','C1 D2','A1 B2','A2 B1','',''],
    ['B2 D2','B1 D1','','','A2 C2','A1 C1'],
    ['A2 C1','A1 C2','','','B2 D1','B1 D2'],
    ['','','A2 D2','A1 D1','B1 C1','B2 C2'],
    ['','','B1 C2','B2 C1','A1 D2','A2 D1']
];

const expand = t => '4' + t[0] + '-0' + t[1];
const short = t => t[1] + t[4];
const label = c => '4e ' + c[1];

const defaultPlan = ROUNDS.flatMap((row,r) =>
    row.flatMap((p,s) => p ? [{
        id: `${r}-${s}`,
        r,
        s,
        teams: p.split(' ').map(expand)
    }] : [])
);

const defaultById=Object.fromEntries(defaultPlan.map(m=>[m.id,m]));
const slotIds=Array.from({length:36},(_,i)=>Math.floor(i/6)+'-'+i%6);
const modes={planned:'Planning modifiable',flex:'Choix libre ou QR',scan:'QR codes uniquement'};
let plan=[...defaultPlan],byId={...defaultById};
const validPair=ts=>Array.isArray(ts)&&ts.length===2&&ts.every(t=>TEAMS.includes(t))&&ts[0].slice(0,2)!==ts[1].slice(0,2);
const samePair=(x,y)=>validPair(x)&&validPair(y)&&x.every(t=>y.includes(t));
function normalizeSlots(raw){
    const out={};
    for(const id of slotIds){
        const x=raw?.[id];
        if(x?.skip===true)out[id]={skip:true};
        else if(validPair(x?.teams))out[id]={teams:[...x.teams]};
    }
    return out;
}
function plannedSlot(s,id){
    if(!slotIds.includes(id))return null;
    const x=s.slots?.[id];
    if(x?.skip)return null;
    if(validPair(x?.teams)){const [r,station]=id.split('-').map(Number);return {id,r,s:station,teams:[...x.teams]};}
    return defaultById[id]||null;
}
function resultMatch(s,id){
    const m=s.matches?.[id];
    if(m&&validPair(m.teams)&&Number.isInteger(m.station)&&m.station>=0&&m.station<6&&Number.isInteger(m.rotation)&&m.rotation>=0&&m.rotation<6)return {id,r:m.rotation,s:m.station,teams:[...m.teams]};
    return plannedSlot(s,id);
}
function activeTeam(s,t){return !s.absent?.[t];}
function recordedAt(s,t,station,ignore=''){
    return Object.keys(s.matches||{}).some(id=>{const m=resultMatch(s,id);return id!==ignore&&m?.s===station&&m.teams.includes(t);});
}
function activePlan(s){return slotIds.map(id=>plannedSlot(s,id)).filter(Boolean);}
function availableSlot(s,m){return !!m&&!s.matches[m.id]&&m.teams.every(t=>activeTeam(s,t)&&!recordedAt(s,t,m.s));}
function plannedPending(s){return activePlan(s).filter(m=>availableSlot(s,m));}
function rebuildPlan(s){
    const played=Object.keys(s.matches).map(id=>resultMatch(s,id)).filter(Boolean);
    plan=[...played,...activePlan(s).filter(m=>!s.matches[m.id])].sort((a,b)=>a.r-b.r||a.s-b.s||a.id.localeCompare(b.id));
    byId=Object.fromEntries(plan.map(m=>[m.id,m]));
}
function expectedTotal(s){return Object.keys(s.matches).length+plannedPending(s).length;}
function freeMatch(s,station,teams){
    if(!validPair(teams)||!Number.isInteger(station)||station<0||station>5)return null;
    const ts=[...teams].sort();
    return activePlan(s).find(m=>m.s===station&&samePair(m.teams,ts)&&!s.matches[m.id])||{id:'f-'+station+'-'+ts.join('-'),r:round(s),s:station,teams:ts};
}
function freeIssue(s,m){
    if(!m||!validPair(m.teams))return 'Identifiez deux équipes de classes différentes.';
    if(s.phase==='finished')return 'La compétition est clôturée.';
    if(s.matches[m.id])return 'Ce duel est déjà enregistré.';
    if(m.teams.some(t=>!activeTeam(s,t)))return 'Une équipe est déclarée absente.';
    if(m.teams.some(t=>recordedAt(s,t,m.s)))return 'Une équipe a déjà marqué à cette station. Demandez une correction à l’administration.';
    return '';
}
function recordResult(s,m,winner,at){
    if(!m||!(winner==='draw'||m.teams.includes(winner)))return 'Résultat invalide.';
    const error=freeIssue(s,m);if(error)return error;
    s.matches[m.id]={winner,at,teams:[...m.teams],station:m.s,rotation:m.r};
    return '';
}

const DURATION = 2520;
const DEFAULT_SCORING={win:100,draw:50,loss:25};
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const validPoint=x=>Number.isInteger(x)&&x>=0&&x<=1000;
const normalizeScoring=x=>Object.fromEntries(Object.entries(DEFAULT_SCORING).map(([k,v])=>[k,validPoint(x?.[k])?x[k]:v]));
const normalizeDuration=x=>Number.isFinite(x)?clamp(Math.round(x),60,10800):DURATION;
const FORMAT = 'duels-v1';
const EMAIL = 'admin@cpf.edu.lb';

// LES HUIT QR CODES ORIGINAUX

const qrBits = [
    'f9Y/KAh2ad0uo9t1dYOo4F/1B/AAVQ4pJxjIU3xKIhh1NQFW/R/bDMIlXWm6S0h1VdYgov1XTQE=',
    'f8c/SAp2Sd2uqNt1dYOa4F/1B8gA0e0TdsM6K6ffcAxOpwHi0N9sCeJsXU2zi5N3MY0gMfkX3wE=',
    'f9U/SAt2ad2ur9s1dYOa4F/1B+gA0etTZcNWO6fdsrw+pwHq0F9tCcJsXU2yC4N3KYkg8vk35wE=',
    'f84/aAp2Vd2uq9tFdYOc4F/1BwgAQW+Ow+fXX7sdvQ+vnwEq4B+rCBLaXa6qi4904fggPPoXaQA=',
    'f8g/aAt2Yd0uoNs1dYOk4F/1B+AAVQoJ5Ri0UXxHI6gvNQFa/R/aDNIlXW+6i3h1XdQg4f1XdQE=',
    'f9w/aAp2Kd0uqdt1dYOg4F/1B/AAVQyJ0RjwRfyb45hdNQFa/R/bDNIlXW+6C3h1VdQg4P1XdQE=',
    'f8o/aAt2Pd2uqdsldYOQ4F/1BzgAQW1uIufjWbuOfr+unwEq4J+rCALaXaiqS590+fog/PpXaQA=',
    'f98/SAh2Rd0uqtuldYO24F/1B6AAxYZUtE19+9ZSto3cnwEK6N9xDqJwXcSxyx109fog9fiX3wE='
];

// ÉTAT DE LA COMPÉTITION

const blank = () => ({
    format: FORMAT,
    duration: DURATION,
    remaining: DURATION,
    scoring:{...DEFAULT_SCORING},mode:'planned',slots:{},absent:{},
    endAt: null,
    phase: 'ready',
    epoch:0,revision:0,
    podium:null,
    matches: {}
});

let state = blank(),
    initialized = false,
    legacy = false,
    connected = false,
    loaded = false,
    writing = false,
    jury = false,
    offset = 0;

let auth = null,
    ref = null,
    problem = '',
    selected = new Set(),
    lastRaw = '',
    lastSeen = 0,
    stream = null,
    token = 0,
    detector = null,
    frames = 0;

let loginTab = 'Scan';
let adminUnlocked=false,freeTeams=[];
let scoreBaseline=false, celebrationQueue=[], celebrationRunning=false;
let lastRound = -1;

const view = new URLSearchParams(
    location.search
).get('view');

const now = () => Date.now() + offset;

const remaining = (s = state) =>
    s.phase === 'running' && s.endAt
        ? Math.max(
            0,
            Math.min(
                s.duration,
                Math.ceil((s.endAt - now()) / 1000)
            )
        )
        : s.remaining;

const phase = (s = state) =>
    s.phase === 'running' && remaining(s) === 0
        ? 'finished'
        : s.phase;

const round = (s = state) =>
    Math.min(
        5,
        Math.max(
            0,
            Math.floor(
                (s.duration - remaining(s))*6/s.duration
            )
        )
    );

const fmt = n =>
    `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;

const canWrite = () =>
    loaded &&
    connected &&
    jury &&
    auth?.currentUser?.email === EMAIL &&
    !writing;

function normalize(raw) {
    const s = blank();

    if (raw?.format !== FORMAT) return s;

    s.phase = [
        'ready','running','paused','finished'
    ].includes(raw.phase)
        ? raw.phase
        : 'ready';

    s.epoch=Number.isSafeInteger(raw.epoch)&&raw.epoch>=0?raw.epoch:0;
    s.revision=Number.isSafeInteger(raw.revision)&&raw.revision>=0?raw.revision:0;
    s.duration=normalizeDuration(raw.duration);
    s.remaining=clamp(Number.isFinite(raw.remaining)?Math.round(raw.remaining):s.duration,0,s.duration);
    s.scoring=normalizeScoring(raw.scoring);
    s.mode=Object.hasOwn(modes,raw.mode)?raw.mode:'planned';s.slots=normalizeSlots(raw.slots);
    s.absent=Object.fromEntries(TEAMS.filter(t=>raw.absent?.[t]===true).map(t=>[t,true]));

    s.endAt = Number(raw.endAt) || null;

    for(const [id,m] of Object.entries(raw.matches||{})){
        if(!m||!Number.isFinite(m.at))continue;
        const base=defaultById[id]||plannedSlot(s,id);
        const explicit=validPair(m.teams)&&Number.isInteger(m.station)&&m.station>=0&&m.station<6&&Number.isInteger(m.rotation)&&m.rotation>=0&&m.rotation<6;
        if(!explicit&&!base)continue;
        const teams=explicit?[...m.teams]:[...base.teams],station=explicit?m.station:base.s,rotation=explicit?m.rotation:base.r;
        const validId=slotIds.includes(id)?id===rotation+'-'+station:id==='f-'+station+'-'+[...teams].sort().join('-');
        if(!validId||!(m.winner==='draw'||teams.includes(m.winner)))continue;
        s.matches[id]={winner:m.winner,at:m.at,teams,station,rotation};
        if(m.custom&&teams.every(t=>validPoint(m.custom[t])))s.matches[id].custom=Object.fromEntries(teams.map(t=>[t,m.custom[t]]));
    }

    const p=raw.podium;
    if(s.phase==='finished'&&p&&Number.isFinite(p.at)&&p.signature===podiumSignature(s)&&Object.keys(s.matches).length)s.podium={at:p.at,signature:p.signature};
    return s;
}

function receive(raw) {
    const old=state.matches,oldMode=state.mode,next=normalize(raw);
    if(initialized&&raw?.format===FORMAT&&next.revision>0&&next.revision<state.revision)return;
    const fresh=scoreBaseline&&initialized&&raw?.format===FORMAT
        ? Object.entries(next.matches).filter(([id,m])=>!old[id])
        : [];
    legacy=!!raw&&raw.format!==FORMAT;
    initialized=raw?.format===FORMAT;
    state=next;scoreBaseline=initialized;rebuildPlan(state);
    if(oldMode!==state.mode){freeTeams=[];selected.clear();stopCamera();}
    render();
    if(!initialized||!Object.keys(next.matches).length){celebrationQueue=[];document.getElementById('tbiConfetti')?.remove();document.getElementById('scoreCelebration')?.remove();}
    if(!$('public').hidden&&!state.podium)fresh.sort((x,y)=>x[1].at-y[1].at).forEach(([id,m])=>enqueueCelebration(id,{...m,custom:Object.fromEntries(byId[id].teams.map(t=>[t,pts(m,t)]))}));
}

function statusText() {
    return problem || (
        !connected
            ? 'Hors ligne - aucune écriture'
            : !loaded
                ? 'Chargement Firebase…'
                : legacy
                    ? 'Ancienne compétition - initialisation requise'
                    : initialized
                        ? '● Firebase connecté'
                        : 'Connecté - initialise la compétition'
    );
}

function sync() {
    const t = statusText();
    $('syncLabel').textContent=connected&&loaded&&!problem?'Synchronisé':!connected?'Hors ligne':'Synchronisation';
    $('publicNotice').textContent=problem||(!connected?'Connexion indisponible. Les derniers résultats reçus restent affichés.':'');
    $('publicNotice').hidden=!$('publicNotice').textContent;

    $('adminNotice').textContent = t;
}

function feedback(text,type='') {
    $('feedback').textContent = text;
    $('feedback').className = 'feedback ' + type;
}

function adminMessage(text) {
    $('adminFeedback').textContent=text;
    $('adminFeedback').hidden=!text;
}

// ENREGISTREMENT FIREBASE

async function save(change,init=false,scope='admin') {
    if(scope==='admin'&&!adminUnlocked){adminMessage('Déverrouillez l’administration.');return false;}
    if (!canWrite() || (!initialized && !init)) {
        const m = 'Connexion ou initialisation requise. Aucun résultat enregistré.';

        feedback(m,'err');
        adminMessage(m);

        return false;
    }

    writing = true;
    controls();
    adminMessage('Enregistrement en cours…');

    let reason = '';
    const cached=initialized?state:null,expectedEpoch=state.epoch;
    let first=true;

    try {
        const result = await ref.transaction(raw => {
            reason = '';
            if(first&&!raw&&!init&&cached)raw=cached;
            first=false;

            if (init) {
                if (raw?.format === FORMAT) {
                    reason = 'Compétition déjà initialisée.';
                    return;
                }

                const initial=blank();initial.epoch=now();initial.revision=1;
                reason=change(initial)||'';
                return reason?undefined:initial;
            }

            if (raw?.format !== FORMAT) {
                reason = 'Initialisation requise.';
                return;
            }

            const s = normalize(raw);
            if(s.epoch!==expectedEpoch){reason='Le championnat a été réinitialisé. Rechoisissez la rencontre.';return;}
            const revision=s.revision;
            reason = change(s) || '';

            if (reason) return;
            if(s.podium&&(s.phase!=='finished'||s.podium.signature!==podiumSignature(s)))s.podium=null;
            s.revision=revision+1;
            return s;

        },undefined,false);

        if(result.committed&&result.snapshot.exists()&&Number(result.snapshot.val()?.revision||0)>state.revision)receive(result.snapshot.val());

        if (!result.committed) {
            feedback(
                reason || 'Modification refusée.',
                'err'
            );

            adminMessage(
                reason || 'Modification refusée.'
            );

            return false;
        }

        adminMessage('✓ Modification enregistrée dans Firebase.');
        return true;

    } catch(e) {
        const m = 'Firebase : ' + e.message;

        feedback(m,'err');
        adminMessage(m);

        return false;

    } finally {
        writing = false;
        refreshMatchOptions(false);
        paintMatch();
        renderAdmin();
        controls();
    }
}

// NOUVELLE INTERFACE JURY

$('juryScan').classList.add('expressJury');
$('juryScan').innerHTML =
    '<div class="card stack juryExpressCard">'+
    '<div><div class="eyebrow" style="color:var(--blue)">PORTAIL JURY</div><h2>1. Choisissez votre station</h2><p id="juryModeText" class="muted"></p></div>'+
    '<label>Station du jury<select id="station">'+STATIONS.map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('')+'</select></label>'+
    '<div class="juryRotation" id="plannedControls"><label>Rencontre à enregistrer<select id="juryRound"></select></label>'+
    '<label class="checkboxline"><input type="checkbox" id="followRound"> Suivre le chrono</label></div>'+
    '<div id="freeControls" class="stack" hidden><h2>2. Identifiez les équipes</h2><div id="freeManual" class="adminSettingGrid"><label>Équipe 1<select id="freeA"></select></label><label>Équipe 2<select id="freeB"></select></label></div><button id="freeScanBtn">Scanner les deux QR codes</button><button id="freeClear" class="secondary">Nouvelle rencontre / effacer</button></div>'+
    '<p class="muted" id="juryProgress"></p><button type="button" class="secondary" id="previousPending" hidden>Autre duel</button><button type="button" class="secondary" id="jurySetup" hidden>Initialiser dans Administration</button>'+
    '<div id="matchTeams" class="matchTeams"></div>'+
    '<section id="resultPanel" class="stack"><h2>Qui a gagné ?</h2><p id="missionInfo" class="muted" role="status"></p>'+
    '<div id="resultButtons" class="stack"></div><p id="juryScoreLegend" class="muted scoreLegend">Victoire : 100 pts · Égalité : 50 pts chacun · Défaite : 25 pts</p></section>'+
    '<div id="feedback" class="feedback" role="status" aria-live="polite">Choisissez votre station, puis le résultat.</div>'+
    '<details id="optionalScanner" class="optionalScanner"><summary id="scanSummary">Scanner un QR code</summary><div class="stack scannerContent">'+
    '<p id="scanHelp" class="muted">Scannez un dossard à la fois.</p>'+
    '<div class="camera"><p id="cameraHint">Activez la caméra puis présentez le dossard.</p><video id="video" hidden muted playsinline></video><div class="target" id="target" hidden></div></div>'+
    '<div class="actions"><button id="startCamera">Activer la caméra</button><button class="secondary" id="stopCamera" disabled>Arrêter</button></div>'+
    '<label id="manualFallback">Code manuel<div class="manualrow"><input id="manual" placeholder="4C-01" autocomplete="off" autocapitalize="characters"><button id="manualBtn">OK</button></div></label>'+
    '<label>Scanner une photo<input id="photo" type="file" accept="image/*"></label><button id="clearTeam" class="ghost">Effacer les vérifications QR</button></div></details>'+
    '<p id="last" class="muted"></p></div>';
try {
    const stored=localStorage.getItem('cpfQuestJuryStation');
    if(stored!==null&&STATIONS[Number(stored)]) $('station').value=stored;
} catch(e) {}
$('optionalScanner').addEventListener('toggle',()=>{if(!$('optionalScanner').open) stopCamera();});
$('previousPending').onclick=()=>{
    const m=previousMatch();
    if(!m)return;
    $('followRound').checked=false;
    $('juryRound').value=m.id;
    clearScans();
    feedback('Duel sélectionné. Choisissez son résultat.');
};
$('jurySetup').onclick=()=>openLogin('Admin');

$('totalTeams').textContent = '8';

const heroP = document.querySelector('.hero p');

if (heroP) {
    heroP.textContent = '6 stations · 8 équipes · 24 duels';
}

$('duration').value = 42;

const adminNotice = document.createElement('p');

adminNotice.id = 'adminNotice';
adminNotice.className = 'notice';

$('juryAdmin').prepend(adminNotice);
const adminFeedback=document.createElement('p');
adminFeedback.id='adminFeedback';adminFeedback.className='feedback';adminFeedback.hidden=true;adminFeedback.setAttribute('role','status');$('juryAdmin').prepend(adminFeedback);

const schedule = document.createElement('div');

schedule.id = 'liveSchedule';
schedule.className = 'card liveSchedule';

$('stationProgress').parentElement.insertBefore(
    schedule,
    $('stationProgress')
);

function currentMatch(){
    return state.mode==='planned'?byId[$('juryRound').value]:freeMatch(state,Number($('station').value),freeTeams);
}
function clearScans(){
    selected.clear();lastRaw='';lastSeen=0;
    if(state.mode!=='planned'){freeTeams=[];syncFreeSelects();}
    paintMatch();
}
function syncFreeSelects(){
    const opts='<option value="">Choisir une équipe</option>'+TEAMS.filter(t=>activeTeam(state,t)).map(t=>'<option value="'+t+'">'+short(t)+'</option>').join('');
    ['freeA','freeB'].forEach((id,i)=>{const el=$(id);if(el.dataset.opts!==opts){el.dataset.opts=opts;el.innerHTML=opts;}el.value=freeTeams[i]||'';});
}
function updateJuryMode(){
    const free=state.mode!=='planned';
    $('juryModeText').textContent=state.mode==='planned'?'Choisissez une rencontre prévue, puis le résultat.':state.mode==='scan'?'Scannez les deux équipes présentes, puis choisissez le résultat.':'Choisissez ou scannez les deux équipes présentes.';
    $('plannedControls').hidden=free;$('freeControls').hidden=!free;$('freeManual').hidden=state.mode!=='flex';$('manualFallback').hidden=state.mode==='scan';
    $('scanSummary').textContent=free?'Scanner les dossards':'QR code facultatif';
    $('scanHelp').textContent=free?'Présentez deux QR codes de classes différentes, un à la fois.':'Scannez un dossard pour retrouver une rencontre prévue.';
    if(free){freeTeams=freeTeams.filter(t=>activeTeam(state,t));selected=new Set([...selected].filter(t=>freeTeams.includes(t)));syncFreeSelects();}
}

function teamName(t) {
    return label(t.slice(0,2))+' - Équipe '+Number(t.slice(3));
}
function stationMatches(){return plan.filter(m=>m.s===Number($('station').value)&&(state.matches[m.id]||availableSlot(state,m)));}
function previousMatch(){return stationMatches().find(m=>!state.matches[m.id]&&m.id!==$('juryRound').value);}
function refreshMatchOptions(preferPending=false){
    updateJuryMode();
    const sel=$('juryRound'),before=sel.value,ms=stationMatches();
    if(state.mode!=='planned'){
        $('juryProgress').textContent=Object.values(state.matches).filter(m=>m.station===Number($('station').value)).length+' duel(s) validé(s) à cette station';return;
    }
    const key=ms.map(m=>m.id+':'+m.teams.join(',')+':'+!!state.matches[m.id]).join('|');
    if(sel.dataset.optionsKey!==key){sel.dataset.optionsKey=key;sel.innerHTML=ms.map(m=>'<option value="'+m.id+'">R'+(m.r+1)+' · '+m.teams.map(short).join(' contre ')+(state.matches[m.id]?' ✓':'')+'</option>').join('');}
    let chosen=ms.find(m=>m.id===before);
    if($('followRound').checked)chosen=ms.find(m=>m.r===round()&&!state.matches[m.id])||chosen;
    if(preferPending&&(!chosen||state.matches[chosen.id]))chosen=ms.find(m=>!state.matches[m.id])||chosen;
    chosen=chosen||ms.find(m=>!state.matches[m.id])||ms[0];
    sel.value=chosen?.id||'';
    if(before!==sel.value){selected.clear();lastRaw='';lastSeen=0;}
    $('juryProgress').textContent=ms.filter(m=>state.matches[m.id]).length+' / '+ms.length+' duels disponibles enregistrés';
}
function resultIssue(s,m){return freeIssue(s,m);}


function paintMatch() {
    const m=currentMatch(),done=m&&state.matches[m.id],teamBox=$('matchTeams'),buttons=$('resultButtons');
    const teamKey=(m?.id||'none')+'|'+(m?.teams||freeTeams).join(',')+'|'+Array.from(selected).sort().join(',');
    if(teamBox.dataset.renderKey!==teamKey){
        teamBox.dataset.renderKey=teamKey;
        teamBox.innerHTML=m?m.teams.map(t=>'<div class="teamScan '+(selected.has(t)?'scanned':'')+'" style="--team-color:'+COLORS[CLASSES.indexOf(t.slice(0,2))]+'"><strong>'+short(t)+'</strong><span>'+teamName(t)+'</span>'+(selected.has(t)?'<span>✓ QR vérifié</span>':'')+'</div>').join('<b>VS</b>') : state.mode==='planned'?'<p>Aucune rencontre disponible à cette station.</p>':'<div class="teamScan"><strong>'+(freeTeams[0]?short(freeTeams[0]):'?')+'</strong><span>Équipe 1</span></div><b>VS</b><div class="teamScan"><strong>?</strong><span>Équipe 2</span></div>';
    }
    const key=(m?.id||'none')+'|'+(m?.teams||[]).join(',')+'|'+matchSignature(done)+'|'+JSON.stringify(state.scoring);
    if(buttons.dataset.renderKey!==key){
        buttons.dataset.renderKey=key;
        if(!m)buttons.innerHTML='';
        else if(done)buttons.innerHTML='<div class="resultSaved"><strong>✓ Résultat enregistré</strong><p>'+(done.winner==='draw'?'Égalité':'Victoire de '+teamName(done.winner))+'</p>'+m.teams.map(t=>'<div class="resultLine"><span>'+teamName(t)+'</span><b>+'+pts(done,t)+' pts</b></div>').join('')+'</div>';
        else {
            buttons.innerHTML=m.teams.map(t=>'<button type="button" class="winnerChoice" data-winner="'+t+'" style="--team-color:'+COLORS[CLASSES.indexOf(t.slice(0,2))]+'">Victoire de '+teamName(t)+'</button>').join('')+'<button type="button" class="secondary drawChoice" data-winner="draw">Égalité</button>';
            buttons.querySelectorAll('[data-winner]').forEach(btn=>{btn.onclick=()=>submitResult(btn.dataset.winner,m.id);});
        }
    }
    controls();
}
function controls() {
    const p=phase(),ok=canWrite()&&initialized,m=currentMatch();
    const issue=writing?'Enregistrement en cours…':!jury?'Connectez-vous au portail jury.':!loaded||!connected?'Connexion Firebase indisponible. Aucun résultat confirmé.':!initialized?'Initialisez le championnat dans Administration.':auth?.currentUser?.email!==EMAIL?'Compte non autorisé.':resultIssue(state,m);
    $('resultButtons').querySelectorAll('[data-winner]').forEach(btn=>{btn.disabled=!ok||!!issue;});
    const sc=state.scoring,legend='Victoire : '+sc.win+' pts · Égalité : '+sc.draw+' pts chacun · Défaite : '+sc.loss+' pts';
    if($('juryScoreLegend').textContent!==legend)$('juryScoreLegend').textContent=legend;
    const message=issue||'Choisissez le gagnant ou Égalité.';
    if($('missionInfo').textContent!==message)$('missionInfo').textContent=message;
    const previous=previousMatch();
    $('jurySetup').hidden=!jury||initialized;
    $('previousPending').hidden=state.mode!=='planned'||!initialized||!previous||state.phase==='finished';
    if(previous)$('previousPending').textContent='Autre duel : '+previous.teams.map(short).join(' / ')+' · R'+(previous.r+1);
    $('previousPending').disabled=writing;
    ['station','juryRound','followRound','manualBtn','clearTeam','photo','freeA','freeB','freeClear','freeScanBtn'].forEach(id=>$(id).disabled=writing);
    $('initRace').disabled=!adminUnlocked||!canWrite()||initialized;
    $('startRace').disabled=!adminUnlocked||!ok||!['ready','paused'].includes(p)||remaining()<=0;
    $('pauseRace').disabled=!adminUnlocked||!ok||p!=='running';
    $('finishRace').disabled=!adminUnlocked||!ok||state.phase==='finished';
    $('resetTimer').disabled=!ok;
    $('resetAll').disabled=!adminUnlocked||!ok;
    $('undo').disabled=!adminUnlocked||!ok||!Object.keys(state.matches).length;
    updateAdminControls();
}

// CHRONOMÈTRE ET ROTATIONS

function renderClock() {
    const p = phase();
    const r = round();
    const n = remaining();

    $('clock').textContent =
        $('adminClock').textContent =
            initialized ? fmt(n) : '--:--';

    $('clockLabel').textContent = !initialized
        ? (
            loaded
                ? 'Initialisation requise'
                : 'Connexion Firebase'
        )
        : ({
            ready: 'En attente du départ',

            running:
                `Rotation ${r+1}/6 · ${fmt(Math.max(0,n-rToEnd(r)))}`,

            paused: 'En pause',

            finished: state.phase==='finished'?'Compétition terminée':'Temps écoulé · dernières saisies ouvertes'
        }[p]);

    $('status').textContent =
        !loaded
            ? '● Connexion'
            : !connected
                ? '● Hors ligne'
                : !initialized
                    ? '● À initialiser'
                    : ({
                        ready: '● Prêt',
                        running: '● En cours',
                        paused: '● Pause',
                        finished: state.phase==='finished'?'● Terminé':'● À clôturer'
                    }[p]);

    $('status').classList.toggle(
        'live',
        connected && initialized && p === 'running'
    );

    if (lastRound !== r) {
        lastRound = r;

        if (state.mode==='planned'&&$('followRound').checked && !writing) {
            stopCamera();
            refreshMatchOptions(false);
            clearScans();
        }

        renderSchedule();
    }

    controls();
}

function rToEnd(r,s=state){return s.duration-Math.ceil(s.duration*(r+1)/6);}

function renderSchedule() {
    const r = round();

    if(state.mode!=='planned'){$('liveSchedule').innerHTML='<h2>Rencontres libres</h2><p class="muted">Les jurys identifient les équipes présentes.</p>';return;}
    $('liveSchedule').innerHTML = `
        <h2>Rotation ${r+1} / 6</h2>

        <div class="scheduleGrid">
            ${STATIONS.map((n,i) => {
                const m = plannedSlot(state,`${r}-${i}`);

                return `
                    <div>
                        <small>${n}</small>

                        <strong>
                            ${m
                                ? m.teams.map(short).join(' vs ')+(m.teams.some(t=>!activeTeam(state,t))?' (absence)':'')
                                : 'Libre'}
                        </strong>

                        ${m && state.matches[m.id]
                            ? ' ✓'
                            : ''}
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

// CLASSEMENT ET RÉSULTATS

function results() {
    return Object.entries(state.matches)
        .map(([id,m]) => ({
            ...byId[id],
            ...m
        }))
        .sort((a,b) =>
            a.at-b.at || a.id.localeCompare(b.id)
        );
}

function pts(m,t,scoring=state.scoring){
    if(validPoint(m.custom?.[t]))return m.custom[t];
    return m.winner==='draw'?scoring.draw:m.winner===t?scoring.win:scoring.loss;
}

function line(m) {
    return `
        <li>
            <span>
                R${m.r+1} ·
                ${STATIONS[m.s]} ·
                ${m.teams.map(short).join(' / ')}
            </span>

            <b>
                ${m.winner === 'draw'
                    ? 'Égalité'
                    : short(m.winner) + ' gagne'}
            </b>
        </li>
    `;
}


const scoreNumber=new Intl.NumberFormat('fr-FR');
function scoreRank(ranks,s,played){
    if(!played)return {rank:null,tag:'En attente'};
    const rank=1+ranks.filter(x=>x.p>s.p).length;
    const tied=ranks.filter(x=>x.p===s.p).length>1;
    return {rank,tag:tied?'À égalité':rank===1?'En tête':''};
}
function scoreCount(el,to,animate){
    const from=Number(el.dataset.shown);
    const target=String(to);
    if(el.dataset.target===target)return;
    el.dataset.target=target;
    const token=(el.scoreToken||0)+1;el.scoreToken=token;
    const display=n=>{el.dataset.shown=String(n);el.textContent=scoreNumber.format(n);};
    if(!animate||!Number.isFinite(from)||from===to||!window.requestAnimationFrame){display(to);return;}
    let start;
    function frame(t){
        if(el.scoreToken!==token||!el.isConnected)return;
        start??=t;
        const progress=Math.min(1,(t-start)/650);
        display(Math.round(from+(to-from)*(1-Math.pow(1-progress,3))));
        if(progress<1)window.requestAnimationFrame(frame);
    }
    window.requestAnimationFrame(frame);
}
function renderScoreCards(ranks,played){
    const root=$('ranks');
    const leader=Math.max(0,...ranks.map(s=>s.p));
    const animate=initialized&&scoreBaseline&&!$('public').hidden&&!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    ranks.forEach((s,index)=>{
        let card=root.querySelector('[data-score-class="'+s.c+'"]');
        if(!card){
            card=document.createElement('article');
            card.className='card scoreCard';card.dataset.scoreClass=s.c;
            card.innerHTML='<div class="rank scoreCardHeader"><span class="medal"></span><div class="scoreClassName"><h3></h3><span class="scoreGames"></span></div><span class="scoreRankStatus"></span></div><div class="score"><span class="scoreValue"></span><small>POINTS</small></div><div class="scoreCardMiddle"><div class="bar scoreCompareBar" aria-hidden="true"><i></i></div></div>';
            root.appendChild(card);
        }
        const order=scoreRank(ranks,s,played&&initialized);
        card.dataset.place=order.rank===null?'none':String(order.rank);
        card.style.setProperty('--class-color',s.color);
        card.querySelector('.medal').textContent=order.rank===null?'-':String(order.rank);
        card.querySelector('h3').textContent=label(s.c);
        card.querySelector('.scoreRankStatus').textContent=order.tag;
        card.querySelector('.scoreRankStatus').dataset.status=order.tag?'shown':'empty';
        card.querySelector('.scoreGames').textContent=s.n+' duel'+(s.n===1?'':'s')+' joué'+(s.n===1?'':'s');
        const bar=card.querySelector('.scoreCompareBar i');
        bar.style.width=(leader>0?100*s.p/leader:0)+'%';
        const score=card.querySelector('.score');
        score.dataset.scoreValue=String(s.p);
        const number=card.querySelector('.scoreValue');
        if(initialized)scoreCount(number,s.p,animate);
        else {number.scoreToken=(number.scoreToken||0)+1;delete number.dataset.target;delete number.dataset.shown;number.textContent='-';}
        if(root.children[index]!==card)root.insertBefore(card,root.children[index]||null);
    });
}

function render() {
    const all=results(),target=expectedTotal(state);
    $('totalTeams').textContent=String(TEAMS.filter(t=>activeTeam(state,t)).length);
    const hero=document.querySelector('.hero p');if(hero)hero.textContent='6 stations · '+TEAMS.filter(t=>activeTeam(state,t)).length+' équipes présentes · '+(state.mode==='planned'?'planning modifiable':'rencontres libres');
    const ranks = CLASSES.map((c,i) => {
        const ts = all.flatMap(m =>
            m.teams
                .filter(t => t.startsWith(c))
                .map(t => pts(m,t))
        );

        return {
            c,
            color: COLORS[i],
            n: ts.length,
            p: ts.reduce((a,b) => a+b,0)
        };

    }).sort((a,b) => b.p-a.p);

    renderScoreCards(ranks,all.length>0);

    $('stationProgress').innerHTML =
        STATIONS.map((n,i) => {
            const k = all.filter(m => m.s===i).length;

            return `
                <div class="stationbox">
                    ${n}

                    <b>${k}${state.mode==='planned'?'/'+(k+plannedPending(state).filter(m=>m.s===i).length):' duel(s)'}</b>

                    <div class="bar">
                        <i style="
                            width:${Math.min(100,k*25)}%;
                            background:#007bb6
                        "></i>
                    </div>
                </div>
            `;
        }).join('');

    $('totalMissions').textContent =
        initialized
            ? (state.mode==='planned'?`${all.length} / ${target}`:String(all.length))
            : '-';

    $('totalPoints').textContent =
        initialized
            ? ranks.reduce((a,s)=>a+s.p,0)
            : '-';

    $('feed').innerHTML =
        all.slice(-4).reverse().map(line).join('') ||
        '<li>Aucun résultat.</li>';

    $('history').innerHTML =
        all.slice().reverse().map(line).join('') ||
        '<li>Aucun résultat.</li>';

    const last = all[all.length-1];
    $('arenaLastStation').textContent=last?STATIONS[last.s]:'EN ATTENTE';
    $('arenaLastMatch').textContent=last?last.teams.map(short).join('  /  '):'Aucun duel enregistré';
    $('arenaLastResult').textContent=last?(last.winner==='draw'?'Égalité':short(last.winner)+' gagne'):'';
    $('arenaLastPoints').innerHTML=last?last.teams.map(team=>'<span style="--gain-color:'+COLORS[CLASSES.indexOf(team.slice(0,2))]+'">'+short(team)+' <b>+'+scoreNumber.format(pts(last,team))+'</b></span>').join(''):'';
    $('last').textContent = last
        ? `Dernier duel : ${last.teams.map(short).join(' / ')}`
        : 'Aucun résultat.';

    const top = ranks.filter(s => s.p===ranks[0].p);

    $('winner').hidden = true;

    $('winner').textContent =
        (
            top.length===1
                ? '🏆 Victoire : '
                : '🏆 Égalité : '
        ) +
        top.map(s=>label(s.c)).join(' / ')+' · '+all.length+' duels enregistrés';

    sync();
    renderClock();
    renderSchedule();
    if(!writing)refreshMatchOptions(false);
    paintMatch();
    renderAdmin();
    renderPodium();
}

// RECONNAISSANCE IMMÉDIATE DES ÉQUIPES

function selectTeam(raw,source='qr'){
    if(writing)return;
    if(state.mode==='scan'&&source!=='qr'){feedback('Le mode QR exige le scan du dossard.','err');return;}
    let t=String(raw||'').trim().toUpperCase().replace(/^CPFQ:\s*/,'');if(/^[A-D][12]$/.test(t))t=expand(t);
    if(!TEAMS.includes(t)){feedback('QR non reconnu. Utilisez un dossard CPF QR QUEST.','err');return;}
    if(!activeTeam(state,t)){feedback(short(t)+' est déclarée absente.','err');return;}
    if(state.mode!=='planned'){
        const station=Number($('station').value);
        if(recordedAt(state,t,station)){feedback(short(t)+' a déjà marqué à cette station.','err');return;}
        if(freeTeams.includes(t))return;
        if(freeTeams.length===2){feedback('Deux équipes sont déjà identifiées. Effacez pour une nouvelle rencontre.','err');return;}
        if(freeTeams.length===1&&!validPair([freeTeams[0],t])){feedback('Choisissez une équipe d’une autre classe.','err');return;}
        freeTeams.push(t);selected.add(t);syncFreeSelects();paintMatch();navigator.vibrate?.(45);
        feedback('✓ '+short(t)+(freeTeams.length===2?' - Choisissez le résultat.':' - Scannez la deuxième équipe.'),'ok');
        if(freeTeams.length===2){stopCamera();$('optionalScanner').open=false;}
        return;
    }
    let m=currentMatch();
    if(!m||!m.teams.includes(t)||state.matches[m.id]){
        if(selected.size&&m&&!state.matches[m.id]){feedback('Ce QR ne correspond pas au duel. Demandez le mode libre ou effacez les scans.','err');return;}
        const candidate=stationMatches().find(x=>availableSlot(state,x)&&x.teams.includes(t));
        if(!candidate){feedback(short(t)+' : aucune rencontre prévue ici.','err');return;}
        $('followRound').checked=false;$('juryRound').value=candidate.id;clearScans();m=candidate;
    }
    if(selected.has(t))return;selected.add(t);paintMatch();navigator.vibrate?.(45);feedback('✓ '+short(t)+' vérifiée. Choisissez le résultat.','ok');
    if(selected.size===2){stopCamera();$('optionalScanner').open=false;}
}
async function submitResult(winner,matchId){
    if(writing)return false;
    const m=currentMatch(),mode=state.mode;
    if(!m||m.id!==matchId||!(winner==='draw'||m.teams.includes(winner))){feedback('Vérifiez les équipes.','err');return false;}
    const issue=resultIssue(state,m);
    if(issue||!canWrite()||!initialized){feedback(issue||'Connexion Firebase requise.','err');return false;}
    if(mode==='scan'&&!m.teams.every(t=>selected.has(t))){feedback('Scannez les deux dossards.','err');return false;}
    stopCamera();$('optionalScanner').open=false;feedback('Enregistrement en cours…');
    const ok=await save(s=>{
        if(s.mode!==mode)return 'Le mode a changé. Identifiez de nouveau les équipes.';
        const actual=mode==='planned'?plannedSlot(s,m.id):freeMatch(s,m.s,m.teams);
        if(!actual||!samePair(actual.teams,m.teams))return 'Le planning a changé. Choisissez le nouveau duel.';
        return recordResult(s,actual,winner,now());
    },false,'jury');
    if(ok){
        const saved=Object.keys(state.matches).find(id=>{const x=resultMatch(state,id);return x?.s===m.s&&samePair(x.teams,m.teams);});
        if(saved)showCelebration(saved,state.matches[saved],true);
        clearScans();if(mode==='planned')refreshMatchOptions(true);paintMatch();
        feedback('✓ '+m.teams.map(short).join(' / ')+' - Résultat enregistré. Vous pouvez continuer.','ok');navigator.vibrate?.(70);
    }
    return ok;
}


// SCANNER QR RAPIDE

try {
    if ('BarcodeDetector' in window) {
        detector = new BarcodeDetector({
            formats: ['qr_code']
        });
    }
} catch(e) {}

let ctx=null;
try{ctx=$('canvas').getContext('2d',{willReadFrequently:true});}catch(e){}

function decode(src,w,h,full=false) {
    if (!window.jsQR || !ctx || !w || !h) return '';

    const crop = full ? 1 : 0.76;

    const sw = Math.round(w*crop);
    const sh = Math.round(h*crop);

    const scale = Math.min(
        1,
        (full?1280:720)/Math.max(sw,sh)
    );

    const c = $('canvas');

    const dw = Math.max(1,Math.round(sw*scale));
    const dh = Math.max(1,Math.round(sh*scale));

    if (c.width!==dw) c.width=dw;
    if (c.height!==dh) c.height=dh;

    ctx.drawImage(
        src,
        (w-sw)/2,
        (h-sh)/2,
        sw,
        sh,
        0,
        0,
        dw,
        dh
    );

    const d = ctx.getImageData(0,0,dw,dh);

    return window.jsQR(
        d.data,
        dw,
        dh,
        {
            inversionAttempts: 'dontInvert'
        }
    )?.data || '';
}

async function scanLoop(k) {
    if (k!==token || !stream) return;

    let raw = '';

    const v = $('video');

    try {
        if (v.readyState>=2 && v.videoWidth) {
            if (detector) {
                try {
                    raw =
                        (await detector.detect(v))[0]?.rawValue ||
                        '';
                } catch(e) {
                    detector=null;
                }
            }

            if (k!==token) return;

            if (!raw) {
                raw = decode(
                    v,
                    v.videoWidth,
                    v.videoHeight,
                    ++frames%3===0
                );
            }
        }
    } catch(e) {
        feedback('Lecture QR : '+e.message,'err');
    }

    if (k!==token) return;

    if (raw) {
        if (
            raw!==lastRaw ||
            Date.now()-lastSeen>800
        ) {
            lastRaw=raw;
            selectTeam(raw);
        }

        lastSeen=Date.now();
    }

    if(k===token&&stream)setTimeout(()=>scanLoop(k),100);
}

async function startCamera() {
    if (!jury) return;

    if (!navigator.mediaDevices?.getUserMedia) {
        feedback(
            'Caméra indisponible. Utilise HTTPS ou le code manuel.',
            'err'
        );

        return;
    }

    if (!detector && (!window.jsQR||!ctx)) {
        feedback(
            'Lecteur QR absent. Vérifie la publication GitHub.',
            'err'
        );

        return;
    }

    stopCamera();

    const k = ++token;

    $('startCamera').disabled=true;
    $('stopCamera').disabled=false;
    feedback('Ouverture de la caméra…');

    try {
        const s = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: {
                    ideal: 'environment'
                },
                width: {
                    ideal: 1280
                },
                height: {
                    ideal: 720
                }
            },
            audio: false
        });

        if (k!==token || !jury) {
            s.getTracks().forEach(t=>t.stop());
            return;
        }

        stream=s;

        const v=$('video');

        v.srcObject=s;
        v.hidden=false;

        $('cameraHint').hidden=true;
        $('target').hidden=false;

        await v.play();

        if (k!==token) return;

        $('stopCamera').disabled=false;

        feedback(
            'Caméra active : présente un QR bien éclairé.'
        );

        scanLoop(k);

        try {
            const track=s.getVideoTracks()[0];

            if (
                track?.getCapabilities?.()
                    .focusMode?.includes('continuous')
            ) {
                track.applyConstraints({
                    advanced: [{
                        focusMode: 'continuous'
                    }]
                }).catch(()=>{});
            }
        } catch(e) {}

    } catch(e) {
        if (k===token) {
            stopCamera();

            feedback(
                'Caméra : '+e.message+
                ' - utilise le code manuel ou une photo.',
                'err'
            );
        }
    }
}

function stopCamera() {
    token++;

    stream?.getTracks().forEach(t=>t.stop());

    stream=null;

    $('video').srcObject=null;
    $('video').hidden=true;

    $('target').hidden=true;
    $('cameraHint').hidden=false;

    $('startCamera').disabled=false;
    $('stopCamera').disabled=true;

    lastRaw='';
    lastSeen=0;
}

$('startCamera').onclick=startCamera;
$('stopCamera').onclick=stopCamera;

$('clearTeam').onclick=()=>{
    clearScans();
    feedback('Prêt à scanner.');
};

$('manualBtn').onclick=()=>{
    selectTeam($('manual').value,'manual');
    $('manual').value='';
};

$('manual').onkeydown=e=>{
    if (e.key==='Enter') {
        e.preventDefault();
        $('manualBtn').click();
    }
};

// SCAN DEPUIS UNE PHOTO

$('photo').onchange=async()=>{
    const context=()=>[state.mode,$('station').value,$('juryRound').value,freeTeams.join(','),state.epoch].join('|');
    const photoContext=context();
    const file=$('photo').files[0];

    if (!file) return;

    stopCamera();

    const u=URL.createObjectURL(file);

    try {
        const img=new Image();

        img.src=u;

        await img.decode();

        if (!jury || context()!==photoContext) return;

        let raw='';

        if (detector) {
            try {
                raw=
                    (await detector.detect(img))[0]?.rawValue ||
                    '';
            } catch(e) {}
        }

        if (!raw) {
            raw=decode(
                img,
                img.naturalWidth,
                img.naturalHeight,
                true
            );
        }

        if (!jury || context()!==photoContext) return;
        if (raw) {
            selectTeam(raw);
        } else {
            feedback(
                'QR illisible sur la photo.',
                'err'
            );
        }

    } catch(e) {
        feedback(e.message,'err');

    } finally {
        URL.revokeObjectURL(u);
        $('photo').value='';
    }
};

$('station').onchange=()=>{
    stopCamera();
    try{localStorage.setItem('cpfQuestJuryStation',$('station').value);}catch(e){}
    $('juryRound').dataset.optionsKey='';freeTeams=[];selected.clear();
    refreshMatchOptions(true);
    clearScans();feedback('Station sélectionnée : '+STATIONS[Number($('station').value)]+'.');
};

$('juryRound').onchange=()=>{
    stopCamera();
    $('followRound').checked=false;
    clearScans();
};

$('followRound').onchange=()=>{
    if ($('followRound').checked) {
        refreshMatchOptions(false);
        clearScans();
    }
};

$('freeScanBtn').onclick=()=>{$('optionalScanner').open=true;startCamera();};
$('freeClear').onclick=()=>{stopCamera();clearScans();feedback('Prêt pour une nouvelle rencontre.');};
['freeA','freeB'].forEach(id=>$(id).onchange=()=>{
    if(state.mode!=='flex')return;
    const pair=[$('freeA').value,$('freeB').value].filter(Boolean);
    if(pair.length===2&&!validPair(pair)){feedback('Choisissez deux classes différentes.','err');freeTeams=[];syncFreeSelects();paintMatch();return;}
    freeTeams=pair;selected.clear();paintMatch();
});
// GÉNÉRATION DES HUIT DOSSARDS

$('qrCards').innerHTML=TEAMS.map((t,k)=>{
    let b;
    try { b=atob(qrBits[k]); if(b.length!==56) throw Error('QR invalide'); }
    catch(e) { return '<div class="qr"><strong>'+t+'</strong><p>QR indisponible. Utilisez le code manuel.</p></div>'; }

    let d='';

    for(let i=0;i<441;i++) {
        if(b.charCodeAt(i>>3)&(1<<(i&7))) {
            d+=`M${i%21+4} ${Math.floor(i/21)+4}h1v1h-1z`;
        }
    }

    return `
        <div class="qr">
            <strong>
                ${label(t.slice(0,2))} · ${short(t)}
            </strong>

            <svg
                viewBox="0 0 29 29"
                shape-rendering="crispEdges"
            >
                <rect
                    width="29"
                    height="29"
                    fill="white"
                />

                <path d="${d}" fill="black"/>
            </svg>

            <b>${t}</b>
        </div>
    `;
}).join('');

$('print').onclick=()=>window.print();

// NAVIGATION ET CONNEXION

function exitTbi() {
    document.body.classList.remove('tbi');
    $('arenaDetails').open=true;
    document.getElementById('tbiConfetti')?.remove();
    renderPodium();

    if(document.fullscreenElement) {
        document.exitFullscreen?.().catch(()=>{});
    }
}

function showPublic() {
    stopCamera();

    $('jury').hidden=true;
    $('public').hidden=false;

    render();
}

function tab(n) {
    if(n==='Admin'&&!adminUnlocked){openAdminPin();return;}
    if(n!=='Scan') stopCamera();

    ['Scan','Cards','Admin'].forEach(x=>{
        $('jury'+x).hidden=x!==n;
    });

    document.querySelectorAll('[data-tab]')
        .forEach(b=>{
            if(b.dataset.tab==='Admin')b.hidden=!adminUnlocked;
            b.classList.toggle(
                'active',
                b.dataset.tab===n
            );
        });
}

function showJury(n) {
    exitTbi();

    $('public').hidden=true;
    $('jury').hidden=false;
    renderPodium();
    if(n==='Admin'&&!adminUnlocked){tab('Scan');openAdminPin();return;}
    tab(n);
    if(n==='Scan')refreshMatchOptions(true);
    render();
}

function openLogin(n) {
    loginTab=n;$('loginHeading').textContent=n==='Admin'?'Connexion administration':'Connexion jury';

    if(jury) {
        showJury(n);
        return;
    }

    exitTbi();

    $('login').hidden=false;
    $('password').value='';
    $('loginError').hidden=true;
}

$('juryBtn').onclick=()=>{adminUnlocked=false;openLogin('Scan');};
$('adminBtn').onclick=()=>openLogin('Admin');
function openAdminPin(){if(!jury){openLogin('Admin');return;}$('adminPin').value='';$('pinError').hidden=true;$('pinModal').hidden=false;}
$('pinClose').onclick=()=>{$('pinModal').hidden=true;if(!$('jury').hidden)tab('Scan');};
$('pinForm').onsubmit=async e=>{
    e.preventDefault();
    // UI lock only, not independent Firebase authentication.
    let ok=false;
    try{const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode($('adminPin').value));ok=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')==='03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4';}catch(err){}
    $('adminPin').value='';if(!ok){$('pinError').hidden=false;return;}
    if(!jury)return;adminUnlocked=true;$('pinModal').hidden=true;showJury('Admin');
};
$('adminLock').onclick=()=>{adminUnlocked=false;tab('Scan');};

$('publicBtn').onclick=()=>{
    exitTbi();
    showPublic();
};

$('tbiBtn').onclick=()=>{
    showPublic();

    document.body.classList.add('tbi');
    $('arenaDetails').open=false;
    window.scrollTo?.(0,0);
    renderPodium();

    document.documentElement
        .requestFullscreen?.()
        .catch(()=>{});
};

$('exitTbi').onclick=exitTbi;

$('closeLogin').onclick=()=>{
    $('login').hidden=true;
};

document.querySelectorAll('[data-tab]')
    .forEach(b=>{
        b.onclick=()=>tab(b.dataset.tab);
    });

$('loginForm').onsubmit=async e=>{
    e.preventDefault();

    const btn=e.currentTarget.querySelector('[type=submit]');

    btn.disabled=true;

    $('loginError').hidden=true;

    try {
        if(!auth) throw Error('Firebase non chargé.');

        await auth.signInWithEmailAndPassword(
            EMAIL,
            $('password').value
        );

        $('password').value='';

        jury=auth.currentUser?.email===EMAIL;

        if(!jury) throw Error('Compte non autorisé.');

        $('login').hidden=true;

        showJury(loginTab);

    } catch(err) {
        $('loginError').textContent=err.message;
        $('loginError').hidden=false;

    } finally {
        btn.disabled=false;
    }
};

$('logout').onclick=async()=>{
    stopCamera();

    jury=false;adminUnlocked=false;$('pinModal').hidden=true;

    clearScans();
    showPublic();

    try {
        await auth?.signOut();

    } catch(e) {
        adminMessage(e.message);
    }
};

// ADMINISTRATION

$('initRace').onclick=()=>{
    if (
        legacy &&
        !confirm(
            'Remplacer les anciens résultats par le nouveau championnat ? Exporte les anciennes données dans Firebase avant de confirmer.'
        )
    ) return;

    const seconds=readDuration();
    if(seconds===null)return adminMessage('Choisissez une durée de 1 à 180 minutes.');
    return save(s=>{s.duration=seconds;s.remaining=seconds;},true);
};

$('startRace').onclick=()=>save(s=>{
    if(!['ready','paused'].includes(phase(s))||remaining(s)<=0) {
        return 'Départ impossible.';
    }

    s.endAt=now()+s.remaining*1000;
    s.phase='running';
});

$('pauseRace').onclick=()=>save(s=>{
    if(phase(s)!=='running') {
        return 'Chrono non actif.';
    }

    s.remaining=remaining(s);
    s.endAt=null;
    s.phase='paused';
});

$('finishRace').onclick=()=>{
    const missing=state.mode==='planned'?plannedPending(state).length:0;
    if(confirm(missing?'Il reste '+missing+' duel(s) non enregistré(s). Clôturer quand même ? Les jurys ne pourront plus saisir de résultats.':'Clôturer les scores ? Le podium pourra ensuite être lancé.')) {
        return save(s=>{
            s.remaining=0;
            s.endAt=null;
            s.phase='finished';
        });
    }
};

$('resetTimer').onclick=()=>{
    if(confirm('Remettre le chrono à sa durée totale, sans supprimer les résultats ?')) {
        return save(s=>{if(s.phase==='finished')return 'Rouvrez la compétition avant de régler le chrono.';s.remaining=s.duration;s.endAt=null;s.phase='ready';});
    }
};

$('undo').onclick=()=>{
    if(confirm('Annuler le dernier duel (les deux scores) ?')) {
        return save(s=>{
            const ids=Object.keys(s.matches).sort(
                (a,b)=>
                    s.matches[b].at-s.matches[a].at ||
                    b.localeCompare(a)
            );

            if(!ids.length) return 'Aucun duel.';

            delete s.matches[ids[0]];
        });
    }
};

$('resetAll').onclick=()=>{
    if(confirm('Effacer tous les résultats du championnat ?')) {
        return save(s=>{
            const duration=s.duration,scoring=s.scoring,mode=s.mode,slots=s.slots,absent=s.absent;
            const epoch=s.epoch+1;
            Object.assign(s,blank(),{duration,remaining:duration,scoring,mode,slots,absent,epoch});
        });
    }
};

// EXPORTATION DES RÉSULTATS

$('exportCsv').onclick=()=>{
    const csv=
        'Rotation;Station;Equipe;Points\n'+
        results().flatMap(m=>
            m.teams.map(t=>[
                m.r+1,
                STATIONS[m.s],
                t,
                pts(m,t)
            ].join(';'))
        ).join('\n');

    const u=URL.createObjectURL(
        new Blob(
            ['\uFEFF'+csv],
            {
                type: 'text/csv;charset=utf-8'
            }
        )
    );

    const a=document.createElement('a');

    a.href=u;
    a.download='CPF-QR-QUEST.csv';

    a.click();

    setTimeout(()=>URL.revokeObjectURL(u),1000);
};

function url(v) {
    const u=new URL(location.href);

    u.search='';

    if(v) u.searchParams.set('view',v);

    return u.href;
}

$('openDisplay').onclick=()=>{
    window.open(url('tbi'),'_blank','noopener');
};

$('copyShared').onclick=async()=>{
    try {
        await navigator.clipboard.writeText(url('jury'));
        adminMessage('✓ Lien du portail jury copié.');

    } catch(e) {
        prompt('Copie ce lien jury :',url('jury'));
    }
};

// CONNEXION FIREBASE EN TEMPS RÉEL

function connectCloud() {
    try {
        if(!window.CPF_FIREBASE_CONFIG?.apiKey) {
            throw Error(
                'Configuration GitHub Actions absente.'
            );
        }

        if(!window.firebase) {
            throw Error('SDK Firebase absent.');
        }

        const app=window.firebase.apps.length
            ? window.firebase.app()
            : window.firebase.initializeApp(
                window.CPF_FIREBASE_CONFIG
            );

        auth=app.auth();

        const db=app.database();

        ref=db.ref('cpfQuestOfficial/state');

        auth.onAuthStateChanged(u=>{
            jury=u?.email===EMAIL;if(!jury){adminUnlocked=false;$('pinModal').hidden=true;}

            if(jury&&!$('login').hidden) {
                $('login').hidden=true;

                showJury(loginTab);

            } else if(!jury&&!$('jury').hidden) {
                showPublic();
            }

            controls();
        });

        db.ref('.info/serverTimeOffset')
            .on('value',s=>{
                offset=s.val()||0;
            });

        db.ref('.info/connected')
            .on('value',s=>{
                connected=s.val()===true;

                sync();
                renderClock();
            });

        ref.on(
            'value',

            s=>{
                loaded=true;
                problem='';

                receive(s.val());
            },

            e=>{
                loaded=false;
                problem='Firebase : '+e.message;

                sync();
                controls();
            }
        );

    } catch(e) {
        problem=e.message;
        sync();
    }
}


function enqueueCelebration(id,m){
    celebrationQueue.push({id,m});
    if(!celebrationRunning)nextCelebration();
}
function nextCelebration(){
    if(!celebrationQueue.length){celebrationRunning=false;return;}
    celebrationRunning=true;
    const {id,m}=celebrationQueue.shift();
    if(!$('public').hidden && !state.podium && state.matches[id]?.winner===m.winner)showCelebration(id,m,false);
    setTimeout(nextCelebration,document.body.classList.contains('tbi')?3450:2200);
}
// Full-screen TBI confetti, isolated from score and timer logic.
function launchTbiConfetti(finale=false){
    if(!$('public')||$('public').hidden||!document.body.classList.contains('tbi'))return false;
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return false;
    document.getElementById('tbiConfetti')?.remove();
    const canvas=document.createElement('canvas');
    canvas.id='tbiConfetti';canvas.setAttribute('aria-hidden','true');
    let pen;try{pen=canvas.getContext('2d');}catch(e){return false;}
    if(!pen||!window.requestAnimationFrame)return false;
    const w=Math.max(1,window.innerWidth||document.documentElement.clientWidth||1280);
    const h=Math.max(1,window.innerHeight||document.documentElement.clientHeight||720);
    const scale=Math.min(window.devicePixelRatio||1,1.5,1920/w,1080/h);
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    const duration=finale?5100:3200;
    const palette=['#007bb6','#ffcf16','#f15b2b','#009459','#65c6ee','#ffe38a','#ffffff'];
    const particles=Array.from({length:finale?230:125},(_,i)=>{
        const side=i%2===0?1:-1,fall=i%5===0;
        return {x:fall?Math.random()*w:side===1?-15:w+15,
          y:fall?-20:h*(.67+Math.random()*.16),
          vx:fall?(Math.random()-.5)*90:side*w*(.12+Math.random()*.27),
          vy:fall?60+Math.random()*120:-h*(.65+Math.random()*.55),
          size:7+Math.random()*12,spin:(Math.random()-.5)*10,angle:Math.random()*Math.PI*2,
          color:palette[i%palette.length],delay:Math.random()*(finale?.9:.32),
          shape:i%7===0?'star':i%3===0?'circle':'ribbon'};
    });
    document.body.appendChild(canvas);
    let start;
    function frame(stamp){
        if(!canvas.isConnected)return;
        if(!$('public')||$('public').hidden||!document.body.classList.contains('tbi')){canvas.remove();return;}
        start??=stamp;
        const elapsed=stamp-start;
        if(elapsed>=duration){canvas.remove();return;}
        pen.setTransform(scale,0,0,scale,0,0);pen.clearRect(0,0,w,h);
        const t=elapsed/1000,alpha=Math.min(1,(duration-elapsed)/650);
        for(const p of particles){
            const age=t-p.delay;if(age<0)continue;
            const x=p.x+p.vx*age+Math.sin(age*3+p.angle)*15;
            const y=p.y+p.vy*age+h*.27*age*age;
            if(y>h+35||x< -80||x>w+80)continue;
            pen.save();pen.globalAlpha=alpha;pen.translate(x,y);pen.rotate(p.angle+p.spin*age);
            pen.fillStyle=p.color;
            const s=p.size;
            if(p.shape==='star'){
                pen.beginPath();
                for(let j=0;j<10;j++){const radius=j%2?s*.42:s;const angle=-Math.PI/2+j*Math.PI/5;const xx=Math.cos(angle)*radius,yy=Math.sin(angle)*radius;if(j===0)pen.moveTo(xx,yy);else pen.lineTo(xx,yy);}
                pen.closePath();pen.fill();
            }else if(p.shape==='circle'){
                pen.beginPath();pen.arc(0,0,s*.45,0,Math.PI*2);pen.fill();
            }else{
                const flip=Math.max(.15,Math.abs(Math.cos(age*5+p.angle)));
                pen.fillRect(-s*.45,-s*.65,s*.9*flip,s*1.3);
            }
            pen.restore();
        }
        window.requestAnimationFrame(frame);
    }
    window.requestAnimationFrame(frame);
    return true;
}

function showCelebration(id,m,local=false){
    const match=byId[id];
    if(!match)return;
    const prior=document.getElementById('scoreCelebration');
    prior?.remove();
    const box=document.createElement('aside');
    box.id='scoreCelebration';
    box.className='scoreCelebration '+(local?'juryCelebration':'publicCelebration');
    box.setAttribute('role','status');
    box.setAttribute('aria-live','polite');
    const title=m.winner==='draw'?'ÉGALITÉ':'VICTOIRE DE '+short(m.winner);
    box.innerHTML='<div class="celebrateCaption">'+(local?'✓ RÉSULTAT ENREGISTRÉ':'NOUVEAUX POINTS · '+STATIONS[match.s])+'</div><strong class="celebrateTitle">'+title+'</strong><div class="celebrateScores">'+[...match.teams].sort((a,b)=>a===m.winner?-1:b===m.winner?1:0).map(t=>'<div class="celebrateTeam '+(t===m.winner?'celebrateWinner':'')+'" style="--team-color:'+COLORS[CLASSES.indexOf(t.slice(0,2))]+'"><div class="celebrateTeamName"><span>'+teamName(t)+'</span><small>'+(m.winner==='draw'?'ÉGALITÉ':t===m.winner?'★ VICTOIRE':'DÉFAITE')+'</small></div><b>+'+scoreNumber.format(pts(m,t))+'<small> PTS</small></b></div>').join('')+'</div>';
    document.body.appendChild(box);
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if(!local&&!reduced){
        if(match.teams.some(t=>pts(m,t)>0))launchTbiConfetti();
        match.teams.forEach(t=>{
            const card=document.querySelector('[data-score-class="'+t.slice(0,2)+'"]');
            if(!card)return;
            card.classList.remove('scorePulse');
            void card.offsetWidth;card.classList.add('scorePulse');
            const score=card.querySelector('.score');
            if(score){
                card.querySelector('.gainBadge')?.remove();
                const badge=document.createElement('span');
                badge.className='gainBadge';
                badge.textContent='+'+scoreNumber.format(pts(m,t))+' pts';
                card.appendChild(badge);
                setTimeout(()=>badge.remove(),3000);
            }
            setTimeout(()=>card.classList.remove('scorePulse'),1800);
        });
        for(let i=0;i<(document.body.classList.contains('tbi')?0:16);i++){
            const piece=document.createElement('i');
            piece.className='celebrateParticle';
            piece.style.setProperty('--x',(i*47%101)+'%');
            piece.style.setProperty('--delay',(i%7)*0.045+'s');
            piece.style.setProperty('--confetti',COLORS[i%4]);
            box.appendChild(piece);
        }
    }
    setTimeout(()=>box.remove(),!local&&document.body.classList.contains('tbi')?3300:2000);
}


// ADMINISTRATION - dashboard and explicit per-duel corrections.
// State format and database path are unchanged.
let adminEditId=null,adminEditExpected=null,adminEditTeams=null;
const matchSignature=m=>m?m.winner+'|'+m.at+'|'+JSON.stringify(m.custom||null)+'|'+JSON.stringify(m.teams||[]):'none';

function adminFilteredMatches(){
    const rf=$('adminRoundFilter').value,sf=$('adminStationFilter').value;
    return plan.filter(m=>(state.mode==='planned'||!!state.matches[m.id])&&(rf==='all'||(rf==='live'?m.r===round():String(m.r)===rf))&&
        (sf==='all'||String(m.s)===sf)&&(!$('adminPendingOnly').checked||!state.matches[m.id]));
}
function adminEditIssue(s,id,expected,winner){
    const m=resultMatch(s,id);
    if(!m)return 'Rencontre inconnue.';
    if(matchSignature(s.matches[id])!==expected)return 'Ce résultat a changé sur un autre appareil. Rouvrez la rencontre.';
    if(winner===null&&!s.matches[id])return 'Aucun résultat à annuler.';
    if(winner!==null&&winner!=='draw'&&!m.teams.includes(winner))return 'Équipe non autorisée pour cette rencontre.';
    if(winner!==null&&!s.matches[id]&&m.teams.some(t=>!activeTeam(s,t)||recordedAt(s,t,m.s)))return 'Équipe absente ou déjà validée à cette station.';
    return '';
}
function applyAdminEdit(s,id,expected,winner,at,custom=null){
    const error=adminEditIssue(s,id,expected,winner);
    if(error)return error;
    if(winner===null)delete s.matches[id];
    else {
        const match=resultMatch(s,id),teams=match.teams;
        if(custom&&!teams.every(t=>validPoint(custom[t])))return 'Points invalides (0 à 1000).';
        s.matches[id]={winner,at,teams:[...teams],station:match.s,rotation:match.r};
        if(custom)s.matches[id].custom=Object.fromEntries(teams.map(t=>[t,custom[t]]));
    }
}
function openAdminEdit(id){
    const m=byId[id];
    if(!m||!initialized||!jury||!adminUnlocked)return;
    adminEditId=id;adminEditExpected=matchSignature(state.matches[id]);adminEditTeams=[...m.teams];
    const existing=state.matches[id];
    $('adminEditTitle').textContent='R'+(m.r+1)+' · '+STATIONS[m.s]+' · '+m.teams.map(short).join(' / ');
    $('adminWinnerChoice').innerHTML='<option value="">Choisir le résultat</option>'+m.teams.map(t=>'<option value="'+t+'">Victoire de '+teamName(t)+'</option>').join('')+'<option value="draw">Égalité</option>';
    $('adminWinnerChoice').value=existing?.winner||'';
    $('adminCustomPoints').checked=!!existing?.custom;
    $('adminPointsLabelA').textContent='Points '+teamName(m.teams[0]);
    $('adminPointsLabelB').textContent='Points '+teamName(m.teams[1]);
    $('adminPointsA').value=existing?pts(existing,m.teams[0]):'';
    $('adminPointsB').value=existing?pts(existing,m.teams[1]):'';
    $('adminEditor').hidden=false;
    updateAdminControls();
    $('adminEditor').scrollIntoView({block:'nearest',behavior:'smooth'});
}
function closeAdminEdit(){
    adminEditId=null;adminEditExpected=null;$('adminEditor').hidden=true;
}
async function commitAdminEdit(remove=false){
    if(!canWrite()||!initialized||!adminEditId||!adminUnlocked)return false;
    const id=adminEditId,expected=adminEditExpected,m=byId[id];
    const winner=remove?null:$('adminWinnerChoice').value;
    if(!remove&&!winner){adminMessage('Choisissez le gagnant ou Égalité.');return false;}
    const issue=adminEditIssue(state,id,expected,winner);
    if(issue){adminMessage(issue);return false;}
    const old=state.matches[id];
    const custom=!remove&&$('adminCustomPoints').checked?readCustomPoints(m):null;
    if(!remove&&$('adminCustomPoints').checked&&!custom){adminMessage('Saisissez deux nombres entiers de 0 à 1000.');return false;}
    if(remove||old||state.phase==='finished'){
        const action=remove?'Annuler le résultat':old?'Modifier le résultat':'Ajouter un résultat après clôture';
        if(!confirm(action+' de '+m.teams.map(short).join(' / ')+' ? Le classement sera recalculé.'))return false;
    }
    const teams=[...adminEditTeams];
    const ok=await save(s=>samePair(resultMatch(s,id)?.teams,teams)?applyAdminEdit(s,id,expected,winner,now(),custom):'Les équipes ont changé. Rouvrez la rencontre.');
    if(ok){closeAdminEdit();renderAdmin();adminMessage('✓ '+m.teams.map(short).join(' / ')+' : '+(remove?'résultat annulé.':'résultat enregistré.'));}
    return ok;
}
function renderAdmin(){
    const all=Object.keys(state.matches).length;
    const target=expectedTotal(state),pending=plannedPending(state).length;
    $('adminCount').textContent=initialized?(state.mode==='planned'?all+' / '+target:String(all)):'-';
    $('adminRemaining').textContent=!initialized?'Préparation nécessaire':state.mode!=='planned'?'Rencontres libres enregistrées':pending===0?'✓ Toutes les rencontres disponibles enregistrées':pending+' rencontre(s) restante(s)';
    $('adminProgressBar').style.width=(target?all/target*100:0)+'%';renderOrganization();
    $('adminStations').innerHTML=STATIONS.map((n,i)=>{
        const done=plan.filter(m=>m.s===i&&state.matches[m.id]).length,total=done+plannedPending(state).filter(m=>m.s===i).length;
        return '<button type="button" class="adminStationCard secondary" data-admin-station="'+i+'"><span>'+n+'</span><strong>'+done+(state.mode==='planned'?'/'+total:' duel(s)')+'</strong><div class="bar"><i style="width:'+(done*25)+'%;background:'+(done===4?'#009459':'#007bb6')+'"></i></div><small>'+(state.mode==='planned'&&done===total?'Terminée':'Voir les rencontres')+'</small></button>';
    }).join('');
    $('adminStations').querySelectorAll('[data-admin-station]').forEach(b=>b.onclick=()=>{
        $('adminStationFilter').value=b.dataset.adminStation;$('adminRoundFilter').value='all';$('adminPendingOnly').checked=false;
        renderAdminMatches();$('adminMatchList').scrollIntoView({block:'nearest',behavior:'smooth'});
    });
    renderAdminMatches();refreshSettings();updateAdminControls();
}
function renderAdminMatches(){
    const matches=adminFilteredMatches();
    $('adminMatchList').innerHTML=matches.map(m=>{
        const done=state.matches[m.id];
        return '<div class="adminMatchRow"><div><small>R'+(m.r+1)+' · '+STATIONS[m.s]+'</small><strong>'+m.teams.map(short).join(' contre ')+'</strong><span class="'+(done?'adminDone':'muted')+'">'+(done?(done.winner==='draw'?'✓ Égalité':'✓ '+short(done.winner)+' gagne'):'À enregistrer')+'</span></div><button class="'+(done?'secondary':'')+'" type="button" data-admin-match="'+m.id+'">'+(done?'Modifier':'Saisir')+'</button></div>';
    }).join('')||'<p class="muted">Aucune rencontre pour ces filtres.</p>';
    $('adminMatchList').querySelectorAll('[data-admin-match]').forEach(b=>b.onclick=()=>openAdminEdit(b.dataset.adminMatch));
    updateAdminControls();
}
let adminRenderedRound=-1;
function updateAdminControls(){
    const p=phase(),ok=canWrite()&&initialized&&adminUnlocked,n=Object.keys(state.matches).length;
    $('adminConnection').textContent=connected&&loaded?'Firebase connecté':problem?'Connexion à vérifier':'Connexion en cours / hors ligne';
    $('adminConnection').classList.toggle('online',connected&&loaded);
    $('adminPhase').textContent=!initialized?'Compétition à préparer':state.phase==='finished'?'Compétition clôturée':p==='finished'?'Temps écoulé':p==='paused'?'Compétition en pause':p==='running'?'Compétition en cours':'Prête pour le départ';
    $('adminRotation').textContent='Rotation '+(round()+1)+' / 6';
    $('initRace').hidden=initialized;
    $('initRace').textContent=legacy?'Préparer (remplacer l’ancienne compétition)':'1. Préparer la compétition';
    $('startRace').hidden=!initialized||!['ready','paused'].includes(p);
    $('startRace').textContent=p==='paused'?'▶ Reprendre':'▶ Démarrer · '+fmt(state.duration);
    $('pauseRace').hidden=p!=='running'||!initialized;
    $('finishRace').hidden=!initialized||state.phase==='finished';
    $('adminNextStep').textContent=!loaded||!connected?'Vérifiez la connexion Firebase avant de modifier les résultats.':!initialized?'Préparez le championnat une seule fois.':state.phase==='finished'?'Les scores sont clôturés. Lancez le podium quand le public est prêt.':p==='finished'?'Le chrono est terminé. Vérifiez les résultats avant de clôturer.':p==='ready'?'Démarrez le chrono lorsque les équipes sont prêtes. La saisie des résultats est déjà disponible.':state.mode==='planned'&&plannedPending(state).length===0?'Toutes les rencontres disponibles sont enregistrées : vous pouvez clôturer.':'Suivez les résultats en direct ou saisissez une rencontre manquante.';
    updateSettingsControls();
    $('launchPodium').disabled=!ok||!n;
    $('launchPodium').textContent=state.podium?'Rejouer le podium':'Lancer le podium';
    $('hidePodium').disabled=!ok||!state.podium;
    $('podiumAdminStatus').textContent=state.podium?'Podium lancé sur le TBI.':!n?'Enregistrez au moins un résultat.':'Prêt pour la cérémonie finale.';
    ['saveMode','saveSlot','skipSlot','saveAttendance','restoreSlot','quickResult'].forEach(id=>$(id).disabled=!ok);
    if($('adminRoundFilter').value==='live'&&adminRenderedRound!==round()){
        adminRenderedRound=round();
        renderAdminMatches();
        return;
    }
    $('adminMatchList').querySelectorAll('[data-admin-match]').forEach(b=>b.disabled=!initialized||!jury||writing);
    if(adminEditId){
        const existing=state.matches[adminEditId],value=$('adminWinnerChoice').value;
        const changed=matchSignature(existing)!==adminEditExpected||!samePair(byId[adminEditId]?.teams,adminEditTeams);
        const custom=$('adminCustomPoints').checked;
        $('adminCustomFields').hidden=!custom;
        const values=custom&&byId[adminEditId]?readCustomPoints(byId[adminEditId]):null;
        const same=value===existing?.winner&&JSON.stringify(values||null)===JSON.stringify(existing?.custom||null);
        $('adminSaveResult').disabled=!ok||changed||!value||same||(custom&&!values);
        $('adminRemoveResult').disabled=!ok||changed||!existing;
        $('adminRemoveResult').hidden=!existing;
        $('adminEditHint').textContent=changed?'Le résultat a changé sur un autre appareil. Rouvrez le duel.':!value?'Choisissez le gagnant ou Égalité.':custom?'Les points personnalisés remplacent le barème pour ce duel.':value==='draw'?state.scoring.draw+' points pour chaque équipe.':state.scoring.win+' points pour le gagnant, '+state.scoring.loss+' pour l’autre équipe.';
    }
}
$('adminRoundFilter').onchange=()=>{adminRenderedRound=round();renderAdminMatches();};
$('adminStationFilter').onchange=renderAdminMatches;
$('adminPendingOnly').onchange=renderAdminMatches;
$('adminWinnerChoice').onchange=updateAdminControls;
$('adminEditCancel').onclick=closeAdminEdit;
$('adminSaveResult').onclick=()=>commitAdminEdit(false);
$('adminRemoveResult').onclick=()=>commitAdminEdit(true);
$('adminPrint').onclick=()=>tab('Cards');



function readNumber(id,min,max){
    const raw=$ (id).value.trim(),n=Number(raw);
    return raw!==''&&Number.isInteger(n)&&n>=min&&n<=max?n:null;
}
function readDuration(){
    const n=readNumber('duration',1,180);
    return n===null?null:n*60;
}
function readCustomPoints(m){
    const x=readNumber('adminPointsA',0,1000),y=readNumber('adminPointsB',0,1000);
    return x===null||y===null?null:{[m.teams[0]]:x,[m.teams[1]]:y};
}
function setRemaining(s,n){
    if(s.phase==='finished')return 'Rouvrez d’abord la compétition.';
    s.remaining=clamp(Math.round(n),0,s.duration);
    if(s.phase==='running'){
        if(s.remaining===0){s.phase='paused';s.endAt=null;}
        else s.endAt=now()+s.remaining*1000;
    }else{
        s.endAt=null;
        if(s.remaining!==s.duration)s.phase='paused';
    }
    return '';
}
function changeDuration(s,n){
    if(!Number.isInteger(n)||n<60||n>10800)return 'Durée invalide.';
    if(s.phase==='finished')return 'Rouvrez d’abord la compétition.';
    const elapsed=s.duration-remaining(s);
    s.duration=n;
    return setRemaining(s,s.phase==='ready'?n:Math.max(0,n-elapsed));
}
let durationDirty=false,scoreDirty=false,clockDirty=false,settingsKey='';
function refreshSettings(){
    const k=JSON.stringify([state.duration,state.scoring]);
    if(k!==settingsKey){
        settingsKey=k;
        if(!durationDirty)$('duration').value=String(state.duration/60);
        if(!scoreDirty){
            $('pointsWin').value=String(state.scoring.win);
            $('pointsDraw').value=String(state.scoring.draw);
            $('pointsLoss').value=String(state.scoring.loss);
        }
    }
}
function updateSettingsControls(){
    const ok=canWrite()&&initialized&&adminUnlocked,open=ok&&state.phase!=='finished';
    $('applyDuration').disabled=!open;
    $('applyTime').disabled=!open;
    $('captureTime').disabled=!initialized;
    $('jumpRound').disabled=!open;
    $('applyScoring').disabled=!ok;
    $('resetTimer').disabled=!open;
    $('reopenRace').hidden=!initialized||state.phase!=='finished';
    $('reopenRace').disabled=!ok;
    $('adminCurrentDuration').textContent='Durée totale : '+fmt(state.duration);
    document.querySelectorAll('[data-time-delta]').forEach(b=>b.disabled=!open);
    $('passwordChangeBtn').disabled=!adminUnlocked||!jury||!auth?.currentUser;
}
$('duration').oninput=()=>{durationDirty=true;};
$('applyDuration').onclick=async()=>{
    const seconds=readDuration();
    if(seconds===null)return adminMessage('Durée : de 1 à 180 minutes entières.');
    if(await save(s=>changeDuration(s,seconds))){durationDirty=false;settingsKey='';refreshSettings();}
};
$('captureTime').onclick=()=>{
    const n=remaining();
    $('remainingMinutes').value=String(Math.floor(n/60));
    $('remainingSeconds').value=String(n%60);
    clockDirty=true;
};
$('applyTime').onclick=async()=>{
    const mins=readNumber('remainingMinutes',0,180),secs=readNumber('remainingSeconds',0,59);
    if(mins===null||secs===null)return adminMessage('Saisissez les minutes et secondes (0 à 59 secondes).');
    const n=mins*60+secs;
    if(n>state.duration)return adminMessage('Le temps restant ne peut pas dépasser la durée totale. Modifiez la durée si nécessaire.');
    if(await save(s=>n>s.duration?'La durée a changé sur un autre appareil.':setRemaining(s,n)))clockDirty=false;
};
document.querySelectorAll('[data-time-delta]').forEach(b=>b.onclick=()=>{
    const delta=Number(b.dataset.timeDelta);
    return save(s=>setRemaining(s,remaining(s)+delta));
});
$('jumpRound').onclick=()=>{
    const r=Number($('jumpRoundChoice').value);
    if(!Number.isInteger(r)||r<0||r>5)return;
    return save(s=>setRemaining(s,s.duration-Math.ceil(s.duration*r/6)));
};
$('reopenRace').onclick=()=>{
    if(!confirm('Rouvrir la compétition sans effacer les résultats ?'))return;
    return save(s=>{if(s.phase!=='finished')return 'La compétition est déjà ouverte.';s.phase='paused';s.endAt=null;});
};
['pointsWin','pointsDraw','pointsLoss'].forEach(id=>$(id).oninput=()=>{scoreDirty=true;});
$('applyScoring').onclick=async()=>{
    const win=readNumber('pointsWin',0,1000),draw=readNumber('pointsDraw',0,1000),loss=readNumber('pointsLoss',0,1000);
    if([win,draw,loss].some(x=>x===null))return adminMessage('Chaque valeur doit être un entier de 0 à 1000.');
    if(win<draw||draw<loss)return adminMessage('Le barème doit respecter victoire ≥ égalité ≥ défaite.');
    if(Object.keys(state.matches).length&&!confirm('Appliquer ce barème à tous les duels, sauf ceux avec des points personnalisés ?'))return;
    if(await save(s=>{s.scoring={win,draw,loss};})){scoreDirty=false;settingsKey='';refreshSettings();}
};
$('adminCustomPoints').onchange=()=>{
    if($('adminCustomPoints').checked&&adminEditId){
        const m=byId[adminEditId],w=$('adminWinnerChoice').value;
        if(w){
            $('adminPointsA').value=String(pts({winner:w},m.teams[0]));
            $('adminPointsB').value=String(pts({winner:w},m.teams[1]));
        }
    }
    updateAdminControls();
};
['adminPointsA','adminPointsB'].forEach(id=>$(id).oninput=updateAdminControls);
$('passwordChangeForm').onsubmit=async e=>{
    e.preventDefault();
    const user=auth?.currentUser;
    const old=$('oldCode').value,newCode=$('newCode').value,repeat=$('repeatCode').value;
    const info=$('passwordChangeInfo');
    if(!jury||!user||!adminUnlocked){info.textContent='Déverrouillez l’administration.';return;}
    if(newCode.length<6||newCode!==repeat){info.textContent='Le nouveau code doit comporter au moins 6 caractères et être confirmé.';return;}
    $('passwordChangeBtn').disabled=true;
    info.textContent='Vérification du compte Firebase…';
    try{
        const credential=window.firebase.auth.EmailAuthProvider.credential(user.email,old);
        await user.reauthenticateWithCredential(credential);
        await user.updatePassword(newCode);
        info.textContent='✓ Code du compte partagé modifié. Utilisez désormais ce code sur les appareils jury et admin.';
        $('passwordChangeForm').reset();
    }catch(err){
        info.textContent='Changement refusé par Firebase : '+(err.code||err.message);
    }finally{$('passwordChangeBtn').disabled=false;$('oldCode').value='';$('newCode').value='';$('repeatCode').value='';}
};



let orgDirty=false,slotDirty=false,attendanceDirty=false;
function teamOptions(s,includeAbsent=false){
    return '<option value="">Choisir une équipe</option>'+TEAMS.filter(t=>includeAbsent||activeTeam(s,t)).map(t=>'<option value="'+t+'">'+short(t)+(activeTeam(s,t)?'':' (absente)')+'</option>').join('');
}
function renderOrganization(){
    if(!orgDirty)$('competitionMode').value=state.mode;
    $('currentMode').textContent='Mode actuel : '+modes[state.mode];
    if(!attendanceDirty){
        $('attendance').innerHTML=TEAMS.map(t=>'<label class="checkboxline"><input type="checkbox" data-attend="'+t+'" '+(activeTeam(state,t)?'checked':'')+'> '+short(t)+'</label>').join('');
        $('attendance').querySelectorAll('[data-attend]').forEach(el=>el.onchange=()=>{attendanceDirty=true;});
    }
    const select=$('scheduleSlot'),before=select.value;
    const opts=slotIds.map(id=>{const [r,s]=id.split('-').map(Number),m=resultMatch(state,id);return '<option value="'+id+'">R'+(r+1)+' · '+STATIONS[s]+' · '+(state.matches[id]?'✓ ':'')+(m?m.teams.map(short).join(' / '):'Libre')+'</option>';}).join('');
    if(select.dataset.options!==opts){select.dataset.options=opts;select.innerHTML=opts;select.value=slotIds.includes(before)?before:slotIds[0];}
    if(!slotDirty)loadScheduleSlot();
    const options=teamOptions(state);
    ['quickA','quickB'].forEach(id=>{const el=$(id),old=el.value;if(el.dataset.opts!==options){el.dataset.opts=options;el.innerHTML=options;el.value=old;}});
    updateQuickWinner();
}
function loadScheduleSlot(){
    const id=$('scheduleSlot').value,m=plannedSlot(state,id),done=!!state.matches[id];
    ['slotA','slotB'].forEach((key,i)=>{$(key).innerHTML=teamOptions(state,true);$(key).value=m?.teams[i]||'';});
    $('slotStatus').textContent=done?'Annulez le résultat avant de changer les équipes.':'Modifiez les équipes ou libérez ce créneau.';
    slotDirty=false;
}
function scheduleIssue(s,id,teams){
    if(!slotIds.includes(id))return 'Créneau inconnu.';
    if(s.matches[id])return 'Résultat déjà enregistré. Annulez-le avant de changer les équipes.';
    if(teams&&!validPair(teams))return 'Choisissez deux équipes de classes différentes.';
    if(teams&&teams.some(t=>!activeTeam(s,t)))return 'Une équipe est absente.';
    if(teams&&teams.some(t=>recordedAt(s,t,Number(id.split('-')[1]))))return 'Une équipe a déjà marqué à cette station.';
    if(teams){
        const r=Number(id.split('-')[0]);
        if(activePlan(s).some(m=>m.id!==id&&!s.matches[m.id]&&m.r===r&&m.teams.some(t=>teams.includes(t))))return 'Une équipe est déjà prévue à cette rotation. Libérez son autre créneau ou passez en mode libre.';
    }
    return '';
}
$('competitionMode').onchange=()=>{orgDirty=true;};
$('saveMode').onclick=async()=>{const mode=$('competitionMode').value;if(Object.hasOwn(modes,mode)&&await save(s=>{s.mode=mode;})){orgDirty=false;renderOrganization();adminMessage('✓ Mode appliqué sur tous les appareils.');}};
$('saveAttendance').onclick=async()=>{
    const absent={};$('attendance').querySelectorAll('[data-attend]').forEach(el=>{if(!el.checked)absent[el.dataset.attend]=true;});
    if(await save(s=>{s.absent=absent;})){attendanceDirty=false;renderOrganization();adminMessage('✓ Présences mises à jour. Scores conservés.');}
};
$('scheduleSlot').onchange=loadScheduleSlot;['slotA','slotB'].forEach(id=>$(id).onchange=()=>{slotDirty=true;});
$('saveSlot').onclick=async()=>{const id=$('scheduleSlot').value,teams=[$('slotA').value,$('slotB').value];if(await save(s=>{const err=scheduleIssue(s,id,teams);if(err)return err;s.slots[id]={teams};})){slotDirty=false;renderOrganization();}};
$('skipSlot').onclick=async()=>{const id=$('scheduleSlot').value;if(await save(s=>{const err=scheduleIssue(s,id,null);if(err)return err;s.slots[id]={skip:true};})){slotDirty=false;renderOrganization();}};
$('restoreSlot').onclick=async()=>{const id=$('scheduleSlot').value,teams=defaultById[id]?.teams||null;if(await save(s=>{const err=scheduleIssue(s,id,teams);if(err)return err;delete s.slots[id];})){slotDirty=false;renderOrganization();}};
function updateQuickWinner(){
    const a=$('quickA').value,b=$('quickB').value,el=$('quickWinner'),before=el.value;
    const opts='<option value="">Choisir le résultat</option>'+(validPair([a,b])?[a,b].map(t=>'<option value="'+t+'">Victoire de '+short(t)+'</option>').join('')+'<option value="draw">Égalité</option>':'');
    if(el.dataset.opts!==opts){el.dataset.opts=opts;el.innerHTML=opts;el.value=before;}
}
['quickA','quickB'].forEach(id=>$(id).onchange=updateQuickWinner);
$('quickResult').onclick=async()=>{
    const station=Number($('quickStation').value),teams=[$('quickA').value,$('quickB').value],winner=$('quickWinner').value;
    const m=freeMatch(state,station,teams);
    if(!m||!(winner==='draw'||teams.includes(winner))){adminMessage('Choisissez les deux équipes et le résultat.');return;}
    if(await save(s=>recordResult(s,freeMatch(s,station,teams),winner,now()))){$('quickA').value='';$('quickB').value='';updateQuickWinner();adminMessage('✓ Rencontre libre enregistrée.');}
};


function podiumRanks(s){
 const totals=CLASSES.map((c,i)=>{
  let points=0,played=0;
  for(const [id,m] of Object.entries(s.matches)){
   for(const t of resultMatch(s,id)?.teams||[])if(t.startsWith(c)){points+=pts(m,t,s.scoring);played++;}
  }
  return {c,color:COLORS[i],points,played};
 }).filter(x=>x.played>0).sort((a,b)=>b.points-a.points||a.c.localeCompare(b.c));
 return totals.map(x=>({...x,rank:1+totals.filter(y=>y.points>x.points).length}));
}
function podiumSignature(s){return JSON.stringify(podiumRanks(s).map(x=>[x.c,x.points,x.played,x.rank]));}
function podiumStage(p,t){const n=t-p.at;return n<2500?0:n<6500?1:n<10500?2:3;}


let podiumRenderKey='',podiumSeen='',podiumConfettiKey='';
function renderPodium(){
 const el=$('podiumScreen'),p=state.podium;
 const visible=!!p&&state.phase==='finished'&&!$('public').hidden&&document.body.classList.contains('tbi');
 el.hidden=!visible;
 if(!visible){podiumRenderKey='';podiumSeen='';return;}
 const t=now(),stage=podiumStage(p,t),key=p.at+'|'+p.signature;
 if(podiumRenderKey===key+'|'+stage)return;
 const previous=podiumSeen;podiumSeen=key;podiumRenderKey=key+'|'+stage;
 const ranks=podiumRanks(state),winners=ranks.filter(x=>x.rank===1);
 document.getElementById('scoreCelebration')?.remove();
 $('podiumHeadline').textContent=stage===3?(winners.length>1?'Félicitations aux classes gagnantes !':'Félicitations à la '+label(winners[0].c)+' !'):['Le moment tant attendu...','Voici la 3e place !','Voici la 2e place !'][stage];
 $('podiumSubtitle').textContent=stage===0?'Préparez vos applaudissements':stage<3?'La suite dans quelques secondes...':'Classement final';
 $('podiumSteps').innerHTML=[2,1,3].map(rank=>{
  const group=ranks.filter(x=>x.rank===rank),shown=stage>=4-rank;
  return '<article class="podiumPlace place'+rank+' '+(shown?'revealed':'waiting')+'"><div class="podiumStars">'+('★ '.repeat(4-rank))+'</div><div class="podiumIdentity">'+(shown?(group.length?group.map(x=>'<div><strong>'+label(x.c)+'</strong><span>'+x.points+' pts</span></div>').join(''):'<span>Non attribuée</span>'):'<strong class="podiumMystery">?</strong>')+'</div><div class="podiumBlock"><b>'+rank+'</b><span>'+(rank===1?'1re':' '+rank+'e')+' place'+(shown&&group.length>1?' - à égalité':'')+'</span></div></article>';
 }).join('');
 $('podiumFourth').textContent=stage===3?ranks.filter(x=>x.rank>3).map(x=>label(x.c)+' - '+x.points+' pts').join(' · '):'';
 if(stage===3&&podiumConfettiKey!==key&&(previous===key||t-p.at<14000)){podiumConfettiKey=key;launchTbiConfetti(true);}
}
$('launchPodium').onclick=async()=>{
 if(!adminUnlocked||!initialized||!Object.keys(state.matches).length)return;
 const pending=state.mode==='planned'?plannedPending(state).length:0;
 if(state.phase!=='finished'&&!confirm('Clôturer les scores et lancer le podium ?'+(pending?' '+pending+' rencontre(s) restent à enregistrer.':'')))return;
 await save(s=>{if(!Object.keys(s.matches).length)return 'Aucun résultat enregistré.';s.phase='finished';s.remaining=0;s.endAt=null;s.podium={at:now()+700,signature:podiumSignature(s)};});
};
$('hidePodium').onclick=()=>save(s=>{s.podium=null;});

// LANCEMENT DU SITE

window.addEventListener(
    'pagehide',
    stopCamera
);

if(view==='tbi') {
    document.body.classList.add('tbi');
    $('arenaDetails').open=false;
}

refreshMatchOptions(true);
render();
connectCloud();

if(view==='admin'||view==='jury') {
    openLogin(
        view==='admin'?'Admin':'Scan'
    );
}

let lastClockTick='';
setInterval(()=>{
    const key=[remaining(),phase(),round(),loaded,connected,initialized].join('|');
    if(key!==lastClockTick){lastClockTick=key;renderClock();}
    renderPodium();
},250);

setTimeout(()=>{
    if(!loaded&&!problem) {
        problem=
            'Firebase ne répond pas. Vérifie Internet et les règles.';

        sync();
    }
},15000);
