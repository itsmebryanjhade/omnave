import { batchKey, CloudDraftError } from '#cloud-draft-rules';
import { planStudyGeneration, parseStudyReply, type StudyGenerationPlan } from '#study-generation';
import { runCreditedGeneration, type DraftDeps } from '#draft-service';
import { readDraftBody } from '#draft-request-body';

interface Dependencies {
  authenticate(): Promise<{ supabase: unknown; user: { id: string } }>;
  createDeps(supabase: unknown, userId: string): Pick<DraftDeps, 'rateLimit' | 'reserve' | 'settle'>;
  generate(userId: string, plan: StudyGenerationPlan): Promise<unknown>;
}

export function createStudyDraftHandler(deps: Dependencies) {
  return async (request: Request): Promise<Response> => {
    try {
      const { supabase, user } = await deps.authenticate();
      const body = await readDraftBody(request) as Record<string,unknown>;
      const plan = planStudyGeneration(body);
      const key = batchKey(String(body.jobId ?? ''), 0, 1);
      const reply = await runCreditedGeneration(deps.createDeps(supabase,user.id),user.id,key,async()=> {
        const raw = await deps.generate(user.id, plan);
        try { return parseStudyReply(raw,plan); }
        catch { throw new CloudDraftError('STUDY_OUTPUT_INVALID','The AI could not produce a valid, source-supported draft. You were not charged. Try fewer question types or a richer source.',502); }
      },request.signal);
      const now = new Date().toISOString();
      return Response.json({ draft: {id:body.jobId,plan,reply,createdAt:now,updatedAt:now,version:1} },{headers:{'cache-control':'no-store'}});
    } catch (error) {
      if (error instanceof Error && error.name === 'AuthenticationError') return Response.json({error:{code:'UNAUTHENTICATED',message:'Sign in to use cloud AI.'}},{status:401});
      if (error instanceof CloudDraftError) return Response.json({error:{code:error.code,message:error.message}},{status:error.status});
      return Response.json({error:{code:'STUDY_GENERATION_FAILED',message:'The generation request failed. Your existing study material is unchanged.'}},{status:500});
    }
  };
}
