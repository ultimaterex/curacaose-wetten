#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { readFileSync } from 'node:fs';
import { z } from 'zod';

const read = file => JSON.parse(readFileSync(new URL('../docs/data/'+file+'.json',import.meta.url),'utf8'));
const laws = read('laws_index');
const bySlug = new Map(laws.map(l=>[l.slug,l]));
const server = new McpServer({name:'curacaose-wetten-mcp',version:'1.4.0'});
const warning = 'Onvolledige collectie. Controleer de brontekst, latere wijzigingen en geldigheid. CVDR-teksten zijn historische versies.';
const norm = s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const str = z.string().trim().min(1).max(300);
const offset = z.number().int().nonnegative().default(0);
const output = data => ({content:[{type:'text',text:JSON.stringify({warning,...data})}]});
const fail = text => ({isError:true,content:[{type:'text',text}]});
const get = slug => bySlug.has(slug) ? read('laws/'+slug) : null;
const page = (all,i,n)=>({total:all.length,next_offset:i+n<all.length?i+n:null,results:all.slice(i,i+n)});
const fields = a=>a.path||[a.book_name,a.title_name,a.chapter_name,a.afdeling_name].filter(Boolean);
const relations=read('relations');
function context(slug,start=0,limit=6){
 const {links,...metadata}=relations[slug];
 const related=links.slice(start,start+limit).map(edge=>{
   const law=bySlug.get(edge.slug);
   const proof=bySlug.get(edge.evidence);
   return {...edge,name:law.name,citation:law.citation,effective:relations[law.slug].effective,
     source:edge.url||proof.source,
     link:'https://ultimaterex.github.io/curacaose-wetten/#/law/'+edge.evidence+(edge.article?'/art-'+edge.article:'')};
 });
 return {...metadata,total:links.length,next_offset:start+limit<links.length?start+limit:null,related};
}
server.registerTool('get_law_relations',{description:'Source type, effective date when known, alerts and supporting publications. Follow next_offset. Review flags are leads only. Publication type does not establish present validity.',inputSchema:{slug:str,offset}},({slug,offset})=>{
 const law=bySlug.get(slug);
 return law?output({slug,status:law.status,source:law.source,...context(slug,offset,20)}):fail('Unknown slug');
});
function cite(l,a){
  return {context:context(l.slug),law:l.name,slug:l.slug,citation:l.citation,status:l.status,source:l.source+(a.page?'#page='+a.page:''),pdf:l.pdf,related:l.related,companions:l.companions,amendment:a.amendment,id:a.id,title:a.title,
    link:'https://ultimaterex.github.io/curacaose-wetten/#/law/'+l.slug+'/art-'+a.id};
}
server.registerTool('list_all_laws',{description:'Browse publications with citations. Set archive=true to include historical CVDR texts. Optional title, category and offset. Follow next_offset until null.',inputSchema:{query:str.optional(),category:str.optional(),archive:z.boolean().default(false),offset,limit:z.number().int().min(1).max(100).default(50)}},({query,category,archive,offset,limit})=>{
 const matches=laws.filter(l=>(archive||!l.archive)&&(!category||norm(l.category||'')===norm(category))&&(!query||norm([l.name,l.citation,l.slug].join(' ')).includes(norm(query))));
 return output(page(matches.map(({name,slug,citation,category,article_count,status})=>({name,slug,citation,category,article_count,status,kind:relations[slug].kind,effective:relations[slug].effective,alerts:relations[slug].alerts,relations_count:relations[slug].links.length})),offset,limit));
});
let idx,withArchive;
server.registerTool('search_legislation',{description:'Full-text search for all terms. Returns source version, excerpts and article links. Use archive=true to include historical CVDR records.',inputSchema:{query:str,law_slug:str.optional(),archive:z.boolean().default(false),offset,limit:z.number().int().min(1).max(20).default(5)}},({query,law_slug,archive,offset,limit})=>{
 if(law_slug&&!bySlug.has(law_slug))return fail('Unknown law_slug');
 idx??=read('search_index');
 if(archive)withArchive??=idx.concat(read('archive_index'));
 const words=norm(query).split(/\s+/);
 const hits=[];
 for(const a of archive?withArchive:idx){
   if(law_slug&&a.law_slug!==law_slug)continue;
   const l=bySlug.get(a.law_slug);
   if(!archive&&l.archive)continue;
   const title=norm(l.name+' '+a.title),body=norm(a.text);
   if(!words.every(w=>body.includes(w)||title.includes(w)))continue;
   const pos=Math.max(0,body.indexOf(words[0])-90);
   const score=words.reduce((v,w)=>v+Number(title.includes(w))*2+Number(body.includes(w)),l.archive?0:1);
   hits.push({score,...cite(l,a),excerpt:a.text.slice(pos,pos+420)});
 }
 return output(page(hits.sort((a,b)=>b.score-a.score),offset,limit));
});
server.registerTool('get_law_structure',{description:'Get the hierarchy and section IDs in publication order. Follow next_offset for more.',inputSchema:{slug:str,offset}},({slug,offset})=>{
 const d=get(slug);
 return d?output({law:d.law_info,context:context(slug),...page(d.articles.map(a=>({id:a.id,title:a.title,amendment:a.amendment,path:fields(a)})),offset,100)}):fail('Unknown slug');
});
server.registerTool('get_article',{description:'Get a complete indexed section by ID or article number, with source and structural context.',inputSchema:{law_slug:str,article_id_or_number:z.union([str,z.number()])}},({law_slug,article_id_or_number})=>{
 const d=get(law_slug);
 if(!d)return fail('Unknown law_slug');
 const label=v=>norm(String(v)).replace(/^(artikel|art\.?)\s*/,'').replace(/\.$/,'');
 const matches=d.articles.filter(a=>a.id===article_id_or_number||label(a.title)===label(article_id_or_number)||label(a.number||'')===label(article_id_or_number));
 if(!matches.length)return fail('Article not found. Check get_law_structure.');
 if(matches.length>1)return output({context:context(law_slug),ambiguous:true,choose_id:matches.map(a=>({id:a.id,title:a.title,amendment:a.amendment,path:fields(a)}))});
 const a=matches[0];
 if(a.heading_only)return fail('Heading without a separate text. Check '+d.law_info.source);
 return output({...cite(d.law_info,a),path:fields(a),text:a.text});
});
server.registerTool('get_labor_coverage',{description:'Labor coverage, government indexes, local publication IDs and unresolved issues. Historical IDs are identified by cvdr.',inputSchema:{}},()=>{
 const {labor,chapter,island,gt}=read('coverage');
 return output({chapter,island,gt,...labor});
});
server.registerTool('search_register',{description:'Search official publication references by title or publication number, including entries without a local text. A shared number does not imply identical contents.',inputSchema:{query:str,offset,limit:z.number().int().min(1).max(50).default(15)}},({query,offset,limit})=>{
 const terms=norm(query).split(/\s+/);
 return output(page(read('register').filter(x=>terms.every(t=>norm(x.name+' '+x.pb+' '+x.ref).includes(t))),offset,limit));
});
server.registerPrompt('legal_consultation',{description:'Research a Curaçao law question with primary citations.',argsSchema:{topic:str}},({topic})=>({messages:[{role:'user',content:{type:'text',text:'Onderzoek voor Curaçao met search_legislation en get_article. Vermeld bij elke conclusie artikel, versie en bronlink. Controleer context en get_law_relations op wijzigingen, intrekkingen en uitzonderingen. Behandel review=true als onbevestigd. Een consolidatie bewijst geen huidige geldigheid. Benoem ontbrekende bronnen en behandel historische tekst niet als geldend recht. Vraag: '+topic}}]}));
await server.connect(new StdioServerTransport());


