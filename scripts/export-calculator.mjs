import {build} from 'vite';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const file=process.argv[2];
if(!file) throw Error('Specify output HTML path');
const {output}=await build({configFile:false,logLevel:'error',build:{
  write:false,assetsInlineLimit:1e7,cssCodeSplit:false,
  rollupOptions:{input:resolve('web/calculator/app.jsx'),output:{format:'iife',inlineDynamicImports:true}}
}});
const js=output.find(a=>a.type==='chunk').code;
const css=output.find(a=>a.fileName.endsWith('.css')).source;
const page=(await readFile('web/calculator/index.html','utf8'))
 .replace(/<link rel="icon".*?>/,'')
 .replace('</head>',()=>'<style>'+css+'</style></head>')
 .replace(/<script type="module".*?<\/script>/,()=>'<script>'+js.replaceAll('</script','<\\/script')+'</script>');
if(/<script[^>]+src=|<link[^>]+href=|url\((?!["']?data:)/.test(page.split('</head>')[0])) throw Error('External asset');
await writeFile(file,page);
