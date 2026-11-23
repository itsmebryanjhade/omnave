import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { startFlashcardReviewSession } from '@/features/desk/server/flashcardService';
import { createFlashcardSessionHandlers } from '@/features/desk/server/flashcardRouteHandlers';

const handlers = createFlashcardSessionHandlers({
  authenticate: requireAuthenticatedUser,
  startSession: startFlashcardReviewSession,
});

export const POST = handlers.POST;
