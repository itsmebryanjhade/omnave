import assert from 'node:assert/strict';
import test from 'node:test';
import {downloadTransfer,sendTransfer,TransferClientError} from '../features/desk/transfer/transferClient.ts';
import {TRANSFER_LIMITS} from '../features/desk/transfer/transferRules.ts';
import {makePackage} from './fixtures/portable/packages.mjs';

const id='33333333-3333-4333-a333-333333333333';
function downloadDeps(body,sizeBytes){
 const calls=[];
 return {calls,deps:{online:()=>true,baseUrl:'http://app.test',upload:async()=>{},fetch:async url=>{
  calls.push(url);
  return String(url).endsWith('/download')?Response.json({url:'https://storage.test/file',sizeBytes,sha256:'0'.repeat(64),fileName:'test.omnave'}):new Response(body);
 }}};
}

test('download cancels at the first oversized chunk without reading or retaining the rest',async()=>{
 let reads=0,cancelled=false;const progress=[];
 const stream=new ReadableStream({pull(controller){reads++;if(reads<=2)controller.enqueue(new Uint8Array(5));else controller.close();},cancel(){cancelled=true;}},{highWaterMark:0});
 const {deps}=downloadDeps(stream,4);
 await assert.rejects(downloadTransfer(id,deps,{onProgress:done=>progress.push(done)}),{code:'HASH_MISMATCH'});
 assert.equal(cancelled,true);assert.equal(reads,1);assert.deepEqual(progress,[]);assert.equal(stream.locked,false);
});

test('invalid transfer sizes are refused before downloading file bytes',async()=>{
 for(const size of [0,-1,1.5,'10',TRANSFER_LIMITS.maxBytes+1]){
  const {deps,calls}=downloadDeps(new Uint8Array([1]),size);
  await assert.rejects(downloadTransfer(id,deps),error=>error instanceof TransferClientError&&error.code==='TRANSFER_INVALID_METADATA');
  assert.equal(calls.length,1);
 }
});

test('cancelled and interrupted response streams report no import and release the reader',async()=>{
 for(const [failure,code] of [[new DOMException('Stopped','AbortError'),'CANCELLED'],[new TypeError('Disconnected'),'TRANSFER_REQUEST_FAILED']]){
  const stream=new ReadableStream({pull(controller){controller.error(failure);}}),{deps}=downloadDeps(stream,4);
  await assert.rejects(downloadTransfer(id,deps),error=>error instanceof TransferClientError&&error.code===code&&/nothing was imported/i.test(error.message));
  assert.equal(stream.locked,false);
 }
});

test('failed or unconfirmed remote cleanup never claims the account file was removed',async()=>{
 for(const cleanupFailure of ['http','network']){
  let deletes=0;
  const deps={online:()=>true,baseUrl:'http://app.test',upload:async()=>{throw new TypeError('Disconnected');},fetch:async(url,init)=>{
   if(init.method==='DELETE'){deletes++;if(cleanupFailure==='network')throw new TypeError('Disconnected');return new Response(null,{status:503});}
   return Response.json({transfer:{id},upload:{path:'test',token:'test',signedUrl:'https://storage.test/upload'}});
  }};
  await assert.rejects(sendTransfer(await makePackage(),'test.omnave',deps),error=>error.code==='TRANSFER_CLEANUP_UNCONFIRMED'&&/could not.*confirm|not.*confirmed/i.test(error.message)&&!/nothing was kept/i.test(error.message));
  assert.equal(deletes,1);
 }
});
