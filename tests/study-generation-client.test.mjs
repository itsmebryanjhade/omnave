import assert from 'node:assert/strict';
import test from 'node:test';
import { requestStudyDraft } from '../features/desk/generation/client.ts';
import { planStudyGeneration } from '../features/desk/generation/model.ts';
import { readDraftBody } from '../features/desk/server/draftRequestBody.ts';
const ID='11111111-1111-4111-8111-111111111111';
const plan=planStudyGeneration({kind:'summary',source:{workspaceId:ID,noteId:ID,version:1,title:'Cells',method:'ai',text:'The cell membrane controls movement into and out of the cell. Cells are the basic units of life.'}});
test('offline generation sends nothing, and a lost response is never automatically retried',async()=>{
 let calls=0;const fetch=async()=>{calls++;throw new TypeError('lost response');};
 await assert.rejects(requestStudyDraft(plan,{fetch,online:()=>false}),/internet/);assert.equal(calls,0);
 await assert.rejects(requestStudyDraft(plan,{fetch,online:()=>true}),/credit/);assert.equal(calls,1);
});
test('received replies belong to the confirmed source and require valid evidence',async()=>{
 const draft=await requestStudyDraft(plan,{online:()=>true,fetch:async(_url,init)=>{
  const request=JSON.parse(init.body);return Response.json({draft:{id:request.jobId,reply:{title:'Cells',markdown:'Cells are the basic units of life.',evidence:['Cells are the basic units of life.']}}});
 }});
 assert.equal(draft.plan.source.version,1);assert.equal(draft.version,1);
 await assert.rejects(requestStudyDraft(plan,{online:()=>true,fetch:async()=>Response.json({draft:{id:'different'}})}),/match/);
});
test('streamed generation bodies are bounded even without Content-Length',async()=>{
 const oversized=new Request('https://omnave.test/api/drafts/study',{method:'POST',body:'x'.repeat(180001)});
 await assert.rejects(readDraftBody(oversized),e=>e.status===413);
 assert.deepEqual(await readDraftBody(new Request('https://omnave.test/api/drafts/study',{method:'POST',body:'{"kind":"summary"}'})),{kind:'summary'});
});
