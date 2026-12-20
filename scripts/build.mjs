// Reproducible frontend build using Node 24's built-in TypeScript eraser.
// No package downloads are required. Type checking remains a separate npm run check gate.
import {stripTypeScriptTypes} from 'node:module';
import {mkdir,readdir,readFile,writeFile,cp,unlink} from 'node:fs/promises';
import {createHash} from 'node:crypto';
await mkdir('dist/assets',{recursive:true});
// Delete only previously generated flat JS/CSS assets from this project's output.
for(const file of await readdir('dist/assets'))if(/^[a-z][a-z0-9-]*\.[a-f0-9]{12}\.(js|css)$/.test(file))await unlink('dist/assets/'+file);
const sources=(await readdir('src')).filter(f=>f.endsWith('.ts'));
const release=JSON.parse(await readFile('package.json','utf8')).version;
const sourceText=await Promise.all(sources.map(f=>readFile('src/'+f,'utf8')));
sourceText[sources.indexOf('updates.ts')]=sourceText[sources.indexOf('updates.ts')].replace('__RELEASE__',release);
const css=await readFile('src/style.css','utf8')+'\n'+await readFile('src/personalize.css','utf8')+'\n'+await readFile('src/motion.css','utf8')+'\n'+await readFile('src/studio.css','utf8')+'\n'+await readFile('src/summit.css','utf8');
const version=createHash('sha256').update(sourceText.join('')+css).digest('hex').slice(0,12);
for(let i=0;i<sources.length;i++){
 const js=stripTypeScriptTypes(sourceText[i],{mode:'strip'}).replace("import './style.css';",'').replace(/from (['"])(\.\/[^'"]+)\.ts\1/g,`from $1$2.${version}.js$1`);
 await writeFile('dist/assets/'+sources[i].replace('.ts',`.${version}.js`),js);
}
await cp('public','dist',{recursive:true});
await writeFile(`dist/assets/style.${version}.css`,css);
const html=(await readFile('index.html','utf8')).replace('<html ',`<html data-build="${version}" `).replace('/src/main.ts',`/assets/main.${version}.js`).replace('</head>',`<link rel="stylesheet" href="/assets/style.${version}.css"></head>`);
await writeFile('dist/index.html',html);
await import('./build-sw.mjs');
await import('./verify-dist.mjs');
console.log('Mizani built successfully → dist');
