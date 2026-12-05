import type { VisitEgyptRepository } from './repository';
import { LocalStorageRepository } from './localStorageRepository';

/**
 * Single place that chooses the data backend. UI code imports `repo` only.
 * To go live: create SupabaseRepository (implements VisitEgyptRepository) and switch here,
 * e.g. based on import.meta.env.VITE_DATA_MODE === 'supabase'.
 */
export const repo: VisitEgyptRepository = new LocalStorageRepository();
export { RepoError } from './repository';
export type { VisitEgyptRepository } from './repository';
