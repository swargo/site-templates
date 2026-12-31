# Setting up a new client

Each client gets **their own copy** of this template: a folder and a private repo on your
GitHub with only the features they need, deployed to their own Vercel project with their
own database and image storage. The copy has no link back to this repo, so later template
changes don't affect it.

**The easy way:** open Claude Code in this repo and run `/new-client`. It asks the questions
below and does the steps for you, checking with you before creating anything online. This
page is the same process by hand, and explains what each step is for.

## Before you start

**Tools, once:** the GitHub CLI (`brew install gh`, then `gh auth login`), the Vercel CLI
(`npx vercel login`), and `GITHUB_TOKEN` in your shell profile (see the README).

**From the client:**

- [ ] Business name and a one-sentence description (used in page titles and search results)
- [ ] Which features: shop, blog, booking
- [ ] Brand: colors (hex), fonts, logo, and the look: corners (sharp / soft / round), buttons
      (regular / bold uppercase / pill), cards (outlined / shadow)
- [ ] Their domain, and who manages its DNS
- [ ] *(shop)* Their Stripe account, with you invited as an Administrator or Developer,
      and their business address (it's where sales tax is worked out from)

**Vercel team:** the free Hobby plan doesn't allow commercial sites, so use your Pro team
(billed to the client) or the client's own team with you invited.

## 1. Add the client's brand to the design system

*In `~/Documents/Repos/design-system`.* Skip if they're using an existing brand.

1. Copy `src/brands/_template.ts` to `src/brands/<key>.ts` (a short lowercase key, e.g.
   `acme`). Only `colors.primary` is required.
   - **Colors and font stacks are values.** Fonts are CSS variables with fallbacks:

     ```ts
     fonts: {
       body: 'var(--font-body), system-ui, sans-serif',
       heading: 'var(--font-heading), Georgia, serif',
     },
     ```

   - **Everything else picks a step of the system's fixed scales**: corners
     (`radius: 'round'`), buttons (`button: { weight: 'bold', case: 'uppercase' }`), cards
     (`surface: { borderWidth: 0, shadow: 'sm' }`) and headings. The template's comments list
     every option, and `forest.ts` is a worked example.

2. Register it in `src/brands/index.ts`.
3. `npm run test:brands`: fails if any text doesn't have enough contrast with the brand.
4. Release: `npm run changeset` (**minor**, "Add the Acme brand"), `npx changeset version`,
   commit and push, `npm run release`, `git push --tags`.

## 2. Create the client's copy

*In this repo.*

```sh
npm run create-client -- --dir ~/Documents/Repos/acme-ceramics \
  --name "Acme Ceramics" --description "Handmade stoneware from Denver." \
  --brand acme --features shop,blog --currency USD --time-zone America/Denver
```

This copies the template (without `node_modules` or local files), deletes the apps and
admin sections they don't have, and writes their details into `client.config.ts`. It
copies your working files, so commit or stash template work you don't want in the copy.

Then in the new folder:

```sh
cd ~/Documents/Repos/acme-ceramics
npm install
npm update @swargo/design-system     # if you just released their brand
```

**Fonts:** if the brand uses fonts other than Inter / IBM Plex Mono, load them in the copy's
`packages/site-kit/src/fonts.ts` (it has an example) under the variable names from the brand
file. Google Fonts: `next/font/google`; files from the client: `next/font/local`.

**Form rules:** if the client needs different ones (a longer password, Canadian phone and
postal codes), change them in the copy's `packages/shared/src/validation/rules.ts`. Every
form, in the browser and on the server, follows that file.

**Check it:** `npm run typecheck && npm run lint`, then `npm run dev`, create a local admin
with `npm run create-admin` in a second terminal, and look through http://localhost:3000.

## 3. GitHub

```sh
git init -b main
git add -A
git commit -m "Create the Acme Ceramics site from site-templates"
gh repo create swargo/acme-ceramics --private --source . --remote origin --push
```

## 4. Vercel

*In the client's folder.* One Vercel project serves all their apps under one domain;
`vercel.json` says which app answers which path.

```sh
npx vercel project add acme-ceramics --scope <team>
npx vercel link --yes --project acme-ceramics --scope <team>
npx vercel git connect          # every push to main deploys
```

**Settings.** Add each for `production` and `preview` unless it says otherwise
(`npx vercel env add <NAME> <env>` asks for the value; or in the dashboard under
Settings → Environment Variables):

| Name | Value |
| --- | --- |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32`. New one per client; never reuse |
| `BETTER_AUTH_URL` | **Production only.** `https://acme-ceramics.vercel.app` for now (step 8 changes it). Previews leave it unset so sign-in works at each preview's own address |
| `GITHUB_TOKEN` | A classic token with only `read:packages`. One per client, named after them, so you can revoke one alone |

**Database** (dashboard): the project → **Storage** → **Create Database → Neon**.

- **Region:** the one next to the project's Vercel functions (default Washington, D.C., so
  Neon's **US East (N. Virginia)**). Every page queries the database, so this distance is
  what matters, not the visitors'.
- **Environment settings:**

  | Setting | Production | Preview | Development |
  | --- | --- | --- | --- |
  | Environments | ✅ | ✅ | ❌ |
  | Create database branch for deployment | ❌ | ✅ | ❌ |

  - **Preview has to be ticked in Environments** before its branch option can be selected.
    The branch option then gives each preview deploy its own copy of the data instead of
    the live database. That matters because preview builds run migrations, so an unmerged
    change would otherwise alter live tables. If there's a **Required** option, turn it on.
  - **Development stays off.** Otherwise `vercel link` and `vercel env pull` copy the
    live database's address to your computer, and `npm run dev` would edit live data.
  - Step 7 sets up the `preview` branch and checks it gets its own database branch.

**Images:** **Storage → Create → Blob**, with **public** access (the admin uploads
public images), connected to all environments.

Vercel adds `DATABASE_URL`, `BLOB_STORE_ID` and `BLOB_WEBHOOK_PUBLIC_KEY` itself.

**Stripe** (shop only). In the client's Stripe dashboard:

1. **Tax:** **Settings → Tax**: add the business's head office address and a default
   product tax code (usually *General – Tangible Goods*). Then, under **Registrations**,
   add each state or country where they collect sales tax; Stripe adds tax only where
   they're registered. Checkout fails until the head office address is saved. Do this
   in test mode too (toggle at the top right), since test and live settings are separate.
2. **Keys:** **Developers → API keys**. Add `STRIPE_SECRET_KEY` to Vercel: the
   **live** secret key (`sk_live_…`) for `production`, the **test** one (`sk_test_…`) for
   `preview`. Paste them straight into Vercel; don't send them in chat or email.
3. **Webhook** (so paid orders are recorded and stock goes down): **Developers →
   Webhooks → Add endpoint**, in live mode:
   - URL: `https://acme-ceramics.vercel.app/shop/api/stripe/webhook` (step 8 changes it
     to the real domain)
   - Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
     `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`

   Copy its **Signing secret** (`whsec_…`) into Vercel as `STRIPE_WEBHOOK_SECRET` for
   `production`. Preview deploys are private, so Stripe can't reach them; test webhooks
   locally with the Stripe CLI instead (see the README).
4. **Receipts:** **Settings → Customer emails**: turn on **Successful payments**, so
   customers get a receipt. Refunds are made in Stripe (the order shows a link to its
   payment); the webhook marks the order refunded.

In the admin, **Shop → Settings** sets the shipping rates and the countries the shop
ships to; checkout needs at least one rate.

**Deploy:** `npx vercel deploy --prod`. The admin's build creates the database tables.

## 5. First admin login

`create-admin` only needs the live database's address. Vercel won't hand it over
(`vercel env pull` writes `[SENSITIVE]` instead of the values the Neon integration
adds), so copy it from Neon: Vercel → the project → **Storage** → the database →
**Open in Neon** → **Connect**, with **Connection pooling** on (the host contains
`-pooler`, the same address Vercel's `DATABASE_URL` holds).

Make `.env.local` at the repo root contain only that line:

```sh
DATABASE_URL="postgresql://…"
```

Then:

```sh
npm run create-admin   # the client's first admin
rm .env.local
```

Delete `.env.local` afterwards: while it's there, everything you run locally uses the
client's live database. Send the password to the client privately.

## 6. Check the live site

- [ ] The home page shows their name, brand, and only their features
- [ ] Each feature looks right, including in a phone-sized window
- [ ] `/admin` asks you to sign in, and the login works
- [ ] **Media**: upload an image with alt text, then delete it
- [ ] *(shop)* **Shop → Settings** has the client's shipping rates. Add a product, set it
      to Active, and check it shows in the shop. Test a full purchase locally with the
      client's test key (README: "Checkout locally"); a preview's checkout works too, but
      its orders stay pending because Stripe's webhook can't reach private previews.

## 7. The preview branch

Each client site has a long-lived **`preview`** branch. Changes go there first, get checked
on a preview deploy, then reach the live site by merging `preview` into `main`:

```
your work  →  preview  (preview deploy: check it, show the client)  →  main  (live)
```

A preview deploy is a private test copy of the site. Its database is a Neon branch,
`preview/preview`: a copy of the live data made at its first deploy, and kept from then on.

**Create it:**

```sh
git switch -c preview
git push -u origin preview
```

Because the project is connected to GitHub, Vercel builds every push to `preview` as a
preview deploy. (Without the connection, `npx vercel deploy` with no `--prod` makes one from
your folder.)

**Wait for it.** Vercel → the project → **Deployments**: the newest one says **Preview** and
`preview`. When it's **Ready**, open it. Its page lists a fixed address under **Domains**,
`acme-ceramics-git-preview-<team>.vercel.app`, which stays the same for every deploy of the
branch: bookmark it.

**Check it, once:**

- [ ] **Neon has a branch for it:** Vercel → **Storage** → the database → **Open in Neon**
      → **Branches** lists `preview/preview` under `main`. If not, the preview used the live
      database: turn on "Create database branch for deployment" for Preview (step 4) and
      redeploy.
- [ ] **The preview opens.** Previews are private: Vercel asks you to log in to Vercel. To
      show the client, use the deployment's **Share** button.
- [ ] **Sign-in works** at the preview's `/admin` with the same login: its database was
      copied from the live one, so the admin you made in step 5 is there.

**Day to day:**

- **Work on `preview`** (or a branch off it), push, and check the preview deploy.
- **Release** by merging `preview` into `main`: `git switch main && git merge preview && git push`.
  The live deploy runs any new database migrations.
- **Urgent fix straight on `main`?** Merge `main` back into `preview` afterwards so they
  don't drift apart.
- **Database changes (`npm run db:generate`) only on `preview`.** Migration files are
  numbered; if `main` and `preview` each made one, both could get the same number, and
  merging them breaks migrations on the live database.
- **The preview's data doesn't refresh on its own.** Each deploy reuses `preview/preview`
  and only adds new tables. To start again from current live data: Neon → **Branches** →
  `preview/preview` → **Reset from parent**, then redeploy so the branch's migrations run
  on the fresh copy.
- **Leave media alone on previews.** Images live in one Blob store for all environments,
  so deleting an image on a preview deletes the live site's file too.

## 8. Domain

```sh
npx vercel domains add acmeceramics.com acme-ceramics
npx vercel domains add www.acmeceramics.com acme-ceramics
```

Vercel shows the DNS records to add at the domain's registrar. Then change the production
`BETTER_AUTH_URL` to the address the site uses (e.g. `https://www.acmeceramics.com`) and
redeploy; sign-in doesn't work on the new domain until you do. With a shop, change the
Stripe webhook endpoint's URL to the new domain too.

**Booking emails** (with booking). Emails need a domain the client owns, so this comes
after it's set up. Until then they're only printed in the deploy's logs.

1. Vercel → the project → **Integrations → Browse Marketplace → Resend → Install**,
   connected to this project for **Production only**. It creates a Resend account billed
   through Vercel and adds `RESEND_API_KEY`. Previews must not have it, so testing a preview
   (which has a copy of the real bookings) never emails customers: check with
   `npx vercel env ls` that it's listed for Production alone (not Preview or Development).
2. From the integration's page, open Resend → **Domains → Add domain**: the client's domain,
   e.g. `acmeceramics.com`. Add the DNS records it shows at the domain's registrar (Vercel
   adds them itself if the domain's DNS is on Vercel) and wait for **Verified**.
3. Add `EMAIL_FROM` for **production only**, on that domain, e.g.
   `Acme Ceramics <bookings@acmeceramics.com>`.
4. Redeploy, then in the admin under **Booking › Business settings**, set where booking
   notices go. Make a test booking on the live site with your own email.

## 9. Hand over

- Add a "Where it lives" section to the client's README (repo, Vercel team and project,
  domain, date; no secrets), commit it on `preview`, and merge it into `main`.
- Add the client's staff under **Users** in the admin: **Admin** for the owners, **Staff**
  with just the areas each person needs. To limit a blog writer or a service provider to
  their own posts or bookings, link their login on their author or staff profile. Each
  person changes their own password under **Account** once signed in.
- There's no "forgot password" yet, so a forgotten password goes through you: remove the
  user and add them again.
