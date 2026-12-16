/**
 * The path this app is served under. On Vercel the site-templates project routes
 * /scheduler/* to this app (see vercel.json), and the request keeps its prefix, so Next.js
 * needs the same basePath. Link, redirect and router add it for you; raw URLs such as
 * image paths in data must add it themselves.
 */
export const basePath = '/scheduler';
