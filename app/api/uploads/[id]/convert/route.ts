import { requireAuthenticatedUser } from '@/utils/supabase/server';
import { startUploadConversion } from '@/features/desk/server/uploadWorkspaceService';
import { createUploadSourceHandlers } from '@/features/desk/server/uploadRouteHandlers';

const handlers = createUploadSourceHandlers({
  authenticate: requireAuthenticatedUser,
  convert: startUploadConversion,
});

export const POST = handlers.POST;
