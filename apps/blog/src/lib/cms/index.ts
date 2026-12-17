import 'server-only';
import { sampleAdapter } from './sample';
import type { CmsAdapter } from './types';

/**
 * Where posts come from. Sample content for now; phase 3 adds an adapter that reads the
 * posts written in the admin, from the database.
 */
export const cms: CmsAdapter = sampleAdapter;

export type * from './types';
