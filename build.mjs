import { mkdir, copyFile, writeFile, rm, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
const apiKey = process.env.FIREBASE_API_KEY?.trim();
if (!apiKey || !/^AIza[\w-]{35}$/.test(apiKey)) throw new Error('Configure FIREBASE_API_KEY dans Settings > Secrets and variables > Actions.');
const config = {
  "authDomain": "cpf-relay-cup.firebaseapp.com",
  "databaseURL": "https://cpf-relay-cup-default-rtdb.europe-west1.firebasedatabase.app",
  "projectId": "cpf-relay-cup",
  "storageBucket": "cpf-relay-cup.firebasestorage.app",
  "messagingSenderId": "143261254360",
  "appId": "1:143261254360:web:e0486af7f05edd80d84dad"
};
await rm('dist', {recursive:true, force:true});
await mkdir('dist', {recursive:true});
for (const file of ["index.html", "style.css", "model.js", "app.js", "logo.webp"]) await copyFile(file, `dist/${file}`);
await writeFile('dist/firebase-config.js', 'window.CPF_FIREBASE_CONFIG = '+JSON.stringify({...config,apiKey})+';\n');
await build({entryPoints:['vendor-entry.js'],bundle:true,platform:'browser',format:'iife',target:['es2019'],minify:true,outfile:'dist/vendor.js',legalComments:'linked'});
// Version published assets according to actual contents to prevent stale CSS/JS.
let html=await readFile('dist/index.html','utf8');
for(const file of ['style.css','model.js','app.js','vendor.js','firebase-config.js','logo.webp']){
  const hash=createHash('sha256').update(await readFile('dist/'+file)).digest('hex').slice(0,12);
  html=html.replaceAll('"'+file+'"','"'+file+'?v='+hash+'"');
}
await writeFile('dist/index.html',html);
await writeFile('dist/.nojekyll','');
console.log('Site généré dans dist.');
