import 'server-only';
import { generateStructured } from '@/lib/ai-engine';
import { buildDraftPrompt, draftSchema, parseDraftReply } from '#cloud-draft-validation';
import { supabaseServer } from '@/utils/supabase/server-backend';
import type { Json } from '@/types/database';
import { studyPrompt, studySchema, parseStudyReply, type StudyGenerationPlan } from '#study-generation';
import { regenerationPrompt, regenerationSchema, parseRegenerationReply, type RegenerationPlan } from '#regeneration';

export async function generateRegenerationOutput(userId:string,plan:RegenerationPlan) {
  return generateStructured({
    userId,materialId:null,attemptId:null,planType:await planOf(userId),stage:plan.kind==='summary'?'overview':'assessments',
    promptVersion:`regenerate-${plan.kind}-v1`,timeoutMs:35000,prompt:regenerationPrompt(plan),schemaName:`regenerate_${plan.kind}`,schema:regenerationSchema(plan),
    validate:value=>({value:parseRegenerationReply(value,plan),quality:{items:plan.items.length}}),
  });
}

export async function generateStudyOutput(userId: string, plan: StudyGenerationPlan) {
  return generateStructured({
    userId, materialId: null, attemptId: null, planType: await planOf(userId),
    stage: plan.kind === 'summary' ? 'overview' : 'assessments',
    promptVersion: `study-${plan.kind}-v1`, timeoutMs: 35_000,
    prompt: studyPrompt(plan), schemaName: `study_${plan.kind}`, schema: studySchema(plan),
    validate: (value) => {
      const reply = parseStudyReply(value,plan);
      return { value: reply, quality: {items:'questions' in reply ? reply.questions.length : 1} };
    },
  });
}

// Calls the existing AI engine (Gemini, then Groq) for one batch of flashcard drafts. The reply is checked inside the
// engine's provider loop, so a provider that returns unusable cards is followed by the next one before the batch fails.
// The run record keeps counts only. Nothing here logs the learner's text or the cards.

async function planOf(userId: string): Promise<'free' | 'pro'> {
  const { data } = await supabaseServer.from('profiles').select('plan_type').eq('id', userId).maybeSingle();
  return data?.plan_type === 'pro' ? 'pro' : 'free';
}

export async function generateDraftCards(args: { userId: string; text: string; count: number; avoidFronts: string[] }) {
  return generateStructured({
    userId: args.userId,
    materialId: null,
    attemptId: null,
    planType: await planOf(args.userId),
    stage: 'assessments',
    promptVersion: 'draft-cards-v1',
    timeoutMs: 20_000, // a slow provider hands over to the next one after 20 s, not 35
    prompt: buildDraftPrompt({ text: args.text, count: args.count, avoidFronts: args.avoidFronts }),
    schemaName: 'flashcard_drafts',
    schema: draftSchema as unknown as Record<string, unknown>,
    validate: (value) => {
      const parsed = parseDraftReply(value, { requested: args.count, avoidFronts: args.avoidFronts });
      return { value: parsed, quality: parsed.quality as unknown as Record<string, Json> };
    },
  });
}
