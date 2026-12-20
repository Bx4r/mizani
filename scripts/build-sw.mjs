import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
async function walk(dir){const entries=await readdir(dir,{withFileTypes:true});return (await Promise.all(entries.map(e=>e.isDirectory()?walk(dir+'/'+e.name):[dir+'/'+e.name]))).flat();}
const files=(await walk('dist')).filter(x=>!x.endsWith('sw.js')&&!x.endsWith('_headers'));
const version=createHash('sha256').update('root-shell-v1').update((await Promise.all(files.map(f=>readFile(f)))).map(b=>b.toString('base64')).join('')).digest('hex').slice(0,16);
// Pages redirects /index.html to /. Cache the final URL so offline navigations get a non-redirected response.
const assets=files.map(f=>f==='dist/index.html'?'/':'/'+f.slice(5));
await writeFile('dist/sw.js',`const CACHE='mizani-${version}';const ASSETS=${JSON.stringify(assets)};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('mizani-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const u=new URL(event.request.url);if(u.origin!==location.origin||u.pathname.startsWith('/api/')||event.request.method!=='GET')return;if(event.request.mode==='navigate'){event.respondWith(fetch(event.request).catch(()=>caches.match('/')));return;}if(ASSETS.includes(u.pathname))event.respondWith(caches.match(event.request).then(c=>c||fetch(event.request)));});
`);
console.log('Offline shell built:',version,assets.length,'assets');
