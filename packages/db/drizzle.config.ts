import { defineConfig } from 'drizzle-kit';
import { loadRootEnv } from './load-env.mjs';
import { databaseUrl } from './src/env';

loadRootEnv();

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/index.ts',
  out: './migrations',
  // Postgres schemas the migrations manage: public (auth, media), then one per feature.
  schemaFilter: ['public', 'shop', 'blog', 'booking'],
  dbCredentials: { url: databaseUrl() },
});
