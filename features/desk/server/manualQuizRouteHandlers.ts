import { validateManualQuiz, type ManualQuiz, type ManualQuizQuestion } from '#quiz-model';
import type {
  createManualQuiz,
  deleteManualQuiz,
  getManualQuiz,
  getManualQuizForWorkspace,
  saveManualQuiz,
} from './manualQuizService';
import type { WorkspaceDbClient } from './workspaceService';

interface AuthenticatedRequest {
  supabase: WorkspaceDbClient;
  user: { id: string };
}

type Authenticate = () => Promise<AuthenticatedRequest>;
type RouteContext = { params: Promise<{ id: string }> };

interface CollectionDependencies {
  authenticate: Authenticate;
  getQuiz: typeof getManualQuizForWorkspace;
  createQuiz: typeof createManualQuiz;
}

interface DetailDependencies {
  authenticate: Authenticate;
  getQuiz: typeof getManualQuiz;
  saveQuiz: typeof saveManualQuiz;
  deleteQuiz: typeof deleteManualQuiz;
}

function errorResponse(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

function mapRouteError(error: unknown): Response {
  if (error instanceof Error && error.name === 'AuthenticationError') return errorResponse(401, 'UNAUTHENTICATED', error.message);
  if (error instanceof Error && error.name === 'ManualQuizServiceError' &&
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

function isQuestionArray(value: unknown): value is ManualQuizQuestion[] {
  return Array.isArray(value) && value.every((question) => isRecord(question) &&
    typeof question.id === 'string' && typeof question.type === 'string' &&
    typeof question.prompt === 'string' && Array.isArray(question.options) && question.options.every((option) => typeof option === 'string') &&
    typeof question.correctAnswer === 'string' && typeof question.explanation === 'string' && typeof question.difficulty === 'string');
}

function quizInput(body: Record<string, unknown>): (Pick<ManualQuiz, 'title' | 'questions'> & { quizId: string; workspaceId?: string | null }) | null {
  if (typeof body.quizId !== 'string' || typeof body.title !== 'string' || !isQuestionArray(body.questions) ||
      (body.workspaceId !== undefined && body.workspaceId !== null && typeof body.workspaceId !== 'string')) return null;
  const quiz = { quizId: body.quizId, workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : null, title: body.title, questions: body.questions };
  return validateManualQuiz({ id: quiz.quizId, title: quiz.title, questions: quiz.questions }) ? null : quiz;
}

export function createManualQuizCollectionHandlers(dependencies: CollectionDependencies) {
  return {
    async GET(request: Request): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const workspaceId = new URL(request.url).searchParams.get('workspaceId');
        if (!workspaceId) return errorResponse(400, 'MISSING_WORKSPACE_ID', 'Workspace ID is required');
        const quiz = await dependencies.getQuiz(supabase, user.id, workspaceId);
        return Response.json({ quiz });
      } catch (error: unknown) { return mapRouteError(error); }
    },

    async POST(request: Request): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const body = await readJsonObject(request);
        const input = body && quizInput(body);
        if (!input) return errorResponse(400, 'INVALID_REQUEST_BODY', 'A quiz ID, title, and valid questions are required');
        const result = await dependencies.createQuiz(supabase, user.id, input);
        return Response.json(result, { status: 201 });
      } catch (error: unknown) { return mapRouteError(error); }
    },
  };
}

export function createManualQuizDetailHandlers(dependencies: DetailDependencies) {
  return {
    async GET(_request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) return errorResponse(400, 'MISSING_QUIZ_ID', 'Quiz ID is required');
        const quiz = await dependencies.getQuiz(supabase, user.id, id);
        return quiz ? Response.json({ quiz }) : errorResponse(404, 'MANUAL_QUIZ_NOT_FOUND', 'Practice quiz not found');
      } catch (error: unknown) { return mapRouteError(error); }
    },

    async PATCH(request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) return errorResponse(400, 'MISSING_QUIZ_ID', 'Quiz ID is required');
        const body = await readJsonObject(request);
        if (!body || typeof body.title !== 'string' || !isQuestionArray(body.questions) ||
            !Number.isSafeInteger(body.expectedVersion) || Number(body.expectedVersion) < 1) {
          return errorResponse(400, 'INVALID_REQUEST_BODY', 'A title, expected version, and valid questions are required');
        }
        if (validateManualQuiz({ id, title: body.title, questions: body.questions })) return errorResponse(400, 'INVALID_REQUEST_BODY', 'The quiz data is incomplete or invalid');
        const quiz = await dependencies.saveQuiz(supabase, user.id, id, {
          title: body.title,
          questions: body.questions,
          expectedVersion: Number(body.expectedVersion),
        });
        return Response.json({ quiz });
      } catch (error: unknown) { return mapRouteError(error); }
    },

    async DELETE(_request: Request, { params }: RouteContext): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const { id } = await params;
        if (!id) return errorResponse(400, 'MISSING_QUIZ_ID', 'Quiz ID is required');
        const workspaceDeleted = await dependencies.deleteQuiz(supabase, user.id, id);
        return Response.json({ workspaceDeleted });
      } catch (error: unknown) { return mapRouteError(error); }
    },
  };
}
