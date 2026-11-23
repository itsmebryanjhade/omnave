import { requireAuthenticatedUser } from '@/utils/supabase/server';
import {
  deleteManualFlashcardSet,
  getManualFlashcardSet,
  saveManualFlashcardSet,
} from '@/features/desk/server/flashcardService';
import { createFlashcardDetailHandlers } from '@/features/desk/server/flashcardRouteHandlers';

const handlers = createFlashcardDetailHandlers({
  authenticate: requireAuthenticatedUser,
  getSet: getManualFlashcardSet,
  saveSet: saveManualFlashcardSet,
  deleteSet: deleteManualFlashcardSet,
});

export const GET = handlers.GET;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
