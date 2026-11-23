import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { createTransferCollectionHandlers } from '@/features/desk/server/transferRouteHandlers';
import { createTransferStore } from '@/features/desk/server/transferSupabaseStore';

const handlers = createTransferCollectionHandlers({ authenticate: requireAuthenticatedUser, createStore: createTransferStore, now: () => new Date() });

export const POST = handlers.POST;
export const GET = handlers.GET;
