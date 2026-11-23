import assert from 'node:assert/strict';
import test from 'node:test';
import { createStudyDraftHandler } from '../features/desk/server/studyDraftRoute.ts';

const ID='11111111-1111-4111-8111-111111111111';
const source={workspaceId:ID,noteId:ID,version:1,title:'Cells',text:'The cell membrane controls movement into and out of the cell. Cells are the basic units of life.',method:'ai'};
const body={jobId:ID,kind:'summary',source,style:'concise'};
const post=(data=body)=>new Request('https://omnave.test/api/drafts/study',{method:'POST',body:JSON.stringify(data)});
function setup({signedIn=true,broken=false}={}) {
 const ledger=new Map();let calls=0;
 const POST=createStudyDraftHandler({
   authenticate:async()=>{if(!signedIn)throw Object.assign(new Error('Sign in'),{name:'AuthenticationError'});return {user:{id:'owner'},supabase:{}};},
   createDeps:()=>({rateLimit:()=>true,reserve:async(_user,key,nonce)=>{if(!ledger.has(key))ledger.set(key,{state:'RESERVED',nonce});return ledger.get(key);},settle:async(_user,key,state)=>{ledger.get(key).state=state;}}),
   generate:async()=>{calls++;if(broken)throw new Error('provider details must stay private');return {title:'Cells',markdown:'The cell membrane controls movement.',evidence:['The cell membrane controls movement into and out of the cell.']};},
 });return {POST,ledger,calls:()=>calls};
}
test('study generation authenticates and validates before using any credits',async()=>{
 const guest=setup({signedIn:false});assert.equal((await guest.POST(post())).status,401);assert.equal(guest.ledger.size,0);
 const invalid=setup();assert.equal((await invalid.POST(post({...body,kind:'unknown'}))).status,400);assert.equal(invalid.ledger.size,0);
});
test('only a validated draft is charged, and a repeat job never generates or charges twice',async()=>{
 const s=setup();const response=await s.POST(post());assert.equal(response.status,200);const {draft}=await response.json();
 assert.equal(draft.plan.source.version,1);assert.match(draft.reply.markdown,/membrane/);assert.equal([...s.ledger.values()][0].state,'CONSUMED');
 assert.equal((await s.POST(post())).status,409);assert.equal(s.calls(),1);
});
test('provider failure refunds the reserved credit and hides provider details',async()=>{
 const s=setup({broken:true});const response=await s.POST(post());assert.equal(response.status,502);assert.equal([...s.ledger.values()][0].state,'REFUNDED');assert.doesNotMatch(await response.text(),/details must/);
});

test('malformed multi-source snapshots are rejected before reserving any credit',async()=>{
 const s=setup();
 const response=await s.POST(post({...body,source:{...source,additionalSources:[{...source,workspaceId:'bad'}]}}));
 assert.equal(response.status,400);assert.equal(s.ledger.size,0);assert.equal(s.calls(),0);
});
