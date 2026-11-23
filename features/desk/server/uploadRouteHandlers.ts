import type { CreateUploadInput } from '../uploadRules';
import type { WorkspaceDbClient } from './workspaceService';

type Authenticate = () => Promise<{ supabase: WorkspaceDbClient; user: { id: string } }>;
type RouteContext = { params: Promise<{ id: string }> };

interface UploadCollectionDependencies {
  authenticate: Authenticate;
  createUpload: (db: WorkspaceDbClient, userId: string, input: CreateUploadInput) => Promise<unknown>;
  validateUpload: (input: CreateUploadInput) => void;
}

interface UploadSourceDependencies {
  authenticate: Authenticate;
  convert?: (userId: string, sourceId: string) => Promise<{ status: string; code?: string }>;
  retry?: (userId: string, sourceId: string) => Promise<{ status: string; code?: string }>;
  originalUrl?: (userId: string, sourceId: string) => Promise<string>;
}

function errorResponse(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

function mapError(error: unknown): Response {
  if (error instanceof Error && error.name === 'AuthenticationError') {
    return errorResponse(401, 'UNAUTHENTICATED', error.message);
  }
  if (error instanceof Error && error.name === 'UploadServiceError') {
    const serviceError = error as Error & { status: number; code: string };
    return errorResponse(serviceError.status, serviceError.code, error.message);
  }
  return errorResponse(500, 'INTERNAL_ERROR', 'Internal server error');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return isRecord(body) ? body : null;
  } catch {
    return null;
  }
}

function validCreateInput(body: Record<string, unknown> | null): body is Record<string, string | number> & CreateUploadInput {
  return body !== null
    && typeof body.idempotencyKey === 'string'
    && typeof body.fileName === 'string'
    && typeof body.fileSize === 'number'
    && typeof body.fileType === 'string';
}

export function createUploadCollectionHandlers(dependencies: UploadCollectionDependencies) {
  return {
    async POST(request: Request): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const body = await readJson(request);
        if (!validCreateInput(body)) {
          return errorResponse(400, 'INVALID_REQUEST_BODY', 'Select a supported file and try again.');
        }
        const input: CreateUploadInput = {
          idempotencyKey: body.idempotencyKey,
          fileName: body.fileName,
          fileSize: body.fileSize,
          fileType: body.fileType,
        };
        dependencies.validateUpload(input);
        const upload = await dependencies.createUpload(supabase, user.id, input);
        return Response.json(upload, { status: 201 });
      } catch (error: unknown) {
        return mapError(error);
      }
    },
  };
}

export function createUploadSourceHandlers(dependencies: UploadSourceDependencies) {
  return {
    async POST(_request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) return errorResponse(400, 'MISSING_SOURCE_ID', 'Missing upload source ID.');
        if (!dependencies.convert) return errorResponse(404, 'ROUTE_NOT_FOUND', 'Upload action not found.');
        const result = await dependencies.convert(user.id, id);
        return Response.json(result, { status: result.status === 'queued' ? 202 : 200 });
      } catch (error: unknown) {
        return mapError(error);
      }
    },

    async RETRY(_request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) return errorResponse(400, 'MISSING_SOURCE_ID', 'Missing upload source ID.');
        if (!dependencies.retry) return errorResponse(404, 'ROUTE_NOT_FOUND', 'Upload action not found.');
        const result = await dependencies.retry(user.id, id);
        return Response.json(result, { status: result.status === 'queued' ? 202 : 200 });
      } catch (error: unknown) {
        return mapError(error);
      }
    },

    async ORIGINAL(_request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) return errorResponse(400, 'MISSING_SOURCE_ID', 'Missing upload source ID.');
        if (!dependencies.originalUrl) return errorResponse(404, 'ROUTE_NOT_FOUND', 'Original file not found.');
        const url = await dependencies.originalUrl(user.id, id);
        return Response.redirect(url, 302);
      } catch (error: unknown) {
        return mapError(error);
      }
    },
  };
}
