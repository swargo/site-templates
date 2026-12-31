---
name: new-client
description: Set up a new client website from this template. Asks for the client's details, creates their own copy of the site in a new folder, a private GitHub repo, and a Vercel project with database and image storage, then the first admin login. Use when the user wants to start, create or onboard a new client site.
---

# New client

Walk the user through setting up a client site, one step at a time. Each client gets a
standalone copy of this template: its own folder, its own private repo on the user's GitHub
(`swargo`), and its own Vercel project, Neon database and Blob store. The copy has no link
back to the template; sites are delivered, then only changed on request.

The user is a frontend developer: explain backend and infrastructure steps in a sentence
as you go, and never assume they know a CLI flag. `docs/new-client.md` is the manual version
of this flow; keep the two in step if you change either.

## Ground rules

- **Ask, don't guess**, for anything about the client. Suggest defaults so answers are quick.
- **Confirm before anything outward-facing**: creating the GitHub repo, the Vercel project,
  deploying, releasing the design system, adding a domain. One confirmation can cover several
  steps if you list them all; ask as a separate final paragraph naming each action.
- **Secrets never pass through the conversation.** Generate them straight into
  `vercel env add` with a pipe, never echo them. For secrets the user owns (`GITHUB_TOKEN`,
  the first admin's password), have the user run the command themselves with the `!` prefix.
- **Never edit the template while doing a client** except to fix a template bug (tell the
  user). Client-specific changes (fonts, copy) go in the client's folder.
- Keep a running checklist (the steps below) and report progress as you go. If the user
  stops partway, tell them which step to resume from.

## 0. Preflight

Run these and fix what's missing before asking any questions:

```sh
git status --short | head                     # uncommitted template work (see below)
gh auth status                                # GitHub CLI: brew install gh, then ! gh auth login
npx vercel whoami                             # Vercel CLI: ! npx vercel login
echo ${GITHUB_TOKEN:+set}                     # needed to install the private design system
ls node_modules/@swargo/design-system/dist/brands   # brands available right now
npm view @swargo/design-system version        # latest released design system
```

- `create-client` copies the template's **working tree** (tracked and untracked, not
  ignored files), so uncommitted template work goes into the copy. If `git status` shows
  changes, say so and ask whether that's intended.
- If `GITHUB_TOKEN` isn't set in this shell, the user's profile may not be loaded here: ask
  them to run `! echo ${GITHUB_TOKEN:+set}`; if it prints nothing, point them to the README's
  "Running it locally" steps.

## 1. Questions

**Round 1, in a plain message** (free text; ask all at once):

1. The client's business name.
2. One sentence describing the business (used in search results).
3. Their domain, if they have one (e.g. `acmeceramics.com`), or "not yet".
4. Where the business is (city), for its time zone. Suggest the IANA zone it maps to
   (`America/Denver`) and USD as the currency unless they say otherwise.

From the name, derive a slug: lowercase, hyphens (`Acme Ceramics` → `acme-ceramics`).

**Round 2, with AskUserQuestion** (one call, up to four questions):

- **Features** (multiSelect): Shop, Blog, Booking. Maps to `shop`, `blog`, `scheduling`.
- **Brand**: "New brand for <client> (Recommended)" plus up to three existing brands from
  the preflight list (Other lets them type another).
- **Folder and repo**: "`~/Documents/Repos/<slug>` and private repo `swargo/<slug>`
  (Recommended)"; Other to rename.
- **Vercel team**: options from `npx vercel teams ls` (plus their personal account). Note
  that Vercel's free Hobby plan doesn't allow commercial sites.

**Round 3, only for a new brand.** In a plain message, ask for:
- **colors** (hex: primary, plus any accent, background or text color they know)
- **fonts** (Google Fonts names, or files they'll supply)
- **a logo file**, if they have one
- **a short lowercase brand key**, suggesting the slug's first word (`acme`)

Then use AskUserQuestion for the brand's character. Each option maps to the design
system's scales (see `src/brands/_template.ts` and the sample brands, e.g. `forest.ts`):
- **Corners:** sharp, soft or round (`radius` preset). Add pill-shaped buttons
  (`button.radius: 'full'`) as an option.
- **Buttons:** regular, or bold uppercase (`button.weight` / `case` / `letterSpacing`).
- **Cards:** outlined, or borderless with a shadow (`surface.borderWidth: 0`, `shadow`).
- **Headings:** as written, or uppercase (`heading.case`).

Suggest options that fit what you know about the business.

Then show a summary table of every answer and what will be created, and ask to proceed.

## 2. New brand (skip for an existing brand)

Work in the design-system repo, `~/Documents/Repos/design-system`:

1. `git status`: if it has unrelated uncommitted work, tell the user before adding to it.
2. Copy `src/brands/_template.ts` to `src/brands/<key>.ts`. Fill in what they gave you;
   only `colors.primary` is required, so leave the rest commented.
   - **Colors and font stacks are values.** Fonts are CSS variables with fallbacks:
     `body: 'var(--font-body), system-ui, sans-serif'`, plus
     `heading: 'var(--font-heading), Georgia, serif'` if headings differ.
   - **Everything else picks a step of a fixed scale**, never a raw value: `radius`,
     `button`, `surface`, `heading`, `eyebrow`, `controls`, `focus`, `layout`. Use the
     round 3 answers here; the template's comments list each scale.
3. Register it in `src/brands/index.ts`.
4. `npm run test:brands`. It fails on poor text contrast: adjust shades (tell the user
   which color changed and why) until it passes. Run `npm run lint` and `npm test` too.
5. `npm run changeset` equivalent: write `.changeset/<key>-brand.md` with a **minor** bump,
   "Add the <Client> brand".
6. **Ask before releasing.** Releasing is: `npx changeset version`, commit, push,
   `npm run release`, `git push --tags`. If they'd rather release themselves, wait until
   they say it's out. Check with `npm view @swargo/design-system version`.

## 3. Create the copy

From the template repo:

```sh
npm run create-client -- --dir <folder> --name "<name>" --description "<sentence>" \
  --brand <key> --features <comma-separated> --currency USD --time-zone <IANA zone>
```

Then in the new folder:

1. `npm install` (updates the lockfile for the removed apps). If the brand was just
   released, `npm update @swargo/design-system`.
2. **Fonts**: if the brand's fonts aren't Inter / IBM Plex Mono, add loaders in
   `packages/site-kit/src/fonts.ts` *of the client copy* (it has an example) using the
   variable names from the brand file, and list them in `brandFonts` under the brand key.
   Google Fonts: `next/font/google`; supplied files: `next/font/local` with the files in
   `packages/site-kit/src/fonts/`.
3. **Form rules**: if the client is outside the US, or asked for different password rules,
   change `packages/shared/src/validation/rules.ts` *of the client copy* (`country` sets
   the phone and postal code formats). Ask only if their country isn't obvious.
4. `npm run typecheck && npm run lint`.
5. Start it and look: run `npm run dev` in the background, wait for "Ready", then check
   `/`, each feature's path and `/admin/login` return 200 (curl), and if a browser tool is
   available, screenshot the home page and one feature page so the user can see the brand.
   Stop only the dev server you started.
6. `git init -b main`, `git add -A`, commit "Create the <name> site from site-templates".

## 4. GitHub

After confirmation: `gh repo create swargo/<slug> --private --source . --remote origin --push`.

## 5. Vercel

In the client folder, after confirmation. Explain: one Vercel project serves all the
client's apps under one domain; `vercel.json` tells it which app answers which path.

1. `npx vercel project add <slug> --scope <team>` then
   `npx vercel link --yes --project <slug> --scope <team>`.
2. `npx vercel git connect` so every push to `main` deploys.
3. Settings, each for `production` and `preview` unless noted (repeat the command per
   environment):
   - `BETTER_AUTH_SECRET`: generated, never shown:
     `s=$(openssl rand -base64 32); printf %s "$s" | npx vercel env add BETTER_AUTH_SECRET production`
     and the same `$s` for `preview` in the same shell command.
   - `BETTER_AUTH_URL`: **production only**, `https://<slug>.vercel.app` for now (step 8
     switches it to the domain). Leave it unset for preview: each preview has its own
     address, and without it sign-in uses the address the request came to.
   - `GITHUB_TOKEN`: **the user runs it** (`! npx vercel env add GITHUB_TOKEN production`, then
     `preview`) and pastes a classic token with only `read:packages`. Suggest a separate
     token per client, named after them, so one can be revoked alone.
4. **Database and image storage**: the user does these in the dashboard (they're
   marketplace setups with terms to accept). Give them the steps and wait:
   Vercel → the project → **Storage** → **Create Database → Neon**:
   - **Region:** next to the project's Vercel functions (default `iad1`, so Neon US East),
     not near the visitors.
   - **Environments:** Production ✅, Preview ✅ (needed before its branch option can be
     selected), Development ❌. With Development ticked, `vercel link` and `vercel env
     pull` would give local dev the live database.
   - **Create database branch for deployment:** Preview ✅ only (and **Required** if
     offered), so preview deploys get a copy instead of the live database. Preview builds
     run migrations. Production ❌: it must use the main database.
   - Step 7 sets up the `preview` branch and checks it gets its own database branch.

   Then **Create → Blob** with **public** access (the admin uploads public images), connected
   to all environments. Confirm with `npx vercel env ls` that `DATABASE_URL` and
   `BLOB_STORE_ID` now exist.
5. **Stripe** (only with the shop). The user does these in the client's Stripe dashboard;
   give them the steps from the guide's step 4 ("Stripe") and wait:
   - **Settings → Tax**: head office address and default tax code, in live **and** test
     mode; registrations where the client collects sales tax. Checkout fails without the
     address.
   - `STRIPE_SECRET_KEY`: **the user adds it** (`! npx vercel env add STRIPE_SECRET_KEY
     production` with the live `sk_live_…` key, then `preview` with the test `sk_test_…`
     key). Never ask for keys in chat.
   - **Webhook** endpoint in live mode: `https://<slug>.vercel.app/shop/api/stripe/webhook`,
     events `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
     `checkout.session.async_payment_failed`, `checkout.session.expired`,
     `charge.refunded`. The user adds its signing secret as `STRIPE_WEBHOOK_SECRET` for
     `production` the same way.
   - **Settings → Customer emails → Successful payments** on, for receipts.
6. Deploy: `npx vercel deploy --prod`. The admin's build creates the database tables. If it
   fails, read the build log (`npx vercel inspect <url> --logs`) and fix.

## 6. First admin login

The user creates it, because they type the password. `create-admin` only needs the live
database's address, and it can't be pulled: `vercel env pull` writes `[SENSITIVE]` in
place of the values the Neon integration adds. So the user copies it from Neon:

1. Vercel → the project → **Storage** → the database → **Open in Neon** → **Connect**,
   with **Connection pooling** on (the host contains `-pooler`; it's the same address as
   Vercel's `DATABASE_URL`).
2. Write `.env.local` at the repo root with a placeholder for them to replace (the file is
   hidden in most file lists; `code .env.local` opens it):
   `DATABASE_URL="paste-the-neon-connection-string-here"`
3. They paste the string over the placeholder and save, then run `npm run create-admin`
   **in their own terminal**, not with `!`, so the database password stays out of the chat.

Afterwards, **delete `.env.local`** (`rm .env.local`) and explain why: while it's there,
everything run locally uses the client's live database. Then check
`https://<slug>.vercel.app/admin` shows the sign-in page and the login works.
With the shop: ask them to add the client's shipping rates in **Shop → Settings** (checkout
needs at least one), and to test a purchase locally with the test key (README: "Checkout
locally"). On previews, orders stay pending: Stripe's webhook can't reach private previews.

## 7. The preview branch

Explain the workflow: changes go to a long-lived `preview` branch, are checked on its preview
deploy (a private test copy with its own Neon branch, `preview/preview`, copied from the live
data at its first deploy), then go live by merging `preview` into `main`.

1. After confirmation (it pushes a branch), in the client folder:
   `git switch -c preview && git push -u origin preview`. The GitHub connection makes Vercel
   build it as a preview.
2. Wait until `npx vercel ls <slug>` shows it **Ready** with environment Preview. If it
   errors, read the log (`npx vercel inspect <url> --logs`). Give the user the branch's fixed
   address (listed under **Domains** on the deployment: `<slug>-git-preview-<team>.vercel.app`).
3. The user checks, in the dashboard:
   - Vercel → **Storage** → the database → **Open in Neon** → **Branches** lists
     `preview/preview`. If not, the preview used the live database: fix the Preview branch
     setting (step 5.4) and redeploy.
   - The preview opens (it's behind Vercel's login; the deployment's **Share** button makes
     a link for the client) and `/admin` signs in with the step 6 login.
   Don't use `vercel curl` to check protected previews yourself: it adds a Protection Bypass
   secret to the project.
4. Tell them the day-to-day rules (the guide's step 7 has them): work on `preview`, release
   by merging into `main`; merge `main` back after any fix made straight on `main`; run
   `npm run db:generate` only on `preview`, since migration numbers from both branches would
   collide; the preview's data doesn't refresh on its own (Neon **Reset from parent**, then
   redeploy); don't delete media on previews, because the Blob store is shared with live.
## 8. Domain (if they have one)

After confirmation: `npx vercel domains add <domain> <slug>` and `www.<domain>`. Show the DNS
records Vercel asks for and who has to add them (whoever manages the domain). Then update
the production `BETTER_AUTH_URL` to the domain the site will use (`npx vercel env rm` then
`add`) and redeploy. Sign-in breaks on the new domain until that's done. With the shop, the
user also changes the Stripe webhook endpoint's URL to the domain.

With booking, emails come next (the guide's step 8, "Booking emails"). The user installs
Resend from the Vercel Marketplace (a setup with terms to accept), in the dashboard: the
project → **Integrations → Browse Marketplace → Resend → Install**, for **Production only**.
It adds `RESEND_API_KEY`; confirm with `npx vercel env ls` that it isn't on Preview or
Development, so previews and local copies never email real customers (if it is, the user changes the integration's
environments). Then they open Resend from the integration's page and add and verify the
domain (DNS records). Add `EMAIL_FROM` for production only (e.g.
`Acme Ceramics <bookings@acmeceramics.com>`) and redeploy. Without a domain, say emails are
only logged until there is one.

## 9. Wrap up

1. Add a "Where it lives" section to the client's README: GitHub repo, Vercel team and
   project, domain, and the date. No secrets. Commit it on `preview`, push, then merge
   `preview` into `main` and push (after confirmation): the first run of their workflow.
2. Report: the live URL, the admin URL, what's done, and anything left for the user (DNS
   records, sharing the admin login privately, Stripe steps they haven't finished).
