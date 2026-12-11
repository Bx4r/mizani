// Dependency-free ZIP packaging for the static Cloudflare release.
import {readdir,readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {deflateRawSync} from 'node:zlib';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
await import('./build.mjs');
async function walk(dir){const result=[];for(const e of await readdir(dir,{withFileTypes:true})){const path=dir+'/'+e.name;if(e.isDirectory())result.push(...await walk(path));else if(e.isFile())result.push(path);}return result;}
const table=Array.from({length:256},(_,i)=>{for(let bit=0;bit<8;bit++)i=(i>>>1)^((i&1)?0xedb88320:0);return i>>>0;});
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes)crc=(crc>>>8)^table[(crc^byte)&255];return (crc^0xffffffff)>>>0;}
const local=[],central=[];let offset=0;
const files=(await walk('dist')).sort();
if(files.length>65535)throw Error('ZIP64 is not supported');
for(const path of files){
 const name=Buffer.from(path.slice(5),'utf8'),bytes=await readFile(path),compressed=deflateRawSync(bytes),crc=crc32(bytes);
 if(bytes.length>0xffffffff||compressed.length>0xffffffff||offset>0xffffffff)throw Error('ZIP64 is not supported');
 const header=Buffer.alloc(30);header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);header.writeUInt16LE(0x800,6);header.writeUInt16LE(8,8);header.writeUInt16LE(0x21,12);header.writeUInt32LE(crc,14);header.writeUInt32LE(compressed.length,18);header.writeUInt32LE(bytes.length,22);header.writeUInt16LE(name.length,26);
 local.push(header,name,compressed);
 const record=Buffer.alloc(46);record.writeUInt32LE(0x02014b50);record.writeUInt16LE(20,4);record.writeUInt16LE(20,6);record.writeUInt16LE(0x800,8);record.writeUInt16LE(8,10);record.writeUInt16LE(0x21,14);record.writeUInt32LE(crc,16);record.writeUInt32LE(compressed.length,20);record.writeUInt32LE(bytes.length,24);record.writeUInt16LE(name.length,28);record.writeUInt32LE(offset,42);central.push(record,name);
 offset+=header.length+name.length+compressed.length;
}
const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
const manifest=JSON.parse(await readFile('dist/manifest.webmanifest','utf8'));
if(!manifest.short_name||/[\\/:*?"<>|]/.test(manifest.short_name))throw Error('Invalid release filename');
await mkdir('release',{recursive:true});
const destination='release/Mizani.zip';await writeFile(destination,Buffer.concat([...local,directory,end]));
console.log('Ready to upload:',destination,'('+files.length+' files)');
