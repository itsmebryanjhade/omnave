import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { createDraftHandlers } from '@/features/desk/server/draftRouteHandlers';
import { createDraftDeps } from '@/features/desk/server/draftServerDeps';

const handlers = createDraftHandlers({ authenticate: requireAuthenticatedUser, createDeps: createDraftDeps });

export const GET = handlers.allowance;
