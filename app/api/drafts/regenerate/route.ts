import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { createDraftDeps } from '@/features/desk/server/draftServerDeps';
import { generateRegenerationOutput } from '@/features/desk/server/draftEngine';
import { createRegenerationHandler } from '@/features/desk/server/regenerationRoute';

export const POST=createRegenerationHandler({authenticate:requireAuthenticatedUser,createDeps:createDraftDeps,generate:generateRegenerationOutput});
export const runtime='nodejs';
export const maxDuration=120;
