import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { createDraftDeps } from '@/features/desk/server/draftServerDeps';
import { generateStudyOutput } from '@/features/desk/server/draftEngine';
import { createStudyDraftHandler } from '@/features/desk/server/studyDraftRoute';

export const POST = createStudyDraftHandler({ authenticate: requireAuthenticatedUser, createDeps: createDraftDeps, generate: generateStudyOutput });
export const runtime = 'nodejs';
export const maxDuration = 120;
