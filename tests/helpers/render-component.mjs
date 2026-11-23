import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

// Panels a component only shows after the learner opens them; their own dependencies are not needed for these renders.
const stubs = {
  './CloudDraftSection': { CloudDraftSection: () => null },
  './FlashcardDraftPanel': { FlashcardDraftPanel: () => null },
  './NoteBackupControls': { NoteBackupControls: () => null },
  './SourceArtifacts': { ItemSourceRevisions: () => null, SourceReference: ({ children }) => children },
  '../storage/StorageSwitch': { StorageSwitch: () => createElement('nav', { 'aria-label': 'Note storage' }) },
};

// Transpiles a .tsx file and its local .tsx imports (shared UI kit included). Local .ts files load through Node's
// TypeScript runner, which needs their explicit extension; '@/' resolves from the repository root.
function load(path) {
  const loaded = { exports: {} };
  const source = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const require = createRequire(path);
  const resolve = (id) => {
    if (stubs[id]) return stubs[id];
    const base = id.startsWith('@/') ? resolvePath(ROOT, id.slice(2)) : id.startsWith('.') ? resolvePath(dirname(path), id) : null;
    if (base && existsSync(`${base}.tsx`)) return load(`${base}.tsx`);
    if (base && existsSync(`${base}.ts`)) return require(`${base}.ts`);
    return require(id);
  };
  new Function('require', 'module', 'exports', source)(resolve, loaded, loaded.exports);
  return loaded.exports;
}

export function renderComponent(file, name, props) {
  return renderToStaticMarkup(createElement(load(fileURLToPath(file))[name], props));
}
