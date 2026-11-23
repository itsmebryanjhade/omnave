import type { LibraryItem } from '../types';
import type { WorkspaceDbClient } from '@/features/desk/server/workspaceService';

const MAX_SEARCH_LENGTH = 200;

interface AuthenticatedLibraryRequest {
  supabase: WorkspaceDbClient;
  user: { id: string };
}

interface LibraryHandlerDependencies {
  authenticate: () => Promise<AuthenticatedLibraryRequest>;
  listItems: (db: WorkspaceDbClient, userId: string, query: string) => Promise<LibraryItem[]>;
}

function errorResponse(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

function mapRouteError(error: unknown): Response {
  if (error instanceof Error && error.name === 'AuthenticationError') {
    return errorResponse(401, 'UNAUTHENTICATED', error.message);
  }
  if (error instanceof Error && error.name === 'LibraryServiceError' &&
      'status' in error && typeof error.status === 'number' &&
      'code' in error && typeof error.code === 'string') {
    return errorResponse(error.status, error.code, error.message);
  }
  return errorResponse(500, 'INTERNAL_ERROR', 'Internal server error');
}

export function createLibraryCollectionHandlers(
  dependencies: LibraryHandlerDependencies,
) {
  return {
    async GET(request: Request): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const query = (new URL(request.url).searchParams.get('q') ?? '').trim();
        if (query.length > MAX_SEARCH_LENGTH) {
          return errorResponse(400, 'INVALID_SEARCH_QUERY', 'Search text is too long.');
        }
        const items: LibraryItem[] = await dependencies.listItems(supabase, user.id, query);
        return Response.json({ items });
      } catch (error: unknown) {
        return mapRouteError(error);
      }
    },
  };
}
