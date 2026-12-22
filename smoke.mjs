import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
const root=path.dirname(fileURLToPath(import.meta.url));
const inbox=path.join(root,'inbox');
const ffmpeg=path.join(root,'bin','ffmpeg.exe');
await fs.mkdir(inbox,{recursive:true});
const codes=[...Array(3)].map(()=>randomBytes(4).toString('hex').toUpperCase());
const name='challenge-'+randomBytes(4).toString('hex')+'.mp4';
const file=path.join(inbox,name);
const filter="drawbox=color=white:t=fill:enable='between(t,8,15.99)',drawbox=color=black:t=fill:enable='gte(t,16)',"+codes.map((code,i)=>"drawtext=fontfile='C\\:/Windows/Fonts/arial.ttf':text='"+code+"':fontsize=96:fontcolor=white:borderw=3:bordercolor=black:x=(w-tw)/2:y=(h-th)/2:enable='between(t,"+(i*8)+","+(i*8+7.99)+")'").join(',');
execFileSync(ffmpeg,['-v','error','-y','-f','lavfi','-i','color=c=0x18374d:s=960x540:r=12:d=24','-vf',filter,'-c:v','libx264','-pix_fmt','yuv420p','-map_metadata','-1',file],{stdio:'pipe'});
const client=new Client({name:'videolens-smoke',version:'1.0.0'});
const transport=new StdioClientTransport({command:process.execPath,args:[path.join(root,'server.mjs')]});
async function call(args) {
  const t=performance.now();
  const r=await client.callTool({name:'videolens_inspect',arguments:args});
  return {r,ms:Math.round(performance.now()-t)};
}
function checkImage(r,count) {
  assert.ok(!r.isError,JSON.stringify(r.content.filter(c=>c.type==='text')));
  const images=r.content.filter(c=>c.type==='image');
  assert.equal(images.length,count);
  for(const image of images) {
    assert.equal(image.mimeType,'image/jpeg');
    assert.equal(Buffer.from(image.data,'base64').subarray(0,2).toString('hex'),'ffd8');
  }
  return images.reduce((n,c)=>n+Buffer.from(c.data,'base64').length,0);
}
try {
  await client.connect(transport);
  const tools=await client.listTools(); assert.equal(tools.tools.length,1);
  const args={source:name,timestamps:[1,9,17],mode:'balanced'};
  const first=await call(args), repeated=await call(args);
  const firstBytes=checkImage(first.r,3); checkImage(repeated.r,3);
  const stats=JSON.parse(repeated.r.content[0].text.split('\n')[0]);
  assert.equal(stats.sourceCached,true); assert.equal(stats.cachedFrames,3);
  const overview=await call({source:name,mode:'balanced',start:0,end:24});
  checkImage(overview.r,1);
  const detected=JSON.parse(overview.r.content[0].text.split('\n')[0]).sceneChanges;
  assert.ok(detected.some(t=>Math.abs(t-8)<1),JSON.stringify(detected));
  assert.ok(detected.some(t=>Math.abs(t-16)<1),JSON.stringify(detected));
  const invalid=await call({source:'https://127.0.0.1/private'});
  assert.equal(invalid.r.isError,true);
  const traversal=await call({source:'../outside.mp4'});
  assert.equal(traversal.r.isError,true);
  const bounds=await call({source:name,timestamps:[99]});
  assert.equal(bounds.r.isError,true);
  console.log(JSON.stringify({name,firstMs:first.ms,reusedMs:repeated.ms,firstBytes,overviewMs:overview.ms,overviewBytes:checkImage(overview.r,1),securityChecks:3,cacheHit:stats.cachedFrames}));
  const arabicFile=file.replace(/\.mp4$/,'.ar.vtt');
  const englishFile=file.replace(/\.mp4$/,'.en.vtt');
  await fs.writeFile(arabicFile,'WEBVTT\n\n00:00:08.000 --> 00:00:12.000\nمرحبا بالعالم\n');
  await fs.writeFile(englishFile,'WEBVTT\n\n00:00:08.000 --> 00:00:12.000\nHello world\n');
  try {
    const arabic=await call({source:name,timestamps:[9],start:8,end:12,language:'ar'});
    const english=await call({source:name,timestamps:[9],start:8,end:12,language:'en'});
    assert.ok(arabic.r.content[0].text.includes('مرحبا بالعالم'));
    assert.ok(english.r.content[0].text.includes('Hello world'));
    console.log('English and Arabic timestamped inbox caption checks passed.');
  } finally {await fs.rm(arabicFile,{force:true}); await fs.rm(englishFile,{force:true});}
  if(process.argv.includes('--export')) {
    const dir=path.join(root,'web-test');
    await fs.mkdir(dir,{recursive:true});
    const images=first.r.content.filter(c=>c.type==='image');
    for(let i=0;i<images.length;i++) await fs.writeFile(path.join(dir,'frame-'+[1,9,17][i]+'s.jpg'),Buffer.from(images[i].data,'base64'));
    await fs.writeFile(path.join(dir,'overview.jpg'),Buffer.from(overview.r.content.find(c=>c.type==='image').data,'base64'));
    console.log(JSON.stringify({expected:codes,dir}));
  }
} finally {
  await client.close();
  await fs.rm(file,{force:true});
}
