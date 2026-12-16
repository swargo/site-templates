# Site templates

Starter sites built on [`@swargo/design-system`](https://github.com/swargo/sw-design-system):
copy one per client project, set the brand, and replace the sample data.

| App | Local URL | On Vercel | What it is |
| --- | --- | --- | --- |
| [`apps/scheduler`](apps/scheduler) | localhost:3001/scheduler | `/scheduler` | Booking site for clients (service → date & time → details) and an admin area (week calendar, bookings list, cancel) |
| [`apps/ecommerce`](apps/ecommerce) | localhost:3002/shop | `/shop` | Storefront: product grid, product pages with options, cart, checkout |
| [`apps/blog`](apps/blog) | localhost:3003 | `/` | Blog that reads from a headless CMS: post list with categories and pagination, post pages with table of contents |
| [`packages/site-kit`](packages/site-kit) | | | Wiring shared by the apps: root layout (brand, fonts, toasts), header/footer with Next.js links, site config type, PostCSS breakpoints preset |

Next.js 16 (App Router) and React 19, in an npm workspaces monorepo run with Turborepo.

## Setup

The design system is a private package on GitHub Packages, so npm needs a token:

1. Create a **classic** personal access token with only the `read:packages` scope
   (GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)).
   Fine-grained tokens don't work with GitHub's npm registry.
2. `export GITHUB_TOKEN=ghp_…` in your shell profile. The committed `.npmrc` reads it from
   the environment; never put the token in a file in this repo.
3. Install and run:

   ```sh
   npm install
   npm run dev                # all three apps
   npm run dev:scheduler      # or one at a time (dev:ecommerce, dev:blog)
   ```

## Deploying to Vercel

The repo deploys as one Vercel project with three services (`vercel.json`): the blog at
`/`, ecommerce under `/shop` and the scheduler under `/scheduler`. Vercel passes the full
path to each app, so ecommerce and scheduler set the same prefix as their Next.js
`basePath` in `src/base-path.ts`. To change a prefix, change it there and in
`vercel.json`. `Link`, `redirect` and the router add the prefix; URLs built by hand, such
as the sample product image paths, add `basePath` themselves.

In the Vercel project, set `GITHUB_TOKEN` for every environment that builds, plus each
app's own variables (`ADMIN_PASSWORD`, `CMS_*`, see the per-app notes). `vercel dev` runs
all three services together on one port.

When a client site is copied from one template and deployed on its own, set
`basePath` in that app's `src/base-path.ts` to `''` and point a separate Vercel project
at the app's folder.

## Commands

```sh
npm run dev        # all apps in dev mode
npm run build      # production build of every app
npm run lint       # ESLint + Stylelint (design-system token rules)
npm run typecheck
```

## Making a client site from a template

Each app keeps what changes per client in a couple of files:

- **`src/site.config.ts`**: name, description, navigation, footer, and the design-system
  **brand** (`brand: 'basis'`). Brands live in the design system (`src/brands/`); add the
  client's brand there and release it, then set it here. The name is type-checked.
- **Fonts**: `packages/site-kit/src/fonts.ts` loads the Basis brand's fonts (Inter, IBM Plex
  Mono). If a brand uses other fonts, load them under the same CSS variables.
- **Data**: each app reads data through one small interface, with sample data built in so
  it runs with no services connected:

| App | Interface | File | Replace with |
| --- | --- | --- | --- |
| Scheduler | `BookingStore` | `src/lib/store.ts` | A database. The built-in store is in memory: it resets on restart and isn't shared between serverless instances, so it's for demos only |
| Scheduler | services, hours | `src/lib/services.ts`, `src/schedule.config.ts` | The client's services, opening hours and time zone |
| Ecommerce | `Catalog` | `src/lib/catalog.ts` | The client's products (commerce backend or CMS) |
| Ecommerce | `CheckoutProvider` | `src/lib/checkout.ts` | A payment provider's hosted checkout. The demo provider takes no payment |
| Blog | `CmsAdapter` | `src/lib/cms/` | An adapter for the client's CMS that returns post bodies as HTML |

## How the apps use the design system

- `SiteRoot` (site-kit) imports `@swargo/design-system/styles.css`, wraps the page in
  `DSProvider` with the site's brand, and adds `Toaster`.
- Pages are built from design-system components (`PageShell`, `Container`, `Stack`,
  `CardGrid`, `ProductCard`, `BlogCard`, `Prose`, `Calendar`, `TimeSlotPicker`,
  `EventCalendar`, `CartLineItem`, `OrderSummary`, …) and need very little CSS of their own.
- Where an app does need CSS, it goes in a CSS Module that uses only `var(--ds-*)` tokens
  (enforced by Stylelint) and the `@media (--smui)` / `@media (--lgui)` breakpoints
  (enabled by the site-kit PostCSS preset).
- `linkAs={Link}` is passed so design-system links use Next.js navigation. Client
  components such as `EventCalendar` get it from a small client wrapper, because a
  component can't be passed as a prop from a Server Component to a Client Component.

## Per-app notes

**Scheduler**: `/admin` is protected by HTTP Basic auth (`src/proxy.ts`): set
`ADMIN_PASSWORD` (and optionally `ADMIN_USER`, default `admin`). Without a password, admin
is open in development and disabled in production. Swap in a real auth provider when a
client needs staff accounts. Booking times are re-checked on the server before a booking
is saved. Confirmation emails are marked as a hook point in `src/app/(site)/book/actions.ts`.

**Ecommerce**: the cart is kept in the browser (localStorage). Checkout re-prices every
line from the catalog on the server, so prices in the browser are never trusted.

**Blog**: pages are static and refresh every 5 minutes. For instant updates, point the
CMS's publish webhook at `POST /api/revalidate?secret=<CMS_REVALIDATE_SECRET>`. Set
`CMS_MEDIA_URL` to the CMS's image origin so `next/image` can serve its images.
