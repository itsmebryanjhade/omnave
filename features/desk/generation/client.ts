import { parseStudyReply, type StudyDraft, type StudyGenerationPlan } from '#study-generation';

/** A confirmed job has exactly one request. An uncertain response must never start another charged generation. */
export async function requestStudyDraft(plan: StudyGenerationPlan, deps: { fetch: typeof fetch; online(): boolean }, signal?: AbortSignal): Promise<StudyDraft> {
  if (!deps.online()) throw new Error('Cloud generation needs internet. Your saved study material remains available offline.');
  const id = crypto.randomUUID();
  let response: Response;
  try { response = await deps.fetch('/api/drafts/study',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...plan,jobId:id}),signal}); }
  catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('Generation was cancelled. If it had already finished, a credit may have been used. No automatic retry was started.');
    throw new Error('The response was lost. This job may have finished and used a credit. Check your balance before confirming another generation.');
  }
  const body = await response.json().catch(()=>null);
  if (!response.ok) throw new Error(body?.error?.message || 'Generation failed. Your existing material is unchanged.');
  if (body?.draft?.id !== id) throw new Error('The generation response did not match this request.');
  const reply = parseStudyReply(body.draft.reply,plan);
  const now = new Date().toISOString();
  return {id,plan,reply,createdAt:now,updatedAt:now,version:1};
}
