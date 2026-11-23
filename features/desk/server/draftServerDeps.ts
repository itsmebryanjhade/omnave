import 'server-only';
import { createRateLimiter, type DraftDeps } from '#draft-service';
import { generateDraftCards } from './draftEngine';
import { draftAllowance, reserveDraftCredit, settleDraftCredit } from './draftLedgerStore';

const limiter = createRateLimiter(12, 60_000);

/** The real dependencies for the draft routes. The user ID always comes from the verified session. */
export function createDraftDeps(_supabase: unknown, _userId: string): DraftDeps {
  void _supabase;
  void _userId;
  return { rateLimit: limiter, reserve: reserveDraftCredit, settle: settleDraftCredit, generate: generateDraftCards, allowance: draftAllowance };
}
