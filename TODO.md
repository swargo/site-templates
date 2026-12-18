# To do

Work on the template that was noted and deliberately left for later. Not copied into
client sites. Tick items off (or delete them) as they're done.

## Next up

- [ ] **Phase 4: Scheduling in the database.** Services, hours and bookings managed in
      the admin, replacing `/scheduler/admin` and `ADMIN_PASSWORD`.
      - **Flexible scheduling** (an on/off setting). Keeps a business's day packed instead
        of scattered, like a hairdresser's:
        - A day with no bookings is fully open, within business hours.
        - Once a day has a booking, the only times offered are right before or right after
          existing bookings, so they stay back to back. A booking at 3 PM leaves the rest of
          the day closed except for appointments that end at 3 PM or start when it ends.
        - Each customer's options depend on the service they pick: a 2-hour service can
          start 2 hours before a booking, a 1-hour service 1 hour before.
        - Allow a small gap between appointments (like 30 minutes, set in the admin), so
          times don't have to touch exactly.

## Images

- [ ] **Resized images under an app's path on Vercel.** `/admin/_next/image` is a 404 on
      the live site (Vercel serves several apps from one project), so the admin uses
      `images: { unoptimized: true }`. The storefront shows product photos with plain
      `<img>` at full size too. Resize them (a custom loader, Vercel image settings, or
      copies made at upload) and test on a preview deploy.
- [ ] **Admin thumbnails load the full-size original** (up to 10 MB each). Make a small
      copy at upload time, or use the fix above.
- [ ] **Previews share the live site's Blob store.** Deleting an image on a preview deletes
      the live file. Consider a separate Blob store for Preview.
- [ ] **Media library pagination**, once a client has enough images for it to matter.

## Forms and validation

- [ ] **Booking form keeps typed values on a server error** (e.g. the time was just taken),
      the way Add user does. React clears the form after the action today.
- [ ] **Smaller Zod in the browser** (`zod/mini`, about 3 KB instead of 10–15 KB) if the
      public booking page's size ever matters. Means rewriting `fields.ts`.
- [ ] **One table for fields and their input attributes** (`fields.ts` + `input-props.ts`).
      A typecheck already keeps them in step; merge only if they start to drift.

## Shop (after phase 2)

- [ ] **Collections** (e.g. "Mugs", "Summer sale"): `collections` + `product_collections`
      tables, an admin page, and collection pages on the storefront.
- [ ] **Product reviews and ratings** (the sample ratings were removed in phase 2).
- [ ] **Instant storefront refresh after admin edits.** Product pages refresh every 60
      seconds; the admin and shop are separate apps, so an instant refresh needs the admin
      to call a revalidate endpoint on the shop.
- [ ] **A photo per variant** (e.g. the Sage shirt's photo when Sage is picked). The
      tables support it (`product_images.variant_id`) and the storefront uses it; the
      admin editor can't set it yet.
- [ ] **Reorder photos by dragging** in the product editor (arrow buttons today).
- [ ] **Webhooks on preview deploys.** Stripe can't reach private previews, so preview
      orders stay pending. Option: Vercel's "Protection Bypass for Automation" secret in
      a test-mode webhook URL. Test locally with `stripe listen` until then.
- [ ] **New-order email to the shop owner.** Needs an email service (same as password
      reset). Stripe already emails the customer's receipt.
- [ ] **Restock on refund.** Refunds only mark the order refunded; returned items are
      added back by hand (Adjust stock).
- [ ] **Clear out old pending orders** whose `checkout.session.expired` event never
      arrived (only matters if webhooks were down).

## Blog (after phase 3)

- [ ] **Autosave and revisions.** The editor saves only when Save or Preview is clicked;
      closing the tab loses unsaved changes, and there's no history to go back to.
- [ ] **Warn before leaving with unsaved changes** in the post and product editors.
- [ ] **Tags**, if a client needs more than one category per post (one category was
      chosen for phase 3).
- [ ] **RSS feed and sitemap** for the blog (`/blog/feed.xml`, `sitemap.ts`).
- [ ] **Upload photos from inside the editor.** Photos come from the media library, so a
      new one is uploaded on the Media page first.
- [ ] **Image sizes in post bodies.** Images inserted in the editor have no width and height,
      so the page can shift as they load. Store them on media rows and add them when inserting.

## Admin accounts

- [ ] **Dates in the admin use the server's time zone** (UTC on Vercel), so order times
      show in UTC. Add the business's time zone to `client.config.ts` and use it in
      `apps/admin/src/lib/format.ts` (the scheduler has its own in `schedule.config.ts`).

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
