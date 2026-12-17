import { FEATURES } from '@site-templates/site-kit/features';

/**
 * The path this app is served under: vercel.json routes /scheduler/* here and keeps the prefix,
 * so Next.js needs the same basePath. Link, redirect and router add it; raw URLs (e.g.
 * image paths in data) must add it themselves.
 */
export const basePath = FEATURES.scheduling.path;
