<!-- intro -->
# Site templates

The master copy for client websites built on
[`@swargo/design-system`](https://github.com/swargo/sw-design-system), with our own admin
for content, products and bookings. **Each client gets a copy**: their own folder and
GitHub repo with only the features they need, deployed to their own Vercel project with
their own database, image storage and Stripe account. Copies have no link back here, so
changes to the template don't affect delivered sites.

**New client?** In Claude Code, run **`/new-client`** in this repo. It asks the questions,
creates the copy, the GitHub repo and the Vercel project. To do it by hand, follow
[docs/new-client.md](docs/new-client.md).
<!-- /intro -->

## What's in the repo

| Folder | Local URL | Live URL | What it is |
| --- | --- | --- | --- |
| [`apps/landing`](apps/landing) | localhost:3000 | `/` | Home page linking to the site's features. Locally it also serves every other app under its path, so localhost:3000 works like the live site |
| [`apps/admin`](apps/admin) | localhost:3004/admin | `/admin` | The admin dashboard: sign-in, users, media library, and a section per feature |
| [`apps/ecommerce`](apps/ecommerce) | localhost:3002/shop | `/shop` | Storefront: products, product pages with options, cart, checkout | <!-- feature:shop -->
| [`apps/blog`](apps/blog) | localhost:3003/blog | `/blog` | Blog: posts, categories, authors, table of contents, previews | <!-- feature:blog -->
| [`apps/scheduler`](apps/scheduler) | localhost:3001/scheduler | `/scheduler` | Booking: service → who → date & time → details, and each customer's private link to reschedule or cancel | <!-- feature:scheduling -->
| [`packages/site-kit`](packages/site-kit) | | | Shared front-end wiring: root layout (brand, fonts, toasts), header/footer, `TextLink`/`ButtonLink`, client config, the request's origin (`./request`) |
| [`packages/db`](packages/db) | | | The database: tables (Drizzle), connection, migrations, and the local development database |
| [`packages/auth`](packages/auth) | | | Admin sign-in (Better Auth): users and sessions live in the client's own database |
| [`packages/shop`](packages/shop) | | | The shop's server code, shared by the storefront and admin: catalog, cart pricing, stock, orders, Stripe checkout and webhook. `./schema` holds the admin's form rules | <!-- feature:shop -->
| [`packages/blog-cms`](packages/blog-cms) | | | The blog's server code, shared by the blog and admin: posts, authors, categories, cleaning post HTML, preview links. `./schema` holds the admin's form rules | <!-- feature:blog -->
| [`packages/booking`](packages/booking) | | | Booking's server code, shared by the scheduler and admin: services, staff and their hours, free times (`./availability`, with tests), bookings, the customer's manage link, booking emails. `./schema` holds the admin's form rules | <!-- feature:scheduling -->
| [`packages/email`](packages/email) | | | Sends email through Resend (or prints it in the terminal when Resend isn't set up), with a simple branded layout |
| [`packages/shared`](packages/shared) | | | Code every app can use, one folder per topic. `validation`: form rules, field checks and formatting (phone, ZIP code), and the hook that shows errors as people fill in forms |
| [`client.config.ts`](client.config.ts) | | | The client's name, description, design-system brand and features |

Next.js 16 and React 19, in an npm workspaces monorepo run by Turborepo.

### Form validation

Every form is checked twice with the same rules: in the browser as people fill it in (so
mistakes show under each field straight away), and again in the server action, because a
request can skip the browser. The rules live in one place,
[`packages/shared/src/validation/rules.ts`](packages/shared/src/validation/rules.ts):
lengths, password rules, and the country that sets the phone and ZIP/postal code formats.

A form combines the shared fields into a schema in a file without server code, so both
sides can import it:

```ts
// booking-schema.ts
import { field, optional, z } from '@site-templates/shared/validation';
export const detailsSchema = z.object({ name: field.name, email: field.email, phone: optional(field.phone) });
```

```tsx
// The form (browser)
const { errors, formProps } = useFormValidation(detailsSchema, { serverErrors: state.errors, format: ['phone'] });
<form action={action} {...formProps}>
  <Field label="Phone" error={errors.phone}>
    <Input name="phone" {...inputProps.phone} />
```

```ts
// The server action
const checked = validate(detailsSchema, form);
if (!checked.ok) return { errors: checked.errors };
checked.data.phone; // tidied: "(555) 123-4567"
```

A new kind of field (a date of birth, say) goes in `fields.ts` so every form shares it, with
its input attributes in `input-props.ts` (typecheck fails until both have it).

### Where things are going

Built so far:

- **Phase 1:** database, admin sign-in, users, media library.
- **Shop** (phase 2): products, variants and stock in our database, managed in the admin; Stripe Checkout for payment, with a webhook that records orders and reduces stock. <!-- feature:shop -->
- **Blog** (phase 3): our own CMS: write, schedule, preview and publish posts in the admin, with authors and categories. <!-- feature:blog -->
- **Scheduling** (phase 4): services, staff, their hours and time off, and bookings in the database, managed in the admin; confirmation emails with a private link to reschedule or cancel; optional flexible scheduling. <!-- feature:scheduling -->

<!-- template-only -->
Smaller follow-ups noted along the way are in [TODO.md](TODO.md).
<!-- /template-only -->

## Running it locally

You need Node 22 or later and a GitHub token for the private design system package.

1. **Create the token once:** GitHub → Settings → Developer settings → Personal access
   tokens → **Tokens (classic)** → Generate, with only the `read:packages` scope.
   (Fine-grained tokens don't work with GitHub's npm registry.)
2. **Add it to your shell profile** (`~/.zshrc`): `export GITHUB_TOKEN=ghp_…`, then open a
   new terminal. The committed `.npmrc` reads it from there; never put it in a file in
   this repo.
3. **Install and start everything:**

   ```sh
   npm install
   npm run dev
   ```

4. **Create your admin login** (first time only), in a second terminal while `npm run dev`
   is running:

   ```sh
   npm run create-admin
   ```

Open **http://localhost:3000**. The admin is at http://localhost:3000/admin.

<!-- feature:shop -->
**Sample products:** `npm run db:seed` adds a few products and shipping rates to the
local database (only the local one, and only while it has no products).

**Checkout locally:** without a Stripe key, checkout goes straight to a demo "thank you"
page. To try real (test) payments:

1. Install the Stripe CLI once (with Homebrew: `brew install stripe/stripe-cli/stripe`; without:
   download `stripe_<version>_mac-os_arm64.tar.gz` from
   [its releases](https://github.com/stripe/stripe-cli/releases/latest), unpack it and move
   `stripe` into a folder on your PATH, such as `~/.local/bin`), then `stripe login`.
2. Put the **test** secret key in `.env.local`: `STRIPE_SECRET_KEY=sk_test_…`.
3. While `npm run dev` runs, in another terminal (one line):

   ```sh
   stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,charge.refunded --forward-to localhost:3002/shop/api/stripe/webhook
   ```

   It prints a
   `whsec_…` secret: add it to `.env.local` as `STRIPE_WEBHOOK_SECRET`, then restart
   `npm run dev`. Keep `stripe listen` running while you test.
4. Pay with the test card `4242 4242 4242 4242` (any future date, any CVC). The order shows
   in the admin under **Shop → Orders**.
<!-- /feature:shop -->

**The local database** is real Postgres, downloaded by npm (no Docker or installs). `npm run
dev` starts it; its data lives in `.data/` (git-ignored) and survives restarts. Delete
`.data/` to start over. To work against a client's real database instead, put their
`DATABASE_URL` in `.env.local` (see "Environment variables").

**Images** uploaded in the admin are saved in `.data/uploads` until a Vercel Blob store is
connected.

### Commands

```sh
npm run dev             # all apps + local database (http://localhost:3000)
npm run dev:admin       # just the admin (+ database), on http://localhost:3004/admin
npm run dev:landing     # one app: dev:<folder in apps/>
npm run build           # production build of every app
npm run lint            # ESLint + Stylelint (design-system token rules)
npm run typecheck
npm run check           # is this site's configuration complete?

npm run create-admin    # add an admin login (asks for name, email, password)
npm run db:seed         # sample products, posts, services, staff and bookings (local database only)
npm test                # unit tests (booking's free-time rules)
npm run db:migrate      # apply database changes (the admin's Vercel build does this too)
npm run db:generate     # after changing tables in packages/db/src/schema: write a migration
npm run db:studio       # browse the database in your browser (Drizzle Studio)
```

### What is Turborepo?

This repo holds several apps and packages, each with its own `dev`, `build` and `lint`
scripts. [Turborepo](https://turborepo.com) (`turbo`) is the tool that runs those scripts
across all of them: `npm run build` at the root asks Turborepo to build every app, in the
right order (packages before the apps that use them), in parallel, and it **caches**
results, so an unchanged app isn't rebuilt or re-linted. `turbo.json` lists the tasks and
which environment variables affect a build (so the cache knows when to start over).
`--filter` runs one app, e.g. `npm run dev:admin`. You rarely need to touch it.

## Client details and settings

**`client.config.ts`** (committed) holds who the site is for: name, description,
design-system brand and features. The brand is type-checked against the installed design
system, so a typo fails `npm run typecheck`.

**Environment variables** hold secrets and service connections. Locally they come from
**`.env.local` at the repo root** (copy [`.env.example`](.env.example)). On Vercel they're set in the project's settings; a change
needs a redeploy.

| Variable | Needed | What it does |
| --- | --- | --- |
| `DATABASE_URL` | live | Postgres connection. Set by Vercel when Neon is connected |
| `BETTER_AUTH_SECRET` | live | Signs admin sessions. Unique per client |
| `BETTER_AUTH_URL` | live (production only) | The site's public URL. Unset on previews, so sign-in uses each preview's own address |
| `BLOB_STORE_ID`, `BLOB_WEBHOOK_PUBLIC_KEY` | live | Image uploads. Set by Vercel when a Blob store is connected; uploads sign in with the deployment's Vercel identity, so there's no token to manage |
| `GITHUB_TOKEN` | always | Installs the private design system |
| `RESEND_API_KEY`, `EMAIL_FROM` | live (production) | Booking emails, through Resend (the key comes from Vercel's Resend integration). Unset: emails are printed in the terminal (or the deploy's logs) instead | <!-- feature:scheduling -->

## How it fits together

**One Vercel project, several apps inside it.** `vercel.json` routes paths to apps:
`/admin` to the admin, each feature's path (e.g. `/shop`) to its app, and
everything else to landing. Each prefixed app sets the same prefix as its Next.js
`basePath` (`src/base-path.ts`), because Vercel passes the full path through.

<!-- template-only -->
**Features.** This template has every feature. A client's copy has only theirs:
`npm run create-client` (see [docs/new-client.md](docs/new-client.md)) deletes the other
apps and admin sections, and removes them from `vercel.json` and `client.config.ts`. To add one to a client later, copy its app folder
(and admin section) from this template and add it back in those two files.
<!-- /template-only -->

**The backend is Next.js.** There's no separate API server: admin forms call server
actions (functions that run on the server), and routes under `app/api/` handle requests
from outside, like Stripe's webhook (phase 2). Both read and write the database through
`@site-templates/db`. Every server action checks the admin is signed in, because server
actions can be called directly, not just from our forms.

**Database changes** are made in TypeScript (`packages/db/src/schema/`), then `npm run
db:generate` writes a SQL migration into `packages/db/migrations/` (commit it). Migrations
run on `npm run dev` locally and before each admin build on Vercel.

## How the apps use the design system

- `SiteRoot` (site-kit) imports `@swargo/design-system/styles.css`, wraps the page in
  `DSProvider` with the client's brand, loads the brand's fonts and adds `Toaster`.
- Pages are built from design-system components (`PageShell`, `Container`, `Stack`,
  `CardGrid`, `ProductCard`, `BlogCard`, `Prose`, `Calendar`, `EventCalendar`, `Table`, …).
  Links that aren't part of a component use site-kit's `TextLink` and `ButtonLink`.
- Any CSS an app needs goes in a CSS Module using only `var(--ds-*)` tokens (enforced by
  Stylelint) and the `@media (--smui)` / `@media (--lgui)` breakpoints.
- `linkAs={Link}` makes design-system links use Next.js navigation. Client components such
  as `EventCalendar` get it from a small client wrapper, because a component can't be
  passed from a Server Component to a Client Component.
- Links between apps (e.g. landing → `/shop`) are plain `<a>` (`native` on `TextLink`),
  because each app is separate.

## Per-app notes

**Admin**: users are added by other admins (Users page) or `npm run create-admin` (an
admin); there's no public sign-up. Each user is an **admin** (everything) or **staff**: only
the areas ticked for them (Blog, Shop, Booking) plus Media, never Users or the settings
pages. Staff linked to a blog author or booking staff profile (the login field on those)
see only that author's posts or that person's bookings, hours and time off; they don't
manage categories, services, or which services they offer.
`apps/admin/src/lib/session.ts` has the checks every page and action calls. Sign-in is
limited per account (5 failures, then a 15-minute pause) and per IP address, with counts
in the `rate_limits` table; the booking form and checkout have per-IP (and per-email)
limits too. Better Auth's HTTP endpoints aren't served: the admin signs in through its own
server action, so those limits can't be bypassed. Every app sends security headers
(`site-kit/security-headers`: no framing, nosniff, HSTS, referrer policy). Everyone changes
their own password under Account. Every image needs alt text. Deleting an image also
deletes the file.

<!-- feature:shop -->
**Ecommerce**: products come from the database; product pages refresh at most a minute
after an admin edit. The cart is kept in the browser (variant ids and quantities only);
checkout re-prices every line from the database, so prices in the browser are never
trusted. An order is saved as *pending* when checkout starts, and is marked paid (reducing stock)
by Stripe's webhook, or by the thank-you page when the customer returns, whichever is first. If two people buy the last one at once, the second order
is still paid but flagged **Needs attention** in the admin, to restock or refund. Prices
are stored in cents. Sales tax is Stripe Tax; shipping rates are set in the admin.

**Shop admin**: Products (options like Size and Color make the variants, each with its own
price, SKU and stock; stock changes after creation go through **Adjust**, with a reason,
and show in the product's stock history), Orders (mark shipped with a tracking number;
refunds are made in Stripe) and Settings (shipping rates, countries shipped to). A product
that's been ordered can't be deleted: archive it.
<!-- /feature:shop -->

<!-- feature:blog -->
**Blog**: posts are written in the admin under **Blog**, in a rich text editor (headings,
links, lists, quotes, code and photos from the media library) that looks like the blog.
Before a body is saved it's cleaned down to the HTML the editor makes, so pasted scripts
or styles never reach the site. A post is a draft, or published with a publish date: a
future date schedules it, with nothing to run at that time. **Preview** opens a draft or
scheduled post on the real blog through a signed link that shows only that post, for an
hour. Blog pages cache the database for a minute, so edits and
scheduled posts show up within that minute. Authors (optionally linked to an admin login,
so their new posts start with them as the author) and categories are managed there too;
ones with posts can't be deleted. `npm run db:seed` adds sample authors, categories and
posts locally.
<!-- /feature:blog -->

<!-- feature:scheduling -->
**Booking**: set up in the admin under **Booking**: **Services** (length, price, who
offers them) and **Staff** (a one-person business has one). Each staff member needs a
login to take bookings, and has their weekly hours and breaks, and their own booking rules:
how far apart start times are, notice, how far ahead, the cancellation cut-off, flexible
scheduling, and the gap they keep free after each booking to reset or travel. Admins edit
everyone's; each staff member edits their own under **User settings**, and their holidays
and other times they can't be booked under **Time off** (only they manage it). Admins also
have **Business settings**: an address that gets a copy of every booking notice, and
closures such as public holidays, when nobody can be booked. Hours and booking times are in
the `timeZone` set in `client.config.ts`. An admin who has
appointments too sets themselves up as a staff member under **User settings**.
Removing a staff member keeps their past bookings, and a staff login linked to them loses
Booking. Their upcoming bookings, like those of someone whose login was deleted, are flagged
**Needs review** (on the calendar, and as a filter under Bookings) for an admin to move to
someone else, at the same time if anyone is free.
Customers pick a service, then a person or "anyone available", then a free time. Times are worked out in
[`packages/booking/src/availability.ts`](packages/booking/src/availability.ts) and checked
again when the booking is saved; the database itself refuses two bookings for one person at
the same time (counting the gap after each), so two customers can't take the same slot.

**Flexible scheduling** (a booking rule) keeps a person's day packed: an empty day is open,
but once it has a booking only times right before or after existing bookings are offered,
within an allowed gap (e.g. 30 minutes). Bookings added in the admin can go anywhere.

Customers get an email with a private link to reschedule or cancel, until the cut-off
(e.g. 24 hours before). The staff member and the notice address in Business settings get an
email for each new booking, change and cancellation. Staff can add bookings by hand (phone
calls), move them and cancel them in the admin, optionally emailing the customer.
`npm run db:seed` adds sample services, staff and bookings locally, with a login for each
sample staff member (the password is printed).
<!-- /feature:scheduling -->
