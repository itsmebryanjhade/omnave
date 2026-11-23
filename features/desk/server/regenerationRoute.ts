import { batchKey, CloudDraftError } from '#cloud-draft-rules';
import { normalizeRegenerationPlan, parseRegenerationReply, type RegenerationPlan } from '#regeneration';
import { runCreditedGeneration, type DraftDeps } from '#draft-service';
import { readDraftBody } from '#draft-request-body';
import { LocalNoteError } from '#note-model';

export function createRegenerationHandler(deps:{
  authenticate():Promise<{supabase:unknown;user:{id:string}}>;
  createDeps(supabase:unknown,userId:string):Pick<DraftDeps,'rateLimit'|'reserve'|'settle'>;
  generate(userId:string,plan:RegenerationPlan):Promise<unknown>;
}) {
  return async(request:Request):Promise<Response>=>{
    try{
      const {supabase,user}=await deps.authenticate(),body=await readDraftBody(request) as Record<string,unknown>;
      const plan=normalizeRegenerationPlan(body),key=batchKey(String(body.jobId??''),0,1);
      const reply=await runCreditedGeneration(deps.createDeps(supabase,user.id),user.id,key,async()=>{
        const raw=await deps.generate(user.id,plan);
        try{return parseRegenerationReply(raw,plan);}catch{throw new CloudDraftError('REGENERATION_OUTPUT_INVALID','The AI could not produce valid replacements from the chosen sources. You were not charged.',502);}
      },request.signal);
      return Response.json({draft:{id:body.jobId,reply}},{headers:{'cache-control':'no-store'}});
    }catch(error){
      if(error instanceof Error&&error.name==='AuthenticationError')return Response.json({error:{code:'UNAUTHENTICATED',message:'Sign in to use cloud AI.'}},{status:401});
      if(error instanceof CloudDraftError||error instanceof LocalNoteError)return Response.json({error:{code:error.code,message:error.message}},{status:error.status});
      return Response.json({error:{code:'REGENERATION_FAILED',message:'The replacement request failed. Your saved material is unchanged.'}},{status:500});
    }
  };
}
