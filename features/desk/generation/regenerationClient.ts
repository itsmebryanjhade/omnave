import { normalizeRegenerationPlan, parseRegenerationReply, type RegenerationPlan, type RegenerationDraft } from '#regeneration';

/** One explicit confirmation makes one charged request; a lost response never starts an automatic retry. */
export async function requestRegeneration(input:RegenerationPlan,deps:{fetch:typeof fetch;online():boolean},signal?:AbortSignal):Promise<RegenerationDraft> {
  const plan=normalizeRegenerationPlan(input);
  if(!deps.online())throw new Error('Connect to the internet to generate replacements. Saved drafts can still be reviewed and applied offline.');
  const id=crypto.randomUUID();let response:Response;
  try{response=await deps.fetch('/api/drafts/regenerate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...plan,jobId:id}),signal});}
  catch(error){
    if(error instanceof DOMException&&error.name==='AbortError')throw new Error('Generation was cancelled. If it had already finished, a credit may have been used. No automatic retry was started.');
    throw new Error('The response was lost. A credit may have been used. Check saved drafts and your balance before confirming a new generation.');
  }
  const body=await response.json().catch(()=>null);
  if(!response.ok)throw new Error(body?.error?.message??'The replacement request failed. Your saved material is unchanged.');
  if(body?.draft?.id!==id)throw new Error('The replacement response did not match this request.');
  const reply=parseRegenerationReply(body.draft.reply,plan),now=new Date().toISOString();
  return {id,plan,reply,version:1,createdAt:now,updatedAt:now};
}
