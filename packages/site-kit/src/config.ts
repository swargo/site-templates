import client from '../../../client.config';
import type { ClientConfig } from './client-config';

/**
 * client.config.ts, for server packages and scripts. Unlike the main entry it doesn't load
 * the design system (whose JS imports CSS, which plain Node can't run).
 */
export const clientConfig: ClientConfig = client;
