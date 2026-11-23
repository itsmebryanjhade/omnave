import 'server-only';
import { refundStaleDrafts } from './draftService';
import { draftSweepStore } from './draftLedgerStore';
import { sweepExpiredTransfers } from './transferCleanup';
import { sweepStore } from './transferAdminStore';

/** Everything the scheduled sweep does: expired transfers, and draft credits left reserved by a crash. */
export async function runSweep(now: Date): Promise<Record<string, number>> {
  const transfers = await sweepExpiredTransfers(sweepStore, now);
  const staleDraftsRefunded = await refundStaleDrafts(draftSweepStore, now);
  return { ...transfers, staleDraftsRefunded };
}
