import { defineConfig } from 'drizzle-kit';
import { loadRootEnv } from './load-env.mjs';
import { databaseUrl } from './src/env';

loadRootEnv();

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/index.ts',
  out: './migrations',
  dbCredentials: { url: databaseUrl() },
});
