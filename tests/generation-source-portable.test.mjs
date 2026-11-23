import assert from 'node:assert/strict';
import test from 'node:test';
import { exportPackage } from '../features/desk/portable/exportPackage.ts';
import { parsePackage } from '../features/desk/portable/parsePackage.ts';
import { planImport } from '../features/desk/portable/importPlan.ts';
import { buildAcceptedStudy } from '../features/desk/generation/storage.ts';
import { planStudyGeneration } from '../features/desk/generation/model.ts';
import { selectGenerationSources } from '../features/desk/generation/sourceSelection.ts';
import { artifactSources } from '../features/desk/generation/artifactSource.ts';
import { refsForSources } from '../features/desk/generation/sourceRevisions.ts';

const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const now='2026-11-17T00:00:00.000Z';
const note=n=>({id:id(n),title:`Note ${n}`,sourceType:'note',lastOpenedTab:'note',updatedAt:now,note:{id:id(n+100),workspaceId:id(n),title:`Note ${n}`,markdown:`Source ${n} says cells are basic units of life. Membranes control movement into and out of cells.`,version:1,updatedAt:now}});
const local=(workspaces=[],summaries=[])=>({libraryId:id(999),workspaces,summaries,flashcardSets:[],quizzes:[],originals:[],flashcardSessions:[],flashcardEvents:[],quizAttempts:[]});
const fresh=()=>{let n=1000;return()=>id(n++);};
async function fixture(missingOriginal=false){
 const notes=[note(1),note(2)];
 const sources=notes.map(w=>({workspaceId:w.id,noteId:w.note.id,title:w.title,text:w.note.markdown,version:1,method:'ai'}));
 if(missingOriginal)sources[0].noteId=id(99);
 const source=selectGenerationSources(sources,sources.map(s=>({workspaceId:s.workspaceId,text:s.text})));
 const plan=planStudyGeneration({kind:'summary',workspaceId:id(9),source});
 const draft={id:id(10),plan,reply:{title:'Cells',markdown:'Cells are units of life.',evidence:[]},createdAt:now,updatedAt:now,version:1};
 const accepted=buildAcceptedStudy(draft,fresh(),now);
 const exported=await exportPackage(local([accepted.workspace,...notes],[accepted.summary]),[id(10),id(1),id(2)],{includeHistory:false,createdAt:now});
 return {notes,source,accepted,parsed:await parsePackage(exported.blob)};
}

test('every selected source survives portable export/import and follows matching source conflict copies',async()=>{
 const {notes,source,parsed}=await fixture();
 assert.deepEqual(parsed.workspaces.find(w=>w.id===id(10)).summaries[0].source,source);
 const changed={...notes[0],note:{...notes[0].note,markdown:'My newer local text'}};
 const plan=planImport(local([changed]),parsed,fresh(),now);
 const copied=plan.workspaces.find(w=>w.sourceId===id(1));
 const study=plan.workspaces.find(w=>w.sourceId===id(10));
 const selected=artifactSources(study.workspace.summaries[0].source);
 assert.equal(selected.length,2);assert.equal(selected[0].workspaceId,copied.workspaceId);assert.equal(selected[0].noteId,copied.workspace.note.id);
 assert.equal(selected[1].workspaceId,id(2));assert.equal(source.workspaceId,id(1));
});

test('a snapshot of a missing old note is not relinked to a different imported note',async()=>{
 const {notes,parsed}=await fixture(true);
 const changed={...notes[0],note:{...notes[0].note,markdown:'My newer local text'}};
 const plan=planImport(local([changed]),parsed,fresh(),now);
 const study=plan.workspaces.find(w=>w.sourceId===id(10));
 assert.equal(study.workspace.summaries[0].source.noteId,id(99));
});

test('individual card/question revisions travel with conflict copies and dangling refs are rejected',async()=>{
 const notes=[note(1),note(2)],source={workspaceId:notes[0].id,noteId:notes[0].note.id,title:notes[0].title,text:notes[0].note.markdown,version:1,method:'ai',additionalSources:[{workspaceId:notes[1].id,noteId:notes[1].note.id,title:notes[1].title,text:notes[1].note.markdown,version:1,method:'ai'}]};
 const sourceRefs=refsForSources(source),workspace={id:id(20),title:'My study material',sourceType:null,lastOpenedTab:'quiz',updatedAt:now,note:null};
 const card={id:id(21),front:'My edited front',back:'My edited back',sourceRefs};
 const question={id:id(23),type:'short-answer',prompt:'My edited prompt',options:[],correctAnswer:'My edited answer',explanation:'',difficulty:'easy',sourceRefs:[sourceRefs[1]]};
 const data={...local([workspace,...notes]),flashcardSets:[{id:id(22),workspaceId:workspace.id,title:'Cards',cards:[card],source,version:2,updatedAt:now}],quizzes:[{id:id(24),workspaceId:workspace.id,title:'Quiz',questions:[question],source,version:3,updatedAt:now}]};
 const exported=await exportPackage(data,[workspace.id,...notes.map(w=>w.id)],{includeHistory:false,createdAt:now});
 const parsed=await parsePackage(exported.blob),portable=parsed.workspaces.find(w=>w.id===workspace.id);
 assert.deepEqual(portable.flashcardSets[0].cards,[card]);assert.deepEqual(portable.quizzes[0].questions,[question]);
 const changed={...notes[1],note:{...notes[1].note,markdown:'Different local text'}};
 const plan=planImport(local([changed]),parsed,fresh(),now),copy=plan.workspaces.find(w=>w.sourceId===id(2)),study=plan.workspaces.find(w=>w.sourceId===workspace.id).workspace;
 for(const item of [study.flashcardSets[0].cards[0],study.quizzes[0].questions[0]])assert.deepEqual(item.sourceRefs.at(-1),{workspaceId:copy.workspaceId,noteId:copy.workspace.note.id,version:1});
 assert.equal(study.quizzes[0].questions[0].correctAnswer,question.correctAnswer);assert.equal(study.flashcardSets[0].cards[0].id,card.id);
 data.quizzes[0].questions[0]={...question,sourceRefs:[{...sourceRefs[1],version:99}]};
 const invalid=await exportPackage(data,[workspace.id],{includeHistory:false,createdAt:now});
 await assert.rejects(parsePackage(invalid.blob),{code:'PACKAGE_INVALID'});
});
