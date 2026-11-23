import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { createNoteWorkspace, listRecentWorkspaces } from '@/features/desk/server/workspaceService';
import { createWorkspaceCollectionHandlers } from '@/features/desk/server/workspaceRouteHandlers';

const handlers = createWorkspaceCollectionHandlers({
  authenticate: requireAuthenticatedUser,
  listRecent: listRecentWorkspaces,
  createWorkspace: createNoteWorkspace,
});

export const GET = handlers.GET;
export const POST = handlers.POST;
