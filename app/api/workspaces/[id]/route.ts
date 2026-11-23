import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { getWorkspace } from '@/features/desk/server/workspaceService';
import { createWorkspaceDetailHandlers } from '@/features/desk/server/workspaceRouteHandlers';

const handlers = createWorkspaceDetailHandlers({
  authenticate: requireAuthenticatedUser,
  getWorkspaceById: getWorkspace,
});

export const GET = handlers.GET;
