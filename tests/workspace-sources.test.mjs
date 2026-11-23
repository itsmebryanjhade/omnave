import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeAttachedSources, updateSourceAttachments } from '../features/desk/sources/model.ts';

const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const now = '2026-11-17T00:00:00.000Z';
const note = n => ({id:id(n),title:`Source ${n}`,sourceType:'note',lastOpenedTab:'note',updatedAt:now,note:{id:id(n+100),workspaceId:id(n),title:`Source ${n}`,markdown:`Saved text ${n}`,version:1,updatedAt:now}});
const owner = () => ({...note(1),quiz:{id:id(200),title:'Kept'}});
const save = (workspace, sources, ids, version=0, refreshId) => updateSourceAttachments(workspace,sources,ids,version,now,refreshId);

test('legacy workspaces have no attachments; multiple snapshots preserve the note and other tools',()=>{
  assert.deepEqual(normalizeAttachedSources(undefined,id(1)),[]);
  const workspace=owner(), sources=[note(2),note(3)];
  const out=save(workspace,sources,[id(2),id(3)]);
  assert.equal(out.sourcesVersion,1);
  assert.deepEqual(out.attachedSources.map(s=>s.text),['Saved text 2','Saved text 3']);
  assert.deepEqual(out.note,workspace.note);assert.deepEqual(out.quiz,workspace.quiz);
  assert.equal(workspace.attachedSources,undefined);
});

test('self references, duplicates, missing notes, unfinished conversion and stale saves are rejected',()=>{
  for(const selected of [[id(1)],[id(2),id(2)],['bad'],[id(5)]]) assert.throws(()=>save(owner(),[note(2)],selected));
  assert.throws(()=>save(owner(),[{...note(2),sourceType:'upload',note:{...note(2).note,conversionStatus:'processing'}}],[id(2)]));
  assert.throws(()=>save(owner(),[{...note(2),note:null}],[id(2)]));
  const current=save(owner(),[note(2)],[id(2)]);
  assert.throws(()=>save(current,[note(3)],[id(3)],0),e=>e.code==='SOURCE_VERSION_CONFLICT');
});

test('snapshots stay pinned until explicitly refreshed; detach does not change the source',()=>{
  const source=note(2), first=save(owner(),[source],[source.id]);
  const edited={...source,note:{...source.note,markdown:'Changed',version:2}};
  const kept=save(first,[edited],[source.id],1);
  assert.equal(kept.attachedSources[0].version,1);
  const refreshed=save(kept,[edited],[source.id],2,source.id);
  assert.equal(refreshed.attachedSources[0].version,2);
  assert.equal(refreshed.attachedSources[0].text,'Changed');
  assert.equal(save(refreshed,[],[],3).attachedSources.length,0);
  assert.equal(source.note.markdown,'Saved text 2');
  assert.equal(save(first,[],[source.id],1).attachedSources[0].text,'Saved text 2');
});

test('untrusted snapshot fields and aggregate size are bounded',()=>{
  const good=save(owner(),[note(2)],[id(2)]).attachedSources[0];
  assert.equal(normalizeAttachedSources([{...good,secret:'never export'}],id(1))[0].secret,undefined);
  for(const bad of [[{...good,version:0}],[{...good,title:'x'.repeat(256)}],[{...good,noteId:'bad'}],Array(6).fill(good),[{...good,text:'x'.repeat(500001)}],[good,good]]) assert.throws(()=>normalizeAttachedSources(bad,id(1)));
});
