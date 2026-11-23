import { completeTransfer, createTransfer, deleteTransfer, downloadTransfer, listTransfers, type TransferStore } from '#transfer-service';
import { TRANSFER_LIMITS, TransferError } from '#transfer-rules';

type Authenticate = () => Promise<{ supabase: unknown; user: { id: string } }>;
type RouteContext = { params: Promise<{ id: string }> };

interface Dependencies {
  authenticate: Authenticate;
  createStore: (supabase: unknown, userId: string) => TransferStore;
  now: () => Date;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const errorResponse = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status });

function mapError(error: unknown): Response {
  if (error instanceof Error && error.name === 'AuthenticationError') return errorResponse(401, 'UNAUTHENTICATED', error.message);
  if (error instanceof TransferError) return errorResponse(error.status, error.code, error.message);
  return errorResponse(500, 'INTERNAL_ERROR', 'Internal server error');
}

async function readJson(request: Request): Promise<unknown> {
  try { return await request.json(); } catch { return null; }
}

export function createTransferCollectionHandlers(dependencies: Dependencies) {
  return {
    async POST(request: Request): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        const result = await createTransfer(dependencies.createStore(supabase, user.id), await readJson(request), dependencies.now());
        return Response.json(result, { status: 201 });
      } catch (error) { return mapError(error); }
    },
    async GET(): Promise<Response> {
      try {
        const { supabase, user } = await dependencies.authenticate();
        return Response.json({ transfers: await listTransfers(dependencies.createStore(supabase, user.id), dependencies.now()) });
      } catch (error) { return mapError(error); }
    },
  };
}

export function createTransferItemHandlers(dependencies: Dependencies) {
  // A malformed ID never reaches the store: it is "not found", the same answer as an ID that belongs to someone else.
  const withTransfer = async (context: RouteContext, run: (store: TransferStore, id: string) => Promise<Response>): Promise<Response> => {
    try {
      const { supabase, user } = await dependencies.authenticate();
      const { id } = await context.params;
      if (!UUID.test(id)) throw new TransferError('TRANSFER_NOT_FOUND', 'Transfer not found.', 404);
      return await run(dependencies.createStore(supabase, user.id), id);
    } catch (error) { return mapError(error); }
  };
  return {
    complete: (_request: Request, context: RouteContext) => withTransfer(context, async (store, id) => Response.json({ transfer: await completeTransfer(store, id, dependencies.now()) })),
    download: (_request: Request, context: RouteContext) => withTransfer(context, async (store, id) => Response.json(await downloadTransfer(store, id, dependencies.now(), TRANSFER_LIMITS.downloadUrlSeconds))),
    remove: (_request: Request, context: RouteContext) => withTransfer(context, async (store, id) => { await deleteTransfer(store, id); return new Response(null, { status: 204 }); }),
  };
}
