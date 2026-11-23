import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { createManualQuiz, getManualQuizForWorkspace } from '@/features/desk/server/manualQuizService';
import { createManualQuizCollectionHandlers } from '@/features/desk/server/manualQuizRouteHandlers';

const handlers = createManualQuizCollectionHandlers({
  authenticate: requireAuthenticatedUser,
  getQuiz: getManualQuizForWorkspace,
  createQuiz: createManualQuiz,
});

export const GET = handlers.GET;
export const POST = handlers.POST;
