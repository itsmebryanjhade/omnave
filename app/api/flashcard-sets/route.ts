import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { createManualFlashcardSet, listManualFlashcardSets } from '@/features/desk/server/flashcardService';
import { createFlashcardCollectionHandlers } from '@/features/desk/server/flashcardRouteHandlers';

const handlers = createFlashcardCollectionHandlers({
  authenticate: requireAuthenticatedUser,
  listSets: listManualFlashcardSets,
  createSet: createManualFlashcardSet,
});

export const GET = handlers.GET;
export const POST = handlers.POST;
