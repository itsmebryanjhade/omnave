import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeSourceRefs, refsForSources, sourceRevisionKey, compareSourceRevision, loadSourceRevisions, assertSourceRefsResolve } from '../features/desk/generation/sourceRevisions.ts';
import { normalizeFlashcardSet } from '../features/desk/storage/flashcardLogic.ts';
import { normalizeQuiz } from '../features/desk/storage/quizLogic.ts';
import { parseStudyReply, planStudyGeneration, normalizeReviewedReply } from '../features/desk/generation/model.ts';
import { normalizeDraftBatch } from '../features/desk/drafts/draftBatch.ts';

const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const alpha={workspaceId:id(1),noteId:id(101),version:2,title:'Alpha',text:'The cell membrane controls movement into and out of the cell.',method:'ai'};
const beta={workspaceId:id(2),noteId:id(102),version:4,title:'Beta',text:'Mitochondria release usable energy from nutrients.',method:'ai'};
const bundle={...alpha,additionalSources:[beta]};
const ref=source=>({workspaceId:source.workspaceId,noteId:source.noteId,version:source.version});
const current=source=>({id:source.noteId,workspaceId:source.workspaceId,title:source.title,markdown:source.text,version:source.version,updatedAt:'2026-11-17T00:00:00.000Z'});

test('revision references are bounded, identity-aware and stripped of unrelated fields',()=>{
 assert.equal(normalizeSourceRefs(undefined),undefined);
 assert.deepEqual(normalizeSourceRefs([{...ref(alpha),text:'never duplicate snapshot text'}]),[ref(alpha)]);
 for(const raw of [null,[{...ref(alpha),version:0}],[{...ref(alpha),noteId:'bad'}],[ref(alpha),ref(alpha)],Array(6).fill(ref(alpha))])assert.throws(()=>normalizeSourceRefs(raw));
 assert.notEqual(sourceRevisionKey(ref(alpha)),sourceRevisionKey({...ref(alpha),version:3}));
});

test('record supplied sources or quote-matched sources without inventing provenance',()=>{
 assert.deepEqual(refsForSources(bundle),[ref(alpha),ref(beta)]);
 assert.deepEqual(refsForSources(bundle,beta.text),[ref(beta)]);
 assert.deepEqual(refsForSources(bundle,'not in either source'),[]);
 assert.doesNotThrow(()=>assertSourceRefsResolve([{sourceRefs:[ref(beta)]}],bundle));
 assert.throws(()=>assertSourceRefsResolve([{sourceRefs:[{...ref(beta),version:9}]}],bundle));
 assert.throws(()=>assertSourceRefsResolve([{sourceRefs:[ref(beta)]}],undefined));
});

test('comparison distinguishes changes, replaced/missing notes and equal-version divergent copies',()=>{
 assert.equal(compareSourceRevision(alpha,current(alpha)),'current');
 assert.equal(compareSourceRevision(alpha,{...current(alpha),version:3}),'changed');
 assert.equal(compareSourceRevision(alpha,{...current(alpha),version:1}),'changed');
 assert.equal(compareSourceRevision(alpha,{...current(alpha),markdown:'Diverged text'}),'changed');
 assert.equal(compareSourceRevision(alpha,{...current(alpha),id:id(999)}),'missing');
 assert.equal(compareSourceRevision(alpha,null),'missing');
});

test('checking every source separates missing originals from storage failures without changing snapshots',async()=>{
 const before=JSON.stringify(bundle);
 const statuses=await loadSourceRevisions(bundle,async workspaceId=>{
  if(workspaceId===alpha.workspaceId)return {note:{...current(alpha),version:3}};
  throw Object.assign(new Error('Storage blocked'),{code:'LOCAL_STORAGE_UNAVAILABLE'});
 });
 assert.equal(statuses[sourceRevisionKey(alpha)].status,'changed');
 assert.equal(statuses[sourceRevisionKey(beta)].status,'error');
 const missing=await loadSourceRevisions(beta,async()=>{throw Object.assign(new Error('Gone'),{code:'WORKSPACE_NOT_FOUND'});});
 assert.equal(missing[sourceRevisionKey(beta)].status,'missing');assert.equal(JSON.stringify(bundle),before);
});

test('ordinary card/question normalization preserves recorded revisions while retaining manual edits',()=>{
 const sourceRefs=[ref(beta)],card={id:id(5),front:'Edited front',back:'Edited answer',sourceRefs};
 assert.deepEqual(normalizeFlashcardSet('Cells',[card]).cards[0].sourceRefs,sourceRefs);
 const question={id:id(6),type:'short-answer',prompt:'Edited question',options:[],correctAnswer:'My answer',explanation:'',difficulty:'easy',sourceRefs};
 const quiz=normalizeQuiz({id:id(7),title:'My quiz',questions:[question]});
 assert.deepEqual(quiz.questions[0].sourceRefs,sourceRefs);assert.equal(quiz.questions[0].correctAnswer,'My answer');
});

test('question references come from validated quotes and survive review; unresolvable draft edits fail',()=>{
 const plan=planStudyGeneration({kind:'quiz',source:bundle});
 const reply=parseStudyReply({title:'Cells',questions:Array.from({length:5},(_,n)=>({type:'short-answer',prompt:`Energy question ${n}`,options:[],correctAnswer:'Mitochondria',difficulty:'moderate',explanation:'Energy is released.',evidence:beta.text,sourceRefs:[ref(alpha)]}))},plan);
 assert.deepEqual(reply.questions[0].sourceRefs,[ref(beta)]);
 const edited=normalizeReviewedReply({...reply,questions:[{...reply.questions[0],prompt:'My edited question'}]},plan);
 assert.deepEqual(edited.questions[0].sourceRefs,[ref(beta)]);
 assert.throws(()=>normalizeReviewedReply({...reply,questions:[{...reply.questions[0],sourceRefs:[{...ref(beta),version:99}]}]},plan));
 assert.throws(()=>normalizeDraftBatch({jobId:id(200),workspaceId:id(1),batchIndex:0,noteTitle:'Cells',source:bundle,cards:[{id:id(201),front:'Front',back:'Back',sourceRefs:[{...ref(beta),version:99}]}]},'2026-11-17T00:00:00Z'));
});

test('generated true/false questions become editable saved questions without losing identity or revisions',()=>{
 const plan=planStudyGeneration({kind:'quiz',source:bundle,types:['true-false']});
 const generated=parseStudyReply({title:'Cells',questions:Array.from({length:5},(_,n)=>({type:'true-false',prompt:`Mitochondria release energy (${n}).`,options:[],correctAnswer:'true',difficulty:'moderate',explanation:'Beta describes this.',evidence:beta.text}))},plan);
 const saved=normalizeReviewedReply(generated,plan);
 const {evidence,...record}=generated.questions[0];assert.ok(evidence);
 assert.deepEqual(saved.questions[0],{...record,options:['true','false']});
});
