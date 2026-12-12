const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const mock="(()=>{\nconst KEY='cpf-browser-test';\nconst read=()=>JSON.parse(localStorage.getItem(KEY)||'{}');\nconst clone=x=>JSON.parse(JSON.stringify(x??null));\nconst split=p=>p.split('/').filter(Boolean);\nfunction val(path){\n if(path==='.info/connected')return true;\n if(path==='.info/serverTimeOffset')return 0;\n return clone(split(path).reduce((o,k)=>o?.[k],read()));\n}\nconst listeners=new Set(),authListeners=new Set();\nconst snapshot=x=>({val:()=>clone(x),exists:()=>x!=null});\nfunction publish(){for(const l of listeners)l.fn(snapshot(val(l.path)));}\nfunction put(tree,path,value){const parts=split(path);let parent=tree;for(const k of parts.slice(0,-1))parent=parent[k]??={};if(value===null)delete parent[parts.at(-1)];else parent[parts.at(-1)]=clone(value);}\nfunction commit(changes){const data=read();for(const [path,value] of changes)put(data,path,value);localStorage.setItem(KEY,JSON.stringify(data));queueMicrotask(publish);}\nwindow.addEventListener('storage',e=>{if(e.key===KEY)publish();});\nclass Ref{\n constructor(path){this.path=path;}\n child(p){return new Ref(this.path+'/'+p);}\n on(type,fn){const l={path:this.path,fn};listeners.add(l);queueMicrotask(()=>{if(listeners.has(l))fn(snapshot(val(this.path)));});return fn;}\n off(type,fn){for(const l of listeners)if(l.path===this.path&&(!fn||l.fn===fn))listeners.delete(l);}\n async once(){return snapshot(val(this.path));}\n async set(v){commit([[this.path,v]]);}\n async update(obj){commit(Object.entries(obj).map(([k,v])=>[this.path+'/'+k,v]));}\n async transaction(fn){const next=fn(val(this.path));if(next===undefined)return {committed:false};commit([[this.path,next]]);return {committed:true,snapshot:snapshot(next)};}\n}\nconst auth={currentUser:JSON.parse(sessionStorage.getItem('cpf-test-user')||'null'),onAuthStateChanged(fn){authListeners.add(fn);queueMicrotask(()=>fn(this.currentUser));},async signInWithEmailAndPassword(email,password){if(password!=='test-only'){const e=new Error('Invalid password');e.code='auth/wrong-password';throw e;}this.currentUser={email};sessionStorage.setItem('cpf-test-user',JSON.stringify(this.currentUser));for(const fn of authListeners)fn(this.currentUser);return {user:this.currentUser};},async signOut(){this.currentUser=null;sessionStorage.removeItem('cpf-test-user');for(const fn of authListeners)fn(null);}};\nwindow.firebase={initializeApp(){if(!localStorage.getItem(KEY)){const state=window.CPFModel.initial();localStorage.setItem(KEY,JSON.stringify({cpfSportsV2:state}));}return {auth:()=>auth,database:()=>({ref:p=>new Ref(p)})};}};\n})();";
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 if(p==='/vendor.js'){res.writeHead(200,{'Content-Type':'application/javascript'});return res.end(mock);}
 if(p==='/firebase-config.js'){res.writeHead(200,{'Content-Type':'application/javascript'});return res.end('window.CPF_FIREBASE_CONFIG={};');}
 const filename=path.join(root,p==='/'?'index.html':p.slice(1));
 if(!filename.startsWith(root+path.sep)||!fs.existsSync(filename)||!fs.statSync(filename).isFile()){res.writeHead(404);return res.end();}
 res.writeHead(200,{'Content-Type':mime[path.extname(filename)]||'application/octet-stream'});fs.createReadStream(filename).pipe(res);
});
const errors=[];
const button=(p,scope,action)=>p.locator(scope+' [data-action="'+action+'"]');
const click=async(p,scope,action)=>button(p,scope,action).click();
const wait=async(p,fn,arg)=>p.waitForFunction(fn,arg,{timeout:10000});
const confirm=async p=>{await p.locator('#confirmDialog').waitFor({state:'visible'});await p.locator('#confirmAccept').click();};
const data=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('cpf-browser-test')));
const checkMobile=async p=>{await p.evaluate(()=>document.fonts.ready);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow');};
(async()=>{
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true});
  const ctx=await browser.newContext({viewport:{width:360,height:740},acceptDownloads:true,reducedMotion:'reduce'});
  async function page(query){const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(url+query);return p;}
  async function login(p,role){await p.locator('#login').waitFor({state:'visible'});if(role!=='admin')await p.locator('.activityOption').filter({has:p.locator('input[name="loginSport"][value="'+role+'"]')}).click();await p.locator('#password').fill('test-only');await p.locator('#loginButton').click();await p.locator(role==='admin'?'#admin':'#jury').waitFor({state:'visible'});}
  const admin=await page('/?view=admin'),tbi=await page('/?view=tbi');
  await admin.locator('#password').fill('wrong');await admin.locator('#loginButton').click();await admin.locator('#loginError').waitFor({state:'visible'});assert((await admin.locator('#loginError').textContent()).includes('Mot de passe incorrect'));
  await login(admin,'admin');await admin.locator('#admin .adminTabs').waitFor();
  await checkMobile(admin);
  await click(admin,'#admin','page:players');await admin.locator('[data-player-id="P-4A-F-01"]').fill('Joueur test');
  await click(admin,'#admin','players-save');await wait(admin,()=>JSON.parse(localStorage.getItem('cpf-browser-test')).cpfPlayersV1?.football?.names?.['P-4A-F-01']==='Joueur test');
  await click(admin,'#admin','page:time');await click(admin,'#admin','global-start');
  await wait(admin,()=>JSON.parse(localStorage.getItem('cpf-browser-test')).cpfSportsV2.config.status==='running');
  await click(admin,'#admin','clock:football');await click(admin,'#admin','football-delta:2');
  await wait(admin,()=>JSON.parse(localStorage.getItem('cpf-browser-test')).cpfSportsV2.sports.football.matches.m1.duration===720);
  const juries={};for(const sport of ['football','basketball','tennis']){const p=await page('/?view=jury');await login(p,sport);await p.locator('#juryClock').waitFor();await checkMobile(p);juries[sport]=p;}
  const football=juries.football;
  await football.locator('#attendanceDetails summary').click();
  await football.locator('#playerCode').fill('P-4A-B-01');await click(football,'#jury','players-manual');await wait(football,()=>document.getElementById('message').textContent.includes('autre activité'));
  await football.locator('#playerCode').fill('P-4A-F-01');await click(football,'#jury','players-manual');
  await wait(football,()=>JSON.parse(localStorage.getItem('cpf-browser-test')).cpfPlayersV1?.football?.checks?.m1?.['P-4A-F-01']>0);
  await click(football,'#jury','players-manual');await wait(football,()=>document.getElementById('message').textContent.includes('déjà vérifié'));
  for(const [sport,p] of Object.entries(juries)){
   for(let i=1;i<=6;i++){
    await click(p,'#jury','jury-start');await button(p,'#jury','jury-pause').waitFor();
    if(i===1&&sport==='football'){const s=await data(p);assert.equal(s.cpfSportsV2.sports.football.matches.m1.duration,720);await click(p,'#jury','jury-pause');await button(p,'#jury','jury-resume').waitFor();await click(p,'#jury','jury-resume');await button(p,'#jury','jury-pause').waitFor();}
    await click(p,'#jury','score:scoreA:1');await click(p,'#jury','score:scoreA:1');await click(p,'#jury','score:scoreB:1');if(sport==='basketball'){await click(p,'#jury','score:scoreA:2');await click(p,'#jury','score:scoreA:3');assert.equal(await p.locator('#scoreA').inputValue(),'7');}
    await p.locator('#scoreA').fill(String(5+i));await p.locator('#scoreB').fill('2');
    if(i===1&&sport==='football'){await p.reload();await p.locator('#scoreA').waitFor();assert.equal(await p.locator('#scoreA').inputValue(),'6');}
    await click(p,'#jury','jury-finish');await confirm(p);
    await wait(p,({sport,i})=>JSON.parse(localStorage.getItem('cpf-browser-test')).cpfSportsV2.sports[sport].matches['m'+i].status==='done',{sport,i});
    if(i<6)await button(p,'#jury','jury-start').waitFor();else await p.getByText('Tous les matchs sont terminés.',{exact:true}).waitFor();
   }
  }
  await wait(tbi,()=>document.getElementById('progress').textContent.includes('18 / 18'));
  const completed=(await data(admin)).cpfSportsV2;assert.equal(Object.values(completed.sports).flatMap(s=>Object.values(s.matches)).filter(m=>m.status==='done').length,18);
  await click(admin,'#admin','page:matches');await click(admin,'#admin','sport:football');await click(admin,'#admin','edit:football:m1');await admin.locator('#editScoreA').fill('7');await click(admin,'#admin','edit-save');await confirm(admin);await wait(admin,()=>JSON.parse(localStorage.getItem('cpf-browser-test')).cpfSportsV2.sports.football.matches.m1.scoreA===7);
  await click(admin,'#admin','page:points');await admin.locator('#adjustDelta').fill('3');await click(admin,'#admin','adjust');await confirm(admin);await wait(admin,()=>JSON.parse(localStorage.getItem('cpf-browser-test')).cpfSportsV2.adjustments.A===3);
  await click(admin,'#admin','page:podium');await click(admin,'#admin','podium-preview');await admin.locator('#podium').waitFor();assert.equal((await data(admin)).cpfSportsV2.config.closed,false);await admin.locator('#podiumClose').click();
  await click(admin,'#admin','podium-launch');await confirm(admin);await tbi.locator('#podium').waitFor();await wait(tbi,()=>document.getElementById('podiumTitle').textContent==='Félicitations !');await admin.locator('#podiumClose').click();await click(admin,'#admin','podium-hide');await tbi.locator('#podium').waitFor({state:'hidden'});
  await click(admin,'#admin','page:settings');const downloadPromise=admin.waitForEvent('download');await click(admin,'#admin','export');const download=await downloadPromise;assert(download.suggestedFilename().endsWith('.csv'));
  await click(admin,'#admin','page:players');await click(admin,'#admin','sport:football');await click(admin,'#admin','player-class:A');await admin.locator('[data-player-id="P-4A-F-01"]').fill('Remplaçant');await click(admin,'#admin','players-save');await wait(admin,()=>JSON.parse(localStorage.getItem('cpf-browser-test')).cpfPlayersV1.football.names['P-4A-F-01']==='Remplaçant');assert.equal((await data(admin)).cpfPlayersV1.football.checks?.m1?.['P-4A-F-01'],undefined);
  await click(admin,'#admin','page:settings');await admin.locator('.adminDanger summary').click();await click(admin,'#admin','reset');await confirm(admin);await confirm(admin);await wait(admin,()=>JSON.parse(localStorage.getItem('cpf-browser-test')).cpfSportsV2.config.closed===false&&JSON.parse(localStorage.getItem('cpf-browser-test')).cpfSportsV2.sports.football.matches.m1.status==='ready');
  assert.equal((await data(admin)).cpfPlayersV1.football.names['P-4A-F-01'],'Remplaçant');
  await checkMobile(admin);await checkMobile(tbi);
  assert.deepEqual(errors,[]);
  console.log('PASS: Chromium mobile: sign-in, seven sections, independent timers, 18 matches, scores, local drafts, player cards, podium, export and reset. Isolated test data only.');
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
