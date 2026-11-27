import {build} from 'esbuild';
import {readFile,writeFile,readdir,mkdir,copyFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {zipSync} from 'fflate';
import path from 'node:path';

const sourceRoot=process.argv[2]?path.resolve(process.argv[2]):fileURLToPath(new URL('../source',import.meta.url));
const source=path.join(sourceRoot,'dist');
const destination=process.argv[3]?path.resolve(process.argv[3]):source;
const staging=await mkdtemp(path.join(tmpdir(),'training-lab-offline-'));
try {
 await bundleClassicPages(source,staging);
 await mkdir(destination,{recursive:true});
 await buildSingleFile(staging,destination);
 const entries=Object.fromEntries(await Promise.all((await readdir(staging)).sort().map(async name=>[
  name,await readFile(path.join(staging,name))
 ])));
 entries['使用说明.txt']=await readFile(new URL('./win7-readme.txt',import.meta.url));
 await writeFile(path.join(destination,'windows7-training.zip'),zipSync(entries,{level:6}));
 console.log('Offline HTML and ZIP generated in '+destination);
} finally {
 await rm(staging,{recursive:true,force:true});
}

async function bundleClassicPages(source,output){
 const files=await readdir(source);
 const embedded={
   'app.js':['method-rules.json','templates.json'],
   'fine-app.js':['fine-templates.json','fine-rules.json'],
   'cement-app.js':['cement-templates.json','water-cement-templates.json','cement-mapping.json'],
   'water-app.js':['water-templates.json'],
   'water-sand-app.js':['water-sand-templates.json']
 };
 for(const [entry,jsonFiles] of Object.entries(embedded)){
   const js=await readFile(path.join(source,entry),'utf8');
   const imports=js.match(/^import\s+\{[^}]+\}\s+from\s+['"][^'"]+['"];?/gm)??[];
   const jsonImports=jsonFiles.map((file,i)=>'import data'+i+' from "./'+file+'";');
   const lookup=jsonFiles.map((file,i)=>JSON.stringify(file)+':data'+i);
   const body=js.replace(/^import\s+\{[^}]+\}\s+from\s+['"][^'"]+['"];?/gm,'').replace(/\bfetch\(/g,'readBundledData(');
   const contents=[...imports,...jsonImports,
     'const bundledData={'+lookup.join(',')+'};',
     'async function readBundledData(url){const name=url.split("?")[0].split("/").pop();if(!Object.hasOwn(bundledData,name))throw Error("缺少离线文件 "+name);return {ok:true,json:async()=>structuredClone(bundledData[name])}}',
     '(async function(){'+body+'})().catch(error=>{document.getElementById("content").textContent="页面打开失败："+error.message;console.error(error)});'
   ].join('\n');
   await build({stdin:{contents,resolveDir:source,sourcefile:entry},outfile:path.join(output,entry),charset:'utf8',
     bundle:true,format:'iife',platform:'browser',target:['chrome109','firefox115'],minifySyntax:true,
     plugins:[{name:'local-imports',setup(builder){builder.onResolve({filter:/^\.\/.*\.js\?v=/},args=>({path:path.resolve(args.resolveDir,args.path.split('?')[0])}));}}]
   });
 }
 for(const file of files.filter(f=>['index','fine','cement','water','water-sand','water-cement'].some(page=>f===page+'.html'))){
   let html=await readFile(path.join(source,file),'utf8');
   html=html.replace(/(\.css)\?v=\d+/g,'$1').replace(/<script type="module" src="([^"?]+)(?:\?v=\d+)?"><\/script>/,
      '<script>if(!window.structuredClone || !Array.prototype.at || !Object.hasOwn){document.getElementById("content").innerHTML="<p>请使用 Chrome 109 或 Firefox 115 ESR 打开此培训网站。</p>"}</script><script src="$1"></script>');
   await writeFile(path.join(output,file),html);
 }
 for(const file of files.filter(f=>f.endsWith('.css') || f.endsWith('rules.json')))await copyFile(path.join(source,file),path.join(output,file));
}

async function buildSingleFile(source,output){
const names=['index','fine','cement','water','water-sand','water-cement'];
const pages={};
const styles={};
const scripts={};
for(const name of names){
 const page=await readFile(path.join(source,name+'.html'),'utf8');
 const [,attributes,body]=page.match(/<body([^>]*)>([\s\S]+?)<script>/);
 const [,title]=page.match(/<title>([^<]+)<\/title>/);
 const sheets=[...page.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(match=>match[1]);
 const [,script]=page.match(/<script src="([^"]+)"><\/script>/);
 pages[name]={title,body,sheets,script,domain:attributes.includes('data-cement-domain="waterway"')?'waterway':''};
 for(const sheet of sheets)styles[sheet]??=await readFile(path.join(source,sheet),'utf8');
 if(!Object.hasOwn(scripts,script)){
  let js=await readFile(path.join(source,script),'utf8');
  for(const module of [...names].sort((a,b)=>b.length-a.length))js=js.replaceAll(module+'.html','#'+module);
  scripts[script]=js;
 }
}
const rules={};
for(const name of ['method-rules.json','fine-rules.json','cement-rules.json']){
 rules[name]=await readFile(path.join(source,name),'utf8');
}
const data=JSON.stringify({pages,styles,scripts,rules}).replaceAll('<','\\u003c');
await writeFile(path.join(output,'training-offline.html'),`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>材料试验训练台 · 离线版</title>
</head>
<body class="lab-shell">
<p id="startup">请用 Chrome 109、Firefox 115 ESR 或较新的兼容浏览器打开此文件。</p>
<script type="application/json" id="offline-data">${data}</script>
<script>
(function () {
  if (!window.structuredClone || !Array.prototype.at || !Object.hasOwn) return;
  const payload = document.getElementById('offline-data');
  const data = JSON.parse(payload.textContent);
  const module = location.hash.slice(1);
  const page = Object.hasOwn(data.pages, module) ? data.pages[module] : data.pages.index;
  document.title = page.title;
  if (page.domain) document.body.dataset.cementDomain = page.domain;
  for (const name of page.sheets) {
    const style = document.createElement('style');
    style.textContent = data.styles[name];
    document.head.append(style);
  }
  window.addEventListener('hashchange', function () { location.reload(); });
  document.addEventListener('click', function (event) {
    const link = event.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (!Object.hasOwn(data.rules, href)) return;
    event.preventDefault();
    const url = URL.createObjectURL(new Blob([data.rules[href]], {type:'application/json'}));
    window.open(url, '_blank', 'noopener');
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  });
  document.getElementById('startup').remove();
  document.body.insertAdjacentHTML('afterbegin', page.body);
  payload.remove();
  const app = document.createElement('script');
  app.textContent = data.scripts[page.script];
  document.body.append(app);
}());
</script>
</body>
</html>
`);
}
