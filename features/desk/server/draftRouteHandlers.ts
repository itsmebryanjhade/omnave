import { CloudDraftError } from '#cloud-draft-rules';
import { generateDraftBatch, getDraftAllowance, type DraftDeps } from '#draft-service';
import { readDraftBody } from '#draft-request-body';

type Authenticate = () => Promise<{ supabase: unknown; user: { id: string } }>;

interface Dependencies {
  authenticate: Authenticate;
  createDeps: (supabase: unknown, userId: string) => DraftDeps;
}

const errorResponse = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status });

function mapError(error: unknown): Response {
  if (error instanceof Error && error.name === 'AuthenticationError') return errorResponse(401, 'UNAUTHENTICATED', error.message);
  if (error instanceof CloudDraftError) return errorResponse(error.status, error.code, error.message);
  return errorResponse(500, 'INTERNAL_ERROR', 'Internal server error'); // never the underlying message: it may contain the learner's text
}

export function createDraftHandlers(dependencies: Dependencies) {
  return {
    async POST(request: Request): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const result = await generateDraftBatch(dependencies.createDeps(supabase, user.id), user.id, await readDraftBody(request), request.signal);
        return Response.json(result);
      } catch (error) { return mapError(error); }
    },
    async allowance(): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        return Response.json({ allowance: await getDraftAllowance(dependencies.createDeps(supabase, user.id), user.id) });
      } catch (error) { return mapError(error); }
    },
  };
}
