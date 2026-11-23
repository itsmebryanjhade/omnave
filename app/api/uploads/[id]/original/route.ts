import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { getOriginalDownloadUrl } from '@/features/desk/server/uploadWorkspaceService';
import { createUploadSourceHandlers } from '@/features/desk/server/uploadRouteHandlers';

const handlers = createUploadSourceHandlers({
  authenticate: requireAuthenticatedUser,
  originalUrl: getOriginalDownloadUrl,
});

export const GET = handlers.ORIGINAL;
