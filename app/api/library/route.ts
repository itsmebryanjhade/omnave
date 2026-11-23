import { createLibraryCollectionHandlers } from '@/features/library/server/libraryRouteHandlers';
import { listLibraryItems } from '@/features/library/server/libraryService';
import { requireAuthenticatedUser } from '@/utils/supabase/server';

const handlers = createLibraryCollectionHandlers({ authenticate: requireAuthenticatedUser, listItems: listLibraryItems });

export const GET = handlers.GET;
