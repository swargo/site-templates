# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

<!-- template-only -->
## This repo is the template

This is the master copy for client websites. `npm run create-client` (usually via the
`/new-client` skill) copies it into a client's own repo with only their features; copies
have no link back, so template changes never reach delivered sites. Text between
`template-only` and `feature:<name>` markers in CLAUDE.md, README.md and .env.example is
stripped by `scripts/create-client.mts`: keep those markers
intact when editing those files.

- This is a new project: don't look at or borrow from the owner's other template repos.
  The one exception is Stripe, which follows the owner's `ecommerce-template`.
- Work deliberately left for later goes in `TODO.md`.
<!-- /template-only -->

## Commands

```sh
npm run dev                # every app + the local Postgres (http://localhost:3000)
npm run dev:admin          # one app: dev:<landing|admin|ecommerce|blog|scheduler>
npm run typecheck          # all workspaces (Turborepo)
npm run lint               # ESLint + Stylelint
npm test                   # unit tests (node:test via tsx; only packages/booking has them)
npx tsx --test packages/booking/src/ics.test.ts   # one test file
npm run db:generate        # after editing packages/db/src/schema: writes a SQL migration
npm run db:migrate         # applies migrations (also run by `npm run dev` and the admin's Vercel build)
npm run db:seed            # sample data, local database only
npm run create-admin       # add an admin login (asks name, email, password)
npm run check              # is this site's configuration complete?
```

Check work with `npx turbo run typecheck lint test` from the root.

Scripts that import the server packages (booking, auth's chain) hit `server-only` under plain
`tsx`: run them with `node --conditions=react-server --import tsx script.mts`.

Local ports: landing 3000 (proxies every other app, so use 3000), scheduler 3001, shop
3002, blog 3003, admin 3004; the embedded Postgres is on 5433. Its data lives in `.data/`.

## Next.js 16

The installed Next.js differs from older versions: read the guide in
`node_modules/next/dist/docs/` before using an API. Each app's `AGENTS.md` block is
rewritten by `next dev`; leave it alone.

## Architecture

**One Vercel project, several Next.js apps.** `vercel.json` defines a service per app and
routes `/admin`, `/shop`, `/blog` and `/scheduler` to them; everything else goes to landing.
Each prefixed app sets that prefix as its `basePath` (`src/base-path.ts`). Locally, landing's
`next.config.ts` proxies those paths instead. Links between apps are plain `<a>` (`native`
on site-kit's `TextLink`), and each app's `next.config.ts` sets its own security headers
(`site-kit/security-headers`).

**Features come from `client.config.ts`** (name, brand, `features: ['shop', 'blog',
'scheduling']`). Landing's links, the admin's sections and the local proxy all read it;
`packages/site-kit/src/features.ts` holds each feature's label, path and app.

**Server code lives in packages, shared by the public app and the admin:**
`packages/shop`, `packages/blog-cms`, `packages/booking`. Each package's `./schema` export
holds Zod form schemas with no server code, so the browser and server actions validate with
the same rules (built from `packages/shared/src/validation`). There is no API server: admin
forms call server actions, and `app/**/route.ts` handles outside requests (Stripe's webhook,
the booking `.ics` file, the blog feed).

**`site-kit` has two entries for config:** the main entry imports the design system (CSS),
so plain Node scripts and server packages import `@site-templates/site-kit/config` or
`/features` instead.

**Database:** Drizzle on Postgres (Neon in production, embedded Postgres locally).
Tables are in `packages/db/src/schema/`, shared columns in `columns.ts`. Migrations in
`packages/db/migrations/` are generated, then committed. Rate limits (`@site-templates/db/rate-limit`)
keep their counts in the `rate_limits` table.

**Admin access** (`apps/admin/src/lib/session.ts`): every page, server action and route
must call one of `requireUser`, `requireAdmin`, `requireArea(feature)`, `requireBlog` or
`requireScheduling`. Server actions are public endpoints, so hidden links and the proxy's
cookie check aren't protection.
- Users are `admin` (everything) or `staff`: only their ticked `areas` plus Media, never
  Users or Booking's Business settings (`requireSchedulingAdmin`). Booking's User settings
  and Time off are only ever the user's own staff profile (Time off: `requireOwnStaff`),
  admins included. Role and areas are Better Auth `additionalFields` with `input: false`, so
  they come with the session.
- Staff linked to a blog author or booking staff profile (`authors.user_id`,
  `staff.user_id`) are scoped to their own records. `requireBlog` and `requireScheduling`
  return that scope id; check single records with `allowOnly`, and pass the id into paged
  list queries.
- Better Auth's HTTP endpoints aren't served: sign-in, sign-out and password changes are
  server actions calling `auth.api.*`, so sign-in always goes through the login form's
  attempt limits.

**Signed links** (booking manage links, blog previews, `.ics` files) use
`signToken`/`readToken` in `packages/auth/src/secret.ts`, with a purpose string per feature.

**Email** goes through `packages/email` (Resend), or is printed to the console when
`RESEND_API_KEY` is unset. Booking emails are sent with `after()` so they don't delay the
response.

## UI rules

- Build from `@swargo/design-system` components (installed from GitHub Packages; needs
  `GITHUB_TOKEN`). App CSS goes in CSS Modules using only `var(--ds-*)` tokens and the
  `--smui`/`--lgui` breakpoints: Stylelint enforces it.
- Components live in a folder of their own name: `<Name>/<Name>.tsx`, its
  `<Name>.module.css`, and an `index.ts` re-export. Ones used by a single section sit next
  to its pages in `_components/` (the `_` keeps the folder out of routing), at the level
  shared by everything that uses them; ones used across sections go in `src/components/`.
  A page's own styles are `page.module.css`. Hooks go in `src/hooks/`.
- A fix that belongs in a shared component goes in the design system repo
  (`~/Documents/Repos/design-system`, with a changeset), not here. The owner releases it,
  then this repo updates the package.

## Workflow

- When a phase or other large feature is finished, before reporting it done: run
  `/phase-review` on the uncommitted changes (`.claude/skills/phase-review`). It runs
  `/simplify`, `/code-review` and `/security-review`, then this repo's accessibility, bug,
  performance, organization, reuse and comment checks, fixes what they find, reruns
  `npx turbo run typecheck lint test`, and reports what each step found and fixed.
- Commit to the `preview` branch; reach `main` (production) by merging `preview`. New
  migrations reach a database through the preview deploy first.
- Each environment (local, preview, production) has its own database, so logins and data
  differ between them.
