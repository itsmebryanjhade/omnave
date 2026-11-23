import { normalizeDraftBatch, type DraftBatchInput } from '#draft-batch';
import { parseStudyReply, planStudyGeneration, type StudyDraft } from '#study-generation';
import { isValidNoteId } from '#note-model';
import type { RegenerationDraft } from '#regeneration';
import { normalizeReceivedRegeneration } from '#local-regeneration';

type Recovery = {kind:'flashcards';batch:DraftBatchInput} | {kind:'study';draft:StudyDraft} | {kind:'regeneration';draft:RegenerationDraft};
const held = new Map<string,Recovery>();
const PREFIX = 'omnave:generation-recovery:';
const warn = (event:BeforeUnloadEvent) => {if(held.size){event.preventDefault();event.returnValue='';}};

/** Memory survives app navigation; session storage is a best-effort extra copy when IndexedDB is full. */
export function holdReceived(key:string,item:Recovery):void {
  held.set(key,item);
  if(typeof window==='undefined')return;
  window.addEventListener('beforeunload',warn);
  try{window.sessionStorage.setItem(PREFIX+key,JSON.stringify(item));}catch{/* Keep the in-memory copy and download option. */}
}
export function forgetReceived(key:string):void {
  held.delete(key);
  if(typeof window==='undefined')return;
  try{window.sessionStorage.removeItem(PREFIX+key);}catch{/* No change to the local Library. */}
  if(!held.size)window.removeEventListener('beforeunload',warn);
}
export function receivedFor(key:string):Recovery|undefined {
  const memory=held.get(key);
  if(memory)return memory;
  if(typeof window==='undefined')return;
  try{
    const raw=window.sessionStorage.getItem(PREFIX+key);
    if(!raw||raw.length>650000)return;
    const item=JSON.parse(raw) as Recovery;
    if(item.kind==='regeneration'){
      const safe:Recovery={kind:'regeneration',draft:normalizeReceivedRegeneration(item.draft)};holdReceived(key,safe);return safe;
    }
    if(item.kind==='flashcards'){
      const batch=normalizeDraftBatch(item.batch,new Date().toISOString());
      const safe:Recovery={kind:'flashcards',batch};holdReceived(key,safe);return safe;
    }
    if(item.kind==='study'&&isValidNoteId(item.draft?.id)){
      const plan=planStudyGeneration(item.draft.plan);
      const reply=parseStudyReply(item.draft.reply,plan);
      const now=new Date().toISOString();
      const safe:Recovery={kind:'study',draft:{id:item.draft.id,plan,reply,version:1,createdAt:now,updatedAt:now}};
      holdReceived(key,safe);return safe;
    }
  }catch{/* Untrusted or unavailable recovery data is never used. */}
}
