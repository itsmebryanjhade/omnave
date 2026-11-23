import assert from 'node:assert/strict';
import test from 'node:test';
import {createRegenerationHandler} from '../features/desk/server/regenerationRoute.ts';
import {requestRegeneration} from '../features/desk/generation/regenerationClient.ts';
import {makeRegenerationPlan} from '../features/desk/generation/regeneration.ts';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const source={workspaceId:id(90),noteId:id(91),version:1,title:'Cells',text:'The cell membrane controls movement into and out of the cell. Mitochondria release usable energy from nutrients.',method:'ai'};
const target={kind:'flashcards',data:{id:id(1),workspaceId:id(2),title:'Cards',version:1,updatedAt:'now',cards:[{id:id(3),front:'Energy?',back:'Mitochondria'},{id:id(4),front:'PRIVATE UNSELECTED',back:'Private'}]}};
const plan=makeRegenerationPlan(target,[id(3)],source,'');
const reply={replacements:[{targetId:id(3),value:{front:'What releases energy?',back:'Mitochondria.'},evidence:['Mitochondria release usable energy from nutrients.']}]};
const request=body=>new Request('http://localhost/api/drafts/regenerate',{method:'POST',body:JSON.stringify({jobId:id(10),...plan,...body})});
function fixture(){
 const calls=[],keys=new Set();
 const deps={authenticate:async()=>({supabase:{},user:{id:id(99)}}),createDeps:()=>({rateLimit:()=>true,reserve:async(user,key,nonce)=>{calls.push('reserve');if(keys.has(key))return {state:'CONSUMED',nonce:null};keys.add(key);return {state:'RESERVED',nonce};},settle:async(user,key,state)=>{calls.push(state);}}),generate:async(user,input)=>{calls.push('generate');assert.ok(!JSON.stringify(input).includes('PRIVATE UNSELECTED'));return reply;}};
 return {deps,calls,handler:createRegenerationHandler(deps)};
}
test('regeneration validates before reserving; one successful request consumes once and duplicate jobs never regenerate',async()=>{
 const f=fixture();assert.equal((await f.handler(request({items:[]}))).status,400);assert.deepEqual(f.calls,[]);
 const response=await f.handler(request());assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 assert.deepEqual(f.calls,['reserve','generate','CONSUMED']);assert.equal((await f.handler(request())).status,409);assert.equal(f.calls.filter(c=>c==='generate').length,1);
});
test('invalid output refunds and authentication is required before reading or generating',async()=>{
 const f=fixture();f.deps.generate=async()=>({replacements:[]});
 assert.equal((await createRegenerationHandler(f.deps)(request())).status,502);assert.equal(f.calls.at(-1),'REFUNDED');
 const signedOut=createRegenerationHandler({...f.deps,authenticate:async()=>{throw Object.assign(new Error(),{name:'AuthenticationError'});}});
 assert.equal((await signedOut(request())).status,401);
});
test('the client sends selected content once, preserves received output, and never retries uncertain or offline requests',async()=>{
 let calls=0;const f=fixture();
 const draft=await requestRegeneration(plan,{online:()=>true,fetch:async(url,init)=>{calls++;return f.handler(new Request('http://localhost'+url,init));}});
 assert.equal(draft.plan.items.length,1);assert.equal(draft.reply.replacements[0].value.id,id(3));assert.equal(calls,1);
 await assert.rejects(requestRegeneration(plan,{online:()=>false,fetch:()=>{throw new Error('must not call');}}));
 await assert.rejects(requestRegeneration(plan,{online:()=>true,fetch:async()=>{calls++;throw new Error('lost');}}),/response was lost/);assert.equal(calls,2);
});
