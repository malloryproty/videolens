import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import {readFileSync} from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const args=JSON.parse(process.argv[2]==='-' ? readFileSync(0,'utf8') : process.argv[2]||'{}');
const client=new Client({name:'videolens-export',version:'1.0'});
await client.connect(new StdioClientTransport({command:process.execPath,args:[path.join(root,'server.mjs')]}));
try {
  const result=await client.callTool({name:'videolens_inspect',arguments:args},undefined,{timeout:180000});
  if(result.isError) throw Error(result.content.filter(c=>c.type==='text').map(c=>c.text).join('\n'));
  const exports=path.join(root,'exports');
  await fs.mkdir(exports,{recursive:true});
  const dir=await fs.mkdtemp(path.join(exports,'evidence-'));
  const notes=[];
  let n=0;
  for(const item of result.content) {
    if(item.type==='text') notes.push(item.text);
    if(item.type==='image'&&item.mimeType==='image/jpeg') {
      const name='image-'+String(++n).padStart(2,'0')+'.jpg';
      await fs.writeFile(path.join(dir,name),Buffer.from(item.data,'base64'));
      notes.push('Image file: '+name);
    }
  }
  await fs.writeFile(path.join(dir,'evidence.txt'),notes.join('\n\n'),'utf8');
  console.log(dir);
} finally {await client.close();}
