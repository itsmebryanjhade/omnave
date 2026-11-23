import { timingSafeEqual } from 'node:crypto';

// The scheduler's entry point. It has no user session, so it is closed unless a long secret is configured, and it only
// ever answers with counts.

const MIN_SECRET_LENGTH = 24;

interface Dependencies {
  secret: () => string | undefined;
  sweep: (now: Date) => Promise<Record<string, number>>;
  now: () => Date;
}

const errorResponse = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status });

function matches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createSweepHandler(dependencies: Dependencies) {
  return {
    async POST(request: Request): Promise<Response> {
      const secret = dependencies.secret();
      if (!secret || secret.length < MIN_SECRET_LENGTH) return errorResponse(503, 'SWEEP_NOT_CONFIGURED', 'The cleanup job is not configured.');
      const header = request.headers.get('authorization') ?? '';
      if (!header.startsWith('Bearer ') || !matches(header.slice('Bearer '.length), secret)) return errorResponse(401, 'UNAUTHORIZED', 'Not allowed.');
      try {
        return Response.json(await dependencies.sweep(dependencies.now()));
      } catch {
        return errorResponse(500, 'SWEEP_FAILED', 'The cleanup job failed.');
      }
    },
  };
}
