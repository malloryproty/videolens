import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import path from 'node:path';
const client=new Client({name:'videolens-youtube-test',version:'1.0'});
await client.connect(new StdioClientTransport({command:process.execPath,args:[path.resolve('server.mjs'),'--youtube-only']}));
try {
  const rejected=await client.callTool({name:'videolens_inspect',arguments:{source:'challenge.mp4'}});
  assert.equal(rejected.isError,true);
  const opts={source:process.argv[2]||'https://www.youtube.com/watch?v=L6mLFxGRFI4',mode:'quick',timestamps:[10,30,60]};
  const start=performance.now();
  const r=await client.callTool({name:'videolens_inspect',arguments:opts},undefined,{timeout:180000});
  const info=r.content.filter(c=>c.type==='text').map(c=>c.text);
  const images=r.content.filter(c=>c.type==='image');
  console.log(JSON.stringify({ms:Math.round(performance.now()-start),info,images:images.length,imageBytes:images.reduce((n,c)=>n+Buffer.from(c.data,'base64').length,0),error:r.isError||false}));
  assert.ok(!r.isError);
  assert.equal(images.length,3);
} finally {await client.close();}
