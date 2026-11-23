import http from 'node:http';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const files = new Map([
  ['/', 'tests/local-note-store.browser.html'],
  ['/workspace-generation', 'tests/workspace-generation.browser.html'],
  ['/features/desk/noteModel.ts', 'features/desk/noteModel.ts'],
  ['/features/desk/storage/localNotes.ts', 'features/desk/storage/localNotes.ts'],
]);
const pkg=JSON.parse(await readFile('package.json','utf8'));
const imports={};
for(const [key,file] of Object.entries(pkg.imports??{})){
  if(file.startsWith('./features/')&&!file.includes('/server/')){const url='/'+file.slice(2);files.set(url,file.slice(2));imports[key]=url;}
}
files.set('/features/desk/storage/localNotes.ts','features/desk/storage/localNotes.ts');

const server = http.createServer(async (request, response) => {
  const file = files.get(new URL(request.url, 'http://localhost').pathname);
  if (!file || request.method !== 'GET') {
    response.writeHead(404).end();
    return;
  }
  try {
    const source = await readFile(file, 'utf8');
    const isModule = file.endsWith('.ts');
    let body = isModule
      ? ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
      : source;
    if(!isModule)body=body.replace(/<script type="importmap">[\s\S]*?<\/script>/,`<script type="importmap">${JSON.stringify({imports})}</script>`);
    response.writeHead(200, {
      'Content-Type': isModule ? 'text/javascript' : 'text/html',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; connect-src 'none'; frame-src 'self'",
    }).end(body);
  } catch {
    response.writeHead(404).end('Module not implemented yet');
  }
});

server.listen(0, '127.0.0.1', () => {
  console.log(`Local IndexedDB test: http://127.0.0.1:${server.address().port}/`);
});
