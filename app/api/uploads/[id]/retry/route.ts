import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { retryUploadConversion } from '@/features/desk/server/uploadWorkspaceService';
import { createUploadSourceHandlers } from '@/features/desk/server/uploadRouteHandlers';

const handlers = createUploadSourceHandlers({
  authenticate: requireAuthenticatedUser,
  retry: retryUploadConversion,
});

export const POST = handlers.RETRY;
