import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { deleteManualQuiz, getManualQuiz, saveManualQuiz } from '@/features/desk/server/manualQuizService';
import { createManualQuizDetailHandlers } from '@/features/desk/server/manualQuizRouteHandlers';

const handlers = createManualQuizDetailHandlers({
  authenticate: requireAuthenticatedUser,
  getQuiz: getManualQuiz,
  saveQuiz: saveManualQuiz,
  deleteQuiz: deleteManualQuiz,
});

export const GET = handlers.GET;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
