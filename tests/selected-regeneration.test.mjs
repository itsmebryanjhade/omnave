import assert from 'node:assert/strict';
import test from 'node:test';
import { makeRegenerationPlan, normalizeRegenerationPlan, parseRegenerationReply, applyRegeneration, regenerationPrompt } from '../features/desk/generation/regeneration.ts';
import { exportPackage } from '../features/desk/portable/exportPackage.ts';
import { parsePackage } from '../features/desk/portable/parsePackage.ts';
import { planImport } from '../features/desk/portable/importPlan.ts';
import { recordedArtifactSources } from '../features/desk/generation/artifactSource.ts';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const source={workspaceId:id(90),noteId:id(91),title:'Cells',text:'The cell membrane controls movement into and out of the cell. Mitochondria release usable energy from nutrients.',version:2,method:'ai'};
const oldSource={...source,version:1,text:'A former saved passage.'};
const set={id:id(1),workspaceId:id(2),title:'My title',version:4,updatedAt:'2026-11-17T00:00:00Z',source:oldSource,cards:[{id:id(3),front:'Energy?',back:'My edited answer'},{id:id(4),front:'PRIVATE UNSELECTED',back:'Keep exactly'}]};
const target={kind:'flashcards',data:set};
const plan=()=>makeRegenerationPlan(target,[id(3)],source,'Make it clearer');
const reply=p=>parseRegenerationReply({replacements:[{targetId:p.items[0].id,value:{front:'What releases energy?',back:'Mitochondria.'},evidence:['Mitochondria release usable energy from nutrients.']}]},p);
test('selection envelope excludes unselected content and enforces count/text/source bounds',()=>{
 const p=plan();assert.equal(p.credits,1);assert.equal(p.targetVersion,4);assert.equal(p.items.length,1);
 assert.ok(!JSON.stringify(p).includes('PRIVATE UNSELECTED'));assert.ok(!regenerationPrompt(p).includes('PRIVATE UNSELECTED'));
 for(const selected of [[],[id(3),id(3)],[id(99)]])assert.throws(()=>makeRegenerationPlan(target,selected,source,''));
 assert.throws(()=>normalizeRegenerationPlan({...p,items:Array(11).fill(p.items[0])}));
 assert.throws(()=>normalizeRegenerationPlan({...p,targetVersion:0}));
 assert.throws(()=>normalizeRegenerationPlan({...p,source:{...source,text:'short'}}));
});
test('only matching complete source-supported replies may become replacements',()=>{
 const p=plan();assert.equal(reply(p).replacements[0].value.id,id(3));
 for(const raw of [{replacements:[]},{replacements:[{targetId:id(4),value:{front:'Front',back:'Back'},evidence:[source.text]}]},{replacements:[{targetId:id(3),value:{front:'Front',back:'Back'},evidence:['outside fact']}]}])assert.throws(()=>parseRegenerationReply(raw,p));
});
test('apply retains order, unselected objects, identities, title and old provenance, and rejects stale material',()=>{
 const p=plan(),before=JSON.stringify(set),updated=applyRegeneration(target,p,reply(p),'2026-11-17T01:00:00Z');
 assert.equal(updated.cards[0].id,id(3));assert.equal(updated.cards[0].back,'Mitochondria.');
 assert.deepEqual(recordedArtifactSources(updated).map(s=>s.version),[1,2]);
 assert.deepEqual(recordedArtifactSources({questions:[{source}]}),[source]);
 assert.deepEqual(updated.cards[1],set.cards[1]);assert.equal(updated.title,set.title);assert.equal(updated.version,5);
 assert.deepEqual(updated.source,oldSource);assert.equal(updated.cards[0].source.version,2);assert.equal(JSON.stringify(set),before);
 assert.throws(()=>applyRegeneration({kind:'flashcards',data:{...set,version:5}},p,reply(p),'now'),{code:'SOURCE_VERSION_CONFLICT'});
});
test('a summary passage replacement preserves every character outside the selected offsets',()=>{
 const markdown='First paragraph.\n\nEnergy paragraph.\n\nLast paragraph.\n';
 const summary={id:id(20),workspaceId:id(21),title:'Summary',version:1,updatedAt:'old',markdown,sourceNoteId:null,sourceNoteVersion:null};
 const start=markdown.indexOf('Energy'),end=start+'Energy paragraph.'.length;
 const p=makeRegenerationPlan({kind:'summary',data:summary},{start,end},source,'');
 const r=parseRegenerationReply({replacements:[{targetId:summary.id,value:'Mitochondria release energy.',evidence:[source.text]}]},p);
 const updated=applyRegeneration({kind:'summary',data:summary},p,r,'2026-11-17T01:00:00Z');
 assert.equal(updated.markdown,markdown.slice(0,start)+r.replacements[0].value+markdown.slice(end));
 assert.equal(updated.passages[0].text,'Mitochondria release energy.');assert.equal(updated.passages[0].source.version,2);
 assert.throws(()=>makeRegenerationPlan({kind:'summary',data:summary},{start:2,end:2},source,''));
});

test('mixed old/new item snapshots survive packages and source conflict remapping',async()=>{
 const p=plan(),updated=applyRegeneration(target,p,reply(p),'2026-11-17T01:00:00Z');
 const now='2026-11-17T01:00:00Z',sourceNote={id:source.noteId,workspaceId:source.workspaceId,title:source.title,markdown:source.text,version:2,updatedAt:now};
 const workspaces=[{id:set.workspaceId,title:set.title,sourceType:null,lastOpenedTab:'flashcards',updatedAt:now,note:null},{id:source.workspaceId,title:source.title,sourceType:'note',lastOpenedTab:'note',updatedAt:now,note:sourceNote}];
 const local={libraryId:id(99),workspaces,flashcardSets:[updated],quizzes:[],summaries:[],originals:[],flashcardSessions:[],flashcardEvents:[],quizAttempts:[]};
 const output=await exportPackage(local,workspaces.map(w=>w.id),{includeHistory:false,createdAt:now}),parsed=await parsePackage(output.blob);
 const portable=parsed.workspaces.find(w=>w.id===set.workspaceId).flashcardSets[0];assert.equal(portable.source.version,1);assert.deepEqual(portable.cards[0].source,updated.cards[0].source);assert.equal(portable.cards[1].source,undefined);
 let n=300;const imported=planImport({...local,flashcardSets:[],workspaces:[{...workspaces[1],note:{...sourceNote,markdown:'A conflicting source copy'}}]},parsed,()=>id(n++),now);
 const copied=imported.workspaces.find(w=>w.sourceId===source.workspaceId),cards=imported.workspaces.find(w=>w.sourceId===set.workspaceId).workspace.flashcardSets[0].cards;
 assert.equal(cards[0].source.workspaceId,copied.workspaceId);assert.equal(cards[0].sourceRefs[0].noteId,copied.workspace.note.id);assert.equal(cards[0].source.version,2);
});
