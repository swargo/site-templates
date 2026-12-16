import 'server-only';
import { sampleAdapter } from './sample';
import type { CmsAdapter } from './types';

/**
 * The CMS the site reads from. Swap `sampleAdapter` for the client's CMS adapter, e.g.
 *   export const cms: CmsAdapter = process.env.CMS_URL ? myCmsAdapter : sampleAdapter;
 */
export const cms: CmsAdapter = sampleAdapter;

export type * from './types';
