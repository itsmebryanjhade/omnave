import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { createTransferItemHandlers } from '@/features/desk/server/transferRouteHandlers';
import { createTransferStore } from '@/features/desk/server/transferSupabaseStore';

const handlers = createTransferItemHandlers({ authenticate: requireAuthenticatedUser, createStore: createTransferStore, now: () => new Date() });

export const POST = handlers.complete;
