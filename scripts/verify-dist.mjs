import {readFile,access,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const html=await readFile('dist/index.html','utf8');
assert(!/\/src\/|\.tsx?(?:["'?])/i.test(html),'Production HTML must not reference TypeScript or /src/');
const scripts=[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
assert(scripts.length>0 && scripts.every(p=>/^\/assets\/.+\.js$/.test(p)),'Expected built JavaScript entry');
for(const match of html.matchAll(/(?:src|href)="(\/[^"#]+)"/g))await access('dist'+match[1]);
for(const file of await readdir('dist/assets')) {
 assert(!/\.tsx?$/.test(file),'Raw TypeScript in output');
 if(file.endsWith('.js'))assert(!/from\s*['"][^'"]+\.ts['"]/.test(await readFile('dist/assets/'+file,'utf8')),'Raw TypeScript import');
}
const manifest=JSON.parse(await readFile('dist/manifest.webmanifest','utf8'));
assert.equal(manifest.start_url,'/');
for(const icon of manifest.icons)await access('dist'+icon.src);
console.log('Production output verified: JavaScript entries, manifest JSON and referenced assets.');
