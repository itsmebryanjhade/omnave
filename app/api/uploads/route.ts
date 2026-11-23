import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { createUploadWorkspace } from '@/features/desk/server/uploadWorkspaceService';
import { createUploadCollectionHandlers } from '@/features/desk/server/uploadRouteHandlers';
import { validateUpload } from '@/features/desk/uploadRules';

const handlers = createUploadCollectionHandlers({
  authenticate: requireAuthenticatedUser,
  createUpload: createUploadWorkspace,
  validateUpload,
});

export const POST = handlers.POST;
