import type { ManualFlashcard } from '../flashcards/model';
import type {
  completeFlashcardReviewSession,
  createManualFlashcardSet,
  deleteManualFlashcardSet,
  getManualFlashcardSet,
  listManualFlashcardSets,
  recordFlashcardReviewEvent,
  saveManualFlashcardSet,
  startFlashcardReviewSession,
} from './flashcardService';
import type { WorkspaceDbClient } from './workspaceService';

interface AuthenticatedRequest {
  supabase: WorkspaceDbClient;
  user: { id: string };
}

type Authenticate = () => Promise<AuthenticatedRequest>;
type RouteContext = { params: Promise<{ id: string }> };

interface CollectionDependencies {
  authenticate: Authenticate;
  listSets: typeof listManualFlashcardSets;
  createSet: typeof createManualFlashcardSet;
}

interface DetailDependencies {
  authenticate: Authenticate;
  getSet: typeof getManualFlashcardSet;
  saveSet: typeof saveManualFlashcardSet;
  deleteSet: typeof deleteManualFlashcardSet;
}

interface SessionDependencies {
  authenticate: Authenticate;
  startSession: typeof startFlashcardReviewSession;
}

interface EventDependencies {
  authenticate: Authenticate;
  recordEvent: typeof recordFlashcardReviewEvent;
}

interface CompletionDependencies {
  authenticate: Authenticate;
  completeSession: typeof completeFlashcardReviewSession;
}

const RATINGS = ['again', 'hard', 'good', 'easy'] as const;

function errorResponse(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

function mapRouteError(error: unknown): Response {
  if (error instanceof Error && error.name === 'AuthenticationError') {
    return errorResponse(401, 'UNAUTHENTICATED', error.message);
  }
  if (error instanceof Error && error.name === 'FlashcardServiceError' &&
      typeof (error as { code?: unknown }).code === 'string' && typeof (error as { status?: unknown }).status === 'number') {
    const serviceError = error as Error & { code: string; status: number };
    return errorResponse(serviceError.status, serviceError.code, serviceError.message);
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

function isCardArray(value: unknown): value is ManualFlashcard[] {
  return Array.isArray(value) && value.every((card) =>
    isRecord(card) && typeof card.id === 'string' && typeof card.front === 'string' && typeof card.back === 'string');
}

export function createFlashcardCollectionHandlers(dependencies: CollectionDependencies) {
  return {
    async GET(request: Request): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const workspaceId = new URL(request.url).searchParams.get('workspaceId');
        if (!workspaceId) return errorResponse(400, 'MISSING_WORKSPACE_ID', 'Workspace ID is required');
        const sets = await dependencies.listSets(supabase, user.id, workspaceId);
        return Response.json({ sets });
      } catch (error: unknown) {
        return mapRouteError(error);
      }
    },

    async POST(request: Request): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const body = await readJsonObject(request);
        if (!body || typeof body.title !== 'string' || !isCardArray(body.cards)) {
          return errorResponse(400, 'INVALID_REQUEST_BODY', 'A title and valid card list are required');
        }
        const result = await dependencies.createSet(supabase, user.id, { title: body.title, cards: body.cards });
        return Response.json(result, { status: 201 });
      } catch (error: unknown) {
        return mapRouteError(error);
      }
    },
  };
}

export function createFlashcardDetailHandlers(dependencies: DetailDependencies) {
  return {
    async GET(_request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) return errorResponse(400, 'MISSING_SET_ID', 'Set ID is required');
        const set = await dependencies.getSet(supabase, user.id, id);
        if (!set) return errorResponse(404, 'FLASHCARD_SET_NOT_FOUND', 'Flashcard set not found');
        return Response.json({ set });
      } catch (error: unknown) {
        return mapRouteError(error);
      }
    },

    async PATCH(request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) return errorResponse(400, 'MISSING_SET_ID', 'Set ID is required');
        const body = await readJsonObject(request);
        if (!body || typeof body.title !== 'string' || !isCardArray(body.cards) ||
            !Number.isSafeInteger(body.expectedVersion) || Number(body.expectedVersion) < 1) {
          return errorResponse(400, 'INVALID_REQUEST_BODY', 'A title, expected version, and valid card list are required');
        }
        const set = await dependencies.saveSet(supabase, user.id, id, {
          title: body.title,
          cards: body.cards,
          expectedVersion: Number(body.expectedVersion),
        });
        return Response.json({ set });
      } catch (error: unknown) {
        return mapRouteError(error);
      }
    },

    async DELETE(_request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) return errorResponse(400, 'MISSING_SET_ID', 'Set ID is required');
        const workspaceDeleted = await dependencies.deleteSet(supabase, user.id, id);
        return Response.json({ workspaceDeleted });
      } catch (error: unknown) {
        return mapRouteError(error);
      }
    },
  };
}

export function createFlashcardSessionHandlers(dependencies: SessionDependencies) {
  return {
    async POST(_request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) return errorResponse(400, 'MISSING_SET_ID', 'Set ID is required');
        const session = await dependencies.startSession(supabase, user.id, id);
        return Response.json({ session }, { status: 201 });
      } catch (error: unknown) {
        return mapRouteError(error);
      }
    },
  };
}

export function createFlashcardEventHandlers(dependencies: EventDependencies) {
  return {
    async POST(request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) return errorResponse(400, 'MISSING_SESSION_ID', 'Session ID is required');
        const body = await readJsonObject(request);
        if (!body || typeof body.cardId !== 'string' || typeof body.idempotencyKey !== 'string' ||
            typeof body.rating !== 'string' || !RATINGS.includes(body.rating as (typeof RATINGS)[number])) {
          return errorResponse(400, 'INVALID_REQUEST_BODY', 'Card ID, rating, and idempotency key are required');
        }
        const event = await dependencies.recordEvent(supabase, user.id, id, {
          cardId: body.cardId,
          rating: body.rating as (typeof RATINGS)[number],
          idempotencyKey: body.idempotencyKey,
        });
        return Response.json({ event });
      } catch (error: unknown) {
        return mapRouteError(error);
      }
    },
  };
}

export function createFlashcardCompletionHandlers(dependencies: CompletionDependencies) {
  return {
    async POST(_request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) return errorResponse(400, 'MISSING_SESSION_ID', 'Session ID is required');
        const session = await dependencies.completeSession(supabase, user.id, id);
        return Response.json({ session });
      } catch (error: unknown) {
        return mapRouteError(error);
      }
    },
  };
}
