import type { Base } from '../data/types';

/**
 * Merge one record from two places.
 * - Deleted items stay deleted: a delete is never undone by an older or newer edit.
 * - Otherwise the newest edit (updated_at) wins.
 * - On a tie, keep the local copy (no change needed).
 * Returns the same object as `local` when local should be kept.
 */
export function mergeRecord<T extends Base>(local: T | undefined, remote: T): T {
  if (!local) return remote;
  if (local.deleted_at && !remote.deleted_at) return local;
  if (remote.deleted_at && !local.deleted_at) return remote;
  return remote.updated_at > local.updated_at ? remote : local;
}
