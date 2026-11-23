import type { CreateNoteInput, SaveNoteInput } from '../types';
import type {
  WorkspaceDbClient,
  createNoteWorkspace,
  getWorkspace,
  listRecentWorkspaces,
  saveNote,
} from './workspaceService';

interface AuthenticatedWorkspaceRequest {
  supabase: WorkspaceDbClient;
  user: { id: string };
}

type Authenticate = () => Promise<AuthenticatedWorkspaceRequest>;
type RouteContext = { params: Promise<{ id: string }> };

interface WorkspaceCollectionDependencies {
  authenticate: Authenticate;
  listRecent: typeof listRecentWorkspaces;
  createWorkspace: typeof createNoteWorkspace;
}

interface WorkspaceDetailDependencies {
  authenticate: Authenticate;
  getWorkspaceById: typeof getWorkspace;
}

interface SourceDetailDependencies {
  authenticate: Authenticate;
  saveSource: typeof saveNote;
}

function errorResponse(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

function isWorkspaceServiceError(
  error: unknown,
): error is Error & { code: string; status: number } {
  return (
    error instanceof Error &&
    error.name === 'WorkspaceServiceError' &&
    typeof (error as { code?: unknown }).code === 'string' &&
    typeof (error as { status?: unknown }).status === 'number'
  );
}

function mapRouteError(error: unknown): Response {
  if (error instanceof Error && error.name === 'AuthenticationError') {
    return errorResponse(401, 'UNAUTHENTICATED', error.message);
  }
  if (isWorkspaceServiceError(error)) {
    return errorResponse(error.status, error.code, error.message);
  }
  if (error instanceof Error && error.name === 'UploadServiceError') {
    const uploadError = error as Error & { code: string; status: number };
    return errorResponse(uploadError.status, uploadError.code, error.message);
  }
  return errorResponse(500, 'INTERNAL_ERROR', 'Internal server error');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return isRecord(body) ? body : null;
  } catch {
    return null;
  }
}

export function createWorkspaceCollectionHandlers(dependencies: WorkspaceCollectionDependencies) {
  return {
    async GET(request: Request): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const limitParam = new URL(request.url).searchParams.get('limit');
        let limit = 8;

        if (limitParam !== null) {
          if (!/^[1-9]\d*$/.test(limitParam)) {
            return errorResponse(400, 'INVALID_LIMIT', 'Limit must be a positive integer');
          }
          limit = Number(limitParam);
          if (!Number.isSafeInteger(limit)) {
            return errorResponse(400, 'INVALID_LIMIT', 'Limit must be a positive integer');
          }
        }

        const workspaces = await dependencies.listRecent(supabase, user.id, limit);
        return Response.json({ workspaces });
      } catch (error: unknown) {
        return mapRouteError(error);
      }
    },

    async POST(request: Request): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const body = await readJsonObject(request);
        if (
          !body ||
          (body.title !== undefined && typeof body.title !== 'string') ||
          (body.markdown !== undefined && typeof body.markdown !== 'string')
        ) {
          return errorResponse(400, 'INVALID_REQUEST_BODY', 'Invalid request body');
        }

        const input: CreateNoteInput = {
          ...(typeof body.title === 'string' ? { title: body.title } : {}),
          ...(typeof body.markdown === 'string' ? { markdown: body.markdown } : {}),
        };
        const workspace = await dependencies.createWorkspace(supabase, user.id, input);
        return Response.json({ workspace }, { status: 201 });
      } catch (error: unknown) {
        return mapRouteError(error);
      }
    },
  };
}

export function createWorkspaceDetailHandlers(dependencies: WorkspaceDetailDependencies) {
  return {
    async GET(_request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) {
          return errorResponse(400, 'MISSING_WORKSPACE_ID', 'Missing workspace ID');
        }

        const workspace = await dependencies.getWorkspaceById(supabase, user.id, id);
        if (!workspace) {
          return errorResponse(404, 'WORKSPACE_NOT_FOUND', 'Workspace not found');
        }
        return Response.json({ workspace });
      } catch (error: unknown) {
        return mapRouteError(error);
      }
    },
  };
}

export function createSourceDetailHandlers(dependencies: SourceDetailDependencies) {
  return {
    async PATCH(request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) {
          return errorResponse(400, 'MISSING_SOURCE_ID', 'Missing source ID');
        }

        const body = await readJsonObject(request);
        if (!body) {
          return errorResponse(400, 'INVALID_REQUEST_BODY', 'Invalid request body');
        }
        if (!Number.isInteger(body.expectedVersion) || Number(body.expectedVersion) < 1) {
          return errorResponse(400, 'INVALID_VERSION', 'Expected version must be a positive integer');
        }
        if (typeof body.title !== 'string' || typeof body.markdown !== 'string') {
          return errorResponse(400, 'INVALID_REQUEST_BODY', 'Title and markdown must be strings');
        }

        const input: SaveNoteInput = {
          sourceId: id,
          expectedVersion: Number(body.expectedVersion),
          title: body.title,
          markdown: body.markdown,
        };
        const note = await dependencies.saveSource(supabase, user.id, input);
        return Response.json({ note });
      } catch (error: unknown) {
        return mapRouteError(error);
      }
    },
  };
}
