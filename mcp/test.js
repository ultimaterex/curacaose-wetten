import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import assert from 'node:assert/strict';
const client=new Client({name:'smoke',version:'1'});
const installed=process.argv[2];
await client.connect(new StdioClientTransport(installed?{command:'npx',args:['-y',installed]}:{command:process.execPath,args:['mcp/index.js']}));
try {
 const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert(!r.isError,r.content[0].text);return JSON.parse(r.content[0].text)};
 console.log((await client.listTools()).tools.map(t=>t.name));
 const slug='pb-2022-123';
 console.log((await call('list_all_laws',{})).total);
 assert((await call('search_legislation',{query:'arbeid',law_slug:slug})).total>0);
 assert((await call('get_law_structure',{slug})).total>1);
 assert((await call('get_article',{law_slug:slug,article_id_or_number:'1'})).text.length>0);
 assert((await client.callTool({name:'get_law_structure',arguments:{slug:'../laws_index'}})).isError);
 assert((await client.getPrompt({name:'legal_consultation',arguments:{topic:'vakantie'}})).messages.length);
 const a=await call('get_article',{law_slug:'cvdr143989-1',article_id_or_number:'1613a'});
 assert(a.text.includes('arbeidsovereenkomst')&&a.status.includes('Historische')&&a.path.length>1);
 console.log(a.title,a.link);
 const b=await call('get_article',{law_slug:'pb-2025-236',article_id_or_number:'2'});
 assert(b.text.includes('1 januari 2026'));
 assert((await call('list_all_laws',{category:'Arbeid'})).total>22);
 assert((await call('search_register',{query:'minimumloon'})).total>0);
 const c=await call('get_article',{law_slug:'pb-2026-98',article_id_or_number:'1'});
 assert(c.pdf.endsWith('.pdf')&&c.text.includes('landsbemiddelaar'));
 console.log('OK');
}finally{await client.close()}
