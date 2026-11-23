import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseServer } from '@/utils/supabase/server-backend';
import { TRANSFER_LIMITS } from '#transfer-rules';
import type { AccountObjectStore, SweepStore } from './transferCleanup';

// Service-role access for the two jobs that have no signed-in user: account deletion and the scheduled sweep.
// Never imported by a client component, and never reachable without either a verified user or the sweep secret.

const BUCKET = 'study_transfers';
const untyped = () => supabaseServer as unknown as SupabaseClient; // the table is not in the generated types yet

export const accountObjectStore: AccountObjectStore = {
  async listPaths(userId) {
    const paths: string[] = [];
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await supabaseServer.storage.from(BUCKET).list(userId, { limit: 100, offset });
      if (error) throw new Error(error.message);
      if (!data?.length) break;
      paths.push(...data.filter((item) => item.name).map((item) => `${userId}/${item.name}`));
      if (data.length < 100) break;
    }
    return paths;
  },
  async remove(paths) {
    const { error } = await supabaseServer.storage.from(BUCKET).remove(paths);
    if (error) throw new Error(error.message);
  },
};

export const sweepStore: SweepStore = {
  async findExpired(now, limit) {
    const stale = new Date(now.getTime() - TRANSFER_LIMITS.stalePendingMinutes * 60_000).toISOString();
    const expired = await untyped().from('study_transfers').select('id, storage_path').lte('expires_at', now.toISOString()).limit(limit);
    const abandoned = await untyped().from('study_transfers').select('id, storage_path').eq('status', 'pending').lte('created_at', stale).limit(limit);
    if (expired.error || abandoned.error) throw new Error((expired.error ?? abandoned.error)?.message);
    const rows = new Map<string, string>();
    for (const row of [...expired.data, ...abandoned.data] as Array<{ id: string; storage_path: string }>) rows.set(row.id, row.storage_path);
    return [...rows].slice(0, limit).map(([id, storagePath]) => ({ id, storagePath }));
  },
  async removeObjects(paths) {
    const { error } = await supabaseServer.storage.from(BUCKET).remove(paths);
    if (error) throw new Error(error.message);
  },
  async deleteRows(ids) {
    const { error } = await untyped().from('study_transfers').delete().in('id', ids);
    if (error) throw new Error(error.message);
  },
};
