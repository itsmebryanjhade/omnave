import assert from 'node:assert/strict';
import test from 'node:test';
import { selectGenerationSources } from '../features/desk/generation/sourceSelection.ts';
import { artifactSources, sourceText, withSourceEvidence } from '../features/desk/generation/artifactSource.ts';
import { planCloudDraftJob } from '../features/desk/drafts/cloudDraftRules.ts';
import { runCloudDraftJob } from '../features/desk/drafts/cloudDraftClient.ts';
import { requestStudyDraft } from '../features/desk/generation/client.ts';
import { planStudyGeneration } from '../features/desk/generation/model.ts';
import { buildAcceptedStudy } from '../features/desk/generation/storage.ts';

const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const source=(n,text)=>({workspaceId:id(n),noteId:id(n+100),version:n,title:`Source ${n}`,text,method:'ai'});
const left=source(1,'The cell membrane controls movement into and out of the cell. Cells are the basic units of life.');
const right=source(2,'Mitochondria release usable energy from nutrients. DNA stores genetic information in cells.');
const bundle=selectGenerationSources([left,right],[{workspaceId:left.workspaceId,text:left.text},{workspaceId:right.workspaceId,text:right.text}]);

test('flashcard requests and saved/recovered batches keep exactly the confirmed multi-source selection',async()=>{
 let n=300,calls=0,saved;
 const job=planCloudDraftJob({cards:10,text:sourceText(bundle)});
 const deps={online:()=>true,baseUrl:'',newId:()=>id(n++),store:{receiveBatch:async batch=>{saved=batch;return true;}},fetch:async(_url,init)=>{calls++;const body=JSON.parse(init.body);assert.equal(body.text,sourceText(bundle));return Response.json({cards:[{front:'What releases energy?',back:'Mitochondria.'}]});}};
 const result=await runCloudDraftJob({job,workspaceId:id(9),noteTitle:'Origin',source:bundle},deps);
 assert.equal(result.completedBatches,1);assert.deepEqual(saved.source,bundle);assert.equal(saved.workspaceId,id(9));
 assert.deepEqual(saved.cards[0].sourceRefs,artifactSources(bundle).map(({workspaceId,noteId,version})=>({workspaceId,noteId,version})));
 await assert.rejects(runCloudDraftJob({job:{...job,text:left.text},workspaceId:id(9),noteTitle:'Origin',source:bundle},deps),e=>e.code==='SOURCE_SELECTION_MISMATCH');
 assert.equal(calls,1);
 const failed=await runCloudDraftJob({job,workspaceId:id(9),noteTitle:'Origin',source:bundle},{...deps,store:{receiveBatch:async()=>{throw new Error('storage full');}}});
 assert.deepEqual(failed.unsavedBatch.source,bundle);
});

test('summary evidence, originating context and both snapshots survive the client and acceptance',async()=>{
 const plan=planStudyGeneration({kind:'summary',workspaceId:id(9),source:bundle});
 const reply={title:'Cell processes',markdown:'The membrane controls movement; mitochondria release energy.',evidence:['Mitochondria release usable energy from nutrients.']};
 const received=await requestStudyDraft(plan,{online:()=>true,fetch:async(_url,init)=>{
  const body=JSON.parse(init.body);assert.equal(body.workspaceId,id(9));assert.deepEqual(body.source,bundle);return Response.json({draft:{id:body.jobId,reply}});
 }});
 const supported=withSourceEvidence(bundle,reply.evidence);
 assert.deepEqual(artifactSources(supported).map(s=>s.evidence),[[],reply.evidence]);
 const built=buildAcceptedStudy({...received,plan:{...plan,source:supported}},()=>crypto.randomUUID(),new Date().toISOString());
 assert.deepEqual(built.summary.source,supported);
 assert.equal(built.workspace.note.markdown,sourceText(supported));
});
