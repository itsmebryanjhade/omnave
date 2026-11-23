import { createSweepHandler } from '@/features/desk/server/transferSweepHandler';
import { runSweep } from '@/features/desk/server/sweepJobs';

// Called by a scheduler with `Authorization: Bearer <CRON_SECRET>`; closed until CRON_SECRET is set.
const handler = createSweepHandler({
  secret: () => process.env.CRON_SECRET,
  sweep: runSweep,
  now: () => new Date(),
});

export const POST = handler.POST;
