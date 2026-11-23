import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { saveDeskSource } from '@/features/desk/server/uploadWorkspaceService';
import { createSourceDetailHandlers } from '@/features/desk/server/workspaceRouteHandlers';

const handlers = createSourceDetailHandlers({
  authenticate: requireAuthenticatedUser,
  saveSource: saveDeskSource,
});

export const PATCH = handlers.PATCH;
