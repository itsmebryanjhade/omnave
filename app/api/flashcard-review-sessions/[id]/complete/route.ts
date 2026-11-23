import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { completeFlashcardReviewSession } from '@/features/desk/server/flashcardService';
import { createFlashcardCompletionHandlers } from '@/features/desk/server/flashcardRouteHandlers';

const handlers = createFlashcardCompletionHandlers({
  authenticate: requireAuthenticatedUser,
  completeSession: completeFlashcardReviewSession,
});

export const POST = handlers.POST;
