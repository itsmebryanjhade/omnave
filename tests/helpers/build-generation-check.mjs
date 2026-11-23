// Builds a temporary, same-origin browser check using the installed TypeScript compiler and actual local-store modules.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';

const root=process.cwd();
const fixture=process.argv[2]??'tests/workspace-generation.browser.html';
const isolatedName=fixture.endsWith('selected-regeneration.browser.html')?'omnave-regeneration-verification':'omnave-generation-verification-v3';
const destination=path.resolve(root,'public/__workspace-generation-check');
if(!destination.startsWith(path.resolve(root,'public')+path.sep))throw new Error('Unexpected test output directory');
const pkg=JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));
const files=new Set(['./features/desk/storage/localNotes.ts']);
const imports={};
const url=file=>'/__workspace-generation-check/'+file.slice(2)+'.js';
for(const [key,file] of Object.entries(pkg.imports))if(file.startsWith('./features/')&&!file.includes('/server/')){files.add(file);imports[key]=url(file);}
for(const file of files){
 const source=await readFile(path.join(root,file),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
 const target=path.join(destination,file.slice(2)+'.js');await mkdir(path.dirname(target),{recursive:true});await writeFile(target,code);
 if(file==='./features/desk/storage/localDb.ts')await writeFile(path.join(destination,'isolated-db.js'),code.replaceAll('omnave-local-library',isolatedName));
}
if(!['tests/workspace-generation.browser.html','tests/workspace-sources.browser.html','tests/generation-source-selection.browser.html','tests/source-revisions.browser.html','tests/selected-regeneration.browser.html','tests/save-transfer.browser.html'].includes(fixture))throw new Error('Unknown browser fixture');
const template=await readFile(path.join(root,fixture),'utf8');
for(const isolated of [false,true]){
 const map={...imports};if(isolated)map['#local-db']='/__workspace-generation-check/isolated-db.js';
 let html=template.replace(/<script type="importmap">[\s\S]*?<\/script>/,`<script type="importmap">${JSON.stringify({imports:map})}</script>`).replaceAll("'/features/desk/storage/localNotes.ts'",JSON.stringify(url('./features/desk/storage/localNotes.ts')));
 if(isolated)html=html.replaceAll('omnave-local-library',isolatedName);
 await writeFile(path.join(destination,isolated?'isolated.html':'index.html'),html);
}
console.log('Temporary browser checks: /__workspace-generation-check/isolated.html and /__workspace-generation-check/index.html');
