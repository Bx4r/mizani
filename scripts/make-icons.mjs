// Optional: node scripts/make-icons.mjs <path-to-sharp-package>
// Sharp is development-only; normal builds copy committed production artwork.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const sharpPath=process.argv[2]||process.env.SHARP_MODULE;
if(!sharpPath)throw Error('Supply the installed Sharp package path to regenerate PNG/ICO artwork.');
const sharp=createRequire(import.meta.url)(sharpPath);
const master=await readFile('brand/symbol.svg','utf8'),small=await readFile('brand/symbol-small.svg','utf8');
const artwork=(svg,color)=>svg.match(/<svg[^>]*>([\s\S]*)<\/svg>/)[1].replace(/<title>[^<]*<\/title>/,'').replaceAll('#e5bd75',color);
const document=(body,size=256)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 256 256"><title>ميزاني</title>${body}</svg>`;
const tile=(source,scale)=>document(`<rect width="256" height="256" fill="#101c2c"/><g transform="translate(128 128) scale(${scale}) translate(-128 -128)">${artwork(source,'#e5bd75')}</g>`,512);
await mkdir('public/icons',{recursive:true});
await writeFile('public/icons/mark.svg',master);
for(const [name,color] of [['symbol-black.svg','#000000'],['symbol-white.svg','#ffffff']])await writeFile('brand/'+name,document(artwork(master,color)));
const icon=tile(master,.94*.97),maskable=tile(master,.8*.97),favicon=tile(small,1.08*.97);
await writeFile('public/icons/icon.svg',icon);
await writeFile('public/icons/favicon.svg',favicon);
for(const [file,size,svg] of [['icon-192.png',192,icon],['icon-512.png',512,icon],['maskable-512.png',512,maskable],['apple-touch-icon.png',180,icon],['favicon-16.png',16,favicon],['favicon-32.png',32,favicon]])await sharp(Buffer.from(svg)).resize(size,size).png().toFile('public/icons/'+file);
const pngs=await Promise.all([16,32,48].map(size=>sharp(Buffer.from(favicon)).resize(size,size).png().toBuffer()));
const header=Buffer.alloc(6+16*pngs.length);header.writeUInt16LE(1,2);header.writeUInt16LE(pngs.length,4);
let offset=header.length;
pngs.forEach((png,i)=>{const entry=6+16*i,size=[16,32,48][i];header[entry]=size;header[entry+1]=size;header.writeUInt16LE(1,entry+4);header.writeUInt16LE(32,entry+6);header.writeUInt32LE(png.length,entry+8);header.writeUInt32LE(offset,entry+12);offset+=png.length;});
await writeFile('public/icons/favicon.ico',Buffer.concat([header,...pngs]));
console.log('Mizani balance artwork regenerated: SVG, standard/maskable/apple PNGs and favicons.');
