import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { recordFlashcardReviewEvent } from '@/features/desk/server/flashcardService';
import { createFlashcardEventHandlers } from '@/features/desk/server/flashcardRouteHandlers';

const handlers = createFlashcardEventHandlers({
  authenticate: requireAuthenticatedUser,
  recordEvent: recordFlashcardReviewEvent,
});

export const POST = handlers.POST;
