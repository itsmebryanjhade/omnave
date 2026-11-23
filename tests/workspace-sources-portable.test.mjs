import assert from 'node:assert/strict';
import test from 'node:test';
import { exportPackage } from '../features/desk/portable/exportPackage.ts';
import { parsePackage } from '../features/desk/portable/parsePackage.ts';
import { openPackage } from '../features/desk/portable/packageModel.ts';
import { planImport } from '../features/desk/portable/importPlan.ts';
import { exportNoteBackup, parseNoteBackup, planRestore } from '../features/desk/storage/noteBackup.ts';
import { updateSourceAttachments } from '../features/desk/sources/model.ts';

const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const now='2026-11-17T00:00:00.000Z';
const note=n=>({id:id(n),title:`Note ${n}`,sourceType:'note',lastOpenedTab:'note',updatedAt:now,note:{id:id(n+100),workspaceId:id(n),title:`Note ${n}`,markdown:`Source text ${n}`,version:1,updatedAt:now}});
const local=(workspaces=[])=>({libraryId:id(999),workspaces,flashcardSets:[],quizzes:[],summaries:[],originals:[],flashcardSessions:[],flashcardEvents:[],quizAttempts:[]});
const attached=()=>updateSourceAttachments(note(1),[note(2),note(3)],[id(2),id(3)],0,now);
const fresh=()=>{let n=1000;return()=>id(n++);};

test('portable packages keep multiple attached text copies even when originals are not selected',async()=>{
  const workspace=attached();
  const {blob}=await exportPackage(local([workspace]),[workspace.id],{includeHistory:false,createdAt:now});
  const parsed=await parsePackage(blob);
  assert.deepEqual(parsed.workspaces[0].attachedSources,workspace.attachedSources);
  const plan=planImport(local(),parsed,fresh(),now);
  assert.equal(plan.workspaces[0].workspace.attachedSources.length,2);
  const again=planImport(local([workspace]),parsed,fresh(),now);
  assert.equal(again.workspaces[0].outcome,'unchanged');
});

test('attachment differences make a conflict copy and references follow source copies travelling together',async()=>{
  const workspace=attached();
  const {blob}=await exportPackage(local([workspace,note(2),note(3)]),[id(1),id(2),id(3)],{includeHistory:false,createdAt:now});
  const parsed=await parsePackage(blob);
  const changed=note(2);changed.note.markdown='Locally edited source';
  const plan=planImport(local([note(1),changed]),parsed,fresh(),now);
  const owner=plan.workspaces.find(item=>item.sourceId===id(1));
  const copied=plan.workspaces.find(item=>item.sourceId===id(2));
  assert.equal(owner.outcome,'conflict-copy');assert.equal(copied.outcome,'conflict-copy');
  assert.equal(owner.workspace.attachedSources[0].workspaceId,copied.workspace.id);
  assert.equal(owner.workspace.attachedSources[0].noteId,copied.workspace.note.id);
  assert.equal(owner.workspace.attachedSources[0].text,'Source text 2');
  assert.equal(workspace.attachedSources[0].workspaceId,id(2));
});

test('note backup preserves attachments and attachment changes are a restore conflict',()=>{
  const workspace=attached(), parsed=parseNoteBackup(exportNoteBackup(workspace));
  assert.deepEqual(parsed.attachedSources,workspace.attachedSources);
  const restored=planRestore({incoming:parsed,byWorkspaceId:note(1),bySourceId:note(1),newId:fresh(),now});
  assert.equal(restored.outcome,'conflict-copy');
  assert.deepEqual(restored.workspace.attachedSources,workspace.attachedSources);
});

test('package and backup readers reject malformed source attachments',async()=>{
  const workspace=attached();
  const {blob}=await exportPackage(local([workspace]),[workspace.id],{includeHistory:false,createdAt:now});
  const pkg=await openPackage(blob);
  for(const change of [{version:0},{workspaceId:workspace.id},{noteId:'invalid'},{text:9}]) {
    const rows=[{...workspace,attachedSources:[{...workspace.attachedSources[0],...change}]}];
    const injected={manifest:pkg.manifest,names:()=>pkg.names(),readVerified:name=>name==='records/workspaces.json'?Promise.resolve(new TextEncoder().encode(JSON.stringify(rows))):pkg.readVerified(name)};
    await assert.rejects(parsePackage(injected),e=>e.code==='PACKAGE_INVALID');
    const backup=JSON.parse(exportNoteBackup(workspace));backup.workspace.attachedSources=rows[0].attachedSources;
    assert.throws(()=>parseNoteBackup(JSON.stringify(backup)));
  }
});
