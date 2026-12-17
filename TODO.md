# To do

Work on the template that was noted and deliberately left for later. Not copied into
client sites. Tick items off (or delete them) as they're done.

## Next up

- [ ] **Phase 2: Shop.** Products, variants and stock in the database, an admin Shop
      section, the storefront reading from the database, Stripe Checkout, and a webhook
      that records orders and reduces stock.
- [ ] **Phase 3: Blog CMS.** Write, schedule and publish posts in the admin.
- [ ] **Phase 4: Scheduling in the database.** Services, hours and bookings managed in
      the admin, replacing `/scheduler/admin` and `ADMIN_PASSWORD`.

## Images

- [ ] **Resized images under an app's path on Vercel.** `/admin/_next/image` is a 404 on
      the live site (Vercel serves several apps from one project), so the admin uses
      `images: { unoptimized: true }`. The shop needs resized product images: solve it in
      phase 2 (a custom loader or Vercel image settings) and test it on a preview deploy.
- [ ] **Admin thumbnails load the full-size original** (up to 10 MB each). Make a small
      copy at upload time, or use the fix above.
- [ ] **Previews share the live site's Blob store.** Deleting an image on a preview deletes
      the live file. Consider a separate Blob store for Preview.
- [ ] **Media library pagination**, once a client has enough images for it to matter.

## Forms and validation

- [ ] **`PasswordInput` with show/hide**, in the design system (molecule, plus `eye` /
      `eye-off` icons). Then use it in `LoginForm.tsx` and `AddUserForm.tsx`.
- [ ] **Booking form keeps typed values on a server error** (e.g. the time was just taken),
      the way Add user does. React clears the form after the action today.
- [ ] **Smaller Zod in the browser** (`zod/mini`, about 3 KB instead of 10–15 KB) if the
      public booking page's size ever matters. Means rewriting `fields.ts`.
- [ ] **One table for fields and their input attributes** (`fields.ts` + `input-props.ts`).
      A typecheck already keeps them in step; merge only if they start to drift.

## Admin accounts

- [ ] **Forgot password / password reset.** Needs an email service; until then resets go
      through you (remove the user and add them again).
- [ ] **Users can change their own password.**

## Housekeeping

- [ ] **Brand plumbing after the design system's brand changes settle.** These read the
      design system's brands their own way: the brand list in `scripts/create-client.mts`
      and `scripts/check-client.mts` (reads `dist/brands`), the brand check in
      `packages/site-kit/src/client.ts`, and `brandFonts` in `packages/site-kit/src/fonts.ts`.
      Switch them to whatever the design system exports for this, if it does.
- [ ] **Blog author pages** use `?page=` for pagination; move to path segments like the
      main post list if it matters for SEO.
- [ ] **Per-app Turborepo env lists**, so changing one app's variable doesn't rebuild the
      others. Worth it only if builds get slow.
