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
- [ ] *(shop, phase 2)* Their Stripe account, with you invited as a developer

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
  --brand acme --features shop,blog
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

**Settings.** Add each for `production` and `preview` (`npx vercel env add <NAME> <env>`
asks for the value; or in the dashboard under Settings → Environment Variables):

| Name | Value |
| --- | --- |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32`. New one per client; never reuse |
| `BETTER_AUTH_URL` | `https://acme-ceramics.vercel.app` for now (step 7 changes it) |
| `GITHUB_TOKEN` | A classic token with only `read:packages`. One per client, named after them, so you can revoke one alone |
| `ADMIN_PASSWORD` | Only with booking, until phase 4: a long password for the temporary booking calendar |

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
  - **Development stays off.** Otherwise `vercel env pull` copies the live database's
    address to your computer, and `npm run dev` would edit live data.
  - **Check after the first preview deploy:** Neon's dashboard (Branches) should list a
    `preview/...` branch. Vercel deletes a preview's branch when it removes the deployment.

**Images:** **Storage → Create → Blob**, connected to all environments.

Vercel adds `DATABASE_URL`, `BLOB_STORE_ID` and `BLOB_WEBHOOK_PUBLIC_KEY` itself.

**Deploy:** `npx vercel deploy --prod`. The admin's build creates the database tables.

## 5. First admin login

```sh
npx vercel env pull .env.local --environment=production   # their live settings
npm run check -- --production                             # all ✓?
npm run create-admin                                       # the client's first admin
rm .env.local
```

Delete `.env.local` afterwards: while it's there, everything you run locally uses the
client's live database. Send the password to the client privately.

## 6. Check the live site

- [ ] The home page shows their name, brand, and only their features
- [ ] Each feature looks right, including in a phone-sized window
- [ ] `/admin` asks you to sign in, and the login works
- [ ] **Media**: upload an image with alt text, then delete it

## 7. Domain

```sh
npx vercel domains add acmeceramics.com acme-ceramics
npx vercel domains add www.acmeceramics.com acme-ceramics
```

Vercel shows the DNS records to add at the domain's registrar. Then change
`BETTER_AUTH_URL` to the address the site uses (e.g. `https://www.acmeceramics.com`) and
redeploy; sign-in doesn't work on the new domain until you do.

## 8. Hand over

- Add a "Where it lives" section to the client's README (repo, Vercel team and project,
  domain, date; no secrets) and push.
- Add the client's staff under **Users** in the admin.
- There's no "forgot password" yet (it needs an email service), so resets go through
  you: remove the user and add them again.
