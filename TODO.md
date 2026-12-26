# To do

Work on the template that was noted and deliberately left for later. Not copied into
client sites. Tick items off (or delete them) as they're done.

## Next up

Nothing planned yet: pick from the list below.

## Booking

- [ ] **Reminder emails** the day before an appointment (needs a scheduled job: Vercel Cron).
- [ ] **Payments or deposits** when booking (Stripe, like the shop).
- [ ] **Text message reminders** (needs an SMS service such as Twilio).
- [ ] **Buffer time** after a service (cleanup), per service.
- [ ] **Business-wide closures** (holidays) in one place, instead of time off per person.
- [ ] **A calendar feed staff can subscribe to** (customers already get an "Add to
      calendar" .ics file in their emails and on their booking page).
- [ ] **Email the customer when a person's time off overlaps their booking.** Adding time
      off leaves existing bookings in place today; the admin has to move them.
- [ ] **Admin calendar hydration warning** goes away once the design system's plain-space
      date fix (the `plain-date-spaces` changeset) is released and installed.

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

## Forms and validation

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
- [ ] **Tags**, if a client needs more than one category per post (one category was
      chosen for phase 3).
- [ ] **A site-wide sitemap and robots.txt.** The blog has its own (`/blog/sitemap.xml`);
      the landing app could serve `/robots.txt` listing each feature's sitemap.
- [ ] **Upload photos from inside the editor.** Photos come from the media library, so a
      new one is uploaded on the Media page first.
- [ ] **Image sizes in post bodies.** Images inserted in the editor have no width and height,
      so the page can shift as they load. Store them on media rows and add them when inserting.

## Admin accounts

- [ ] **Dates in the admin use the server's time zone** (UTC on Vercel), so order times
      show in UTC. Use the business's time zone (Booking › Business settings has one; the shop and
      blog need it too, so maybe move it to a general settings table) in
      `apps/admin/src/lib/format.ts`.

- [ ] **Forgot password / password reset.** Needs an email service; until then resets go
      through you (remove the user and add them again).

- [ ] **Two-factor sign-in** for admins (Better Auth's twoFactor plugin), the strongest
      protection against stolen or reused passwords. Sign-in attempts are already limited.

- [ ] **A bot check on public forms** (Cloudflare Turnstile or Vercel BotID) on booking and
      checkout, on top of their per-IP and per-email limits and the booking form's hidden
      trap field. Needs a key or Vercel setup per client.

- [ ] **A strict Content-Security-Policy** (script-src with nonces). Today's policy blocks
      framing, `<base>` and plugins, but not inline scripts: nonces need every page rendered
      per request, which turns off static pages and caching. Worth it if a client's shop
      falls under PCI's script rules for payment pages.

- [ ] **A separate `BETTER_AUTH_SECRET` for Preview** in each client's Vercel project, so
      sessions and booking links from the preview database copy don't work on the live site.

- [ ] **Media for staff is all or nothing.** Every staff user can use the whole media
      library, including deleting images someone else uploaded (images in use can't be
      deleted). Limit deleting to admins and whoever uploaded it, if clients need that.

- [ ] **Shop staff aren't limited to their own records.** Blog authors and booking staff
      can be (by linking their login); the shop has no per-person records, so shop staff
      see every product and order. Fine for one shop manager; revisit for marketplaces.

- [ ] **Link a login to an author or staff profile from the Users page.** Today it's the
      "Admin login" field on the author or staff profile; the Users page only shows it.

## Housekeeping

- [ ] **Design system components the admin made for itself:** a `CheckboxGroup` (like
      `RadioGroup`, with hint and error; now `apps/admin/src/components/CheckboxGroup/`)
      and a label/value `DescriptionList` (the booking page's `page.module.css`).
- [ ] **More design system pieces the admin works around:**
      - An `xs` (24 px) IconButton, or an `InfoTip` molecule: `apps/admin/src/components/InfoTip`
        shrinks a `sm` IconButton with its own CSS, which only wins because the DS styles
        are in a cascade layer.
      - A selectable media tile (Media with a pressed state and focus ring): `Media` takes
        its parent's width, so inside a button it collapses to nothing unless the button is
        given a width, as `PhotoPicker` does.
      - Tooltip rendered into `document.body` (a portal), so it inherits nothing from where
        it's placed and its text doesn't join a table header's accessible name while open.
      - Tooltip "warm-up": instant hover tooltips flash along a row of icon buttons. A
        short delay on the first one, then instant while moving between them, avoids both.
- [ ] **`EditorLayout` (`apps/admin/src/components/EditorLayout`) → `contained={false}`**
      once the design system's `sidebar-layout-contained` changeset is released: pass it
      to `SidebarLayout` and delete the CSS override.
- [ ] **Export `dateFormatter` from the design system** and build `packages/booking/src/format.ts`
      and `apps/admin/src/lib/format.ts` on it, so all dates share its locale and plain spaces.
- [ ] **One hook for full-page admin forms** (validate, save, toast, error alert): the
      product, post, staff, settings and new-booking forms each write it out.
- [ ] **`listUsers` lives in `db`**; it may belong in `auth`, next to `createUserWithPassword`.

- [ ] **Brand plumbing after the design system's brand changes settle.** These read the
      design system's brands their own way: the brand list in `scripts/create-client.mts`
      and `scripts/check-client.mts` (reads `dist/brands`), the brand check in
      `packages/site-kit/src/client.ts`, and `brandFonts` in `packages/site-kit/src/fonts.ts`.
      Switch them to whatever the design system exports for this, if it does.
- [ ] **Blog author pages** use `?page=` for pagination; move to path segments like the
      main post list if it matters for SEO.
- [ ] **Per-app Turborepo env lists**, so changing one app's variable doesn't rebuild the
      others. Worth it only if builds get slow.
