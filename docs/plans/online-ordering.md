# Plan: Online ordering (pickup), built on Square

A new feature for coffee shops, bakeries and counter-service restaurants: customers order
from the menu on their phone and pick up. Staff see a live order queue in the admin. The business picks
how customers pay: online when ordering, at pickup, or the customer's choice.

**Ordering runs on Square, with no Stripe.** The business uses Square for its till. Our site
reads the menu from Square's catalog, takes online payments with Square, and sends every order
into Square with the Orders API. Orders then show on the Square till (Order Manager) and the
Square kitchen screen (KDS), and count in Square's reports beside counter sales. The shop
feature stays on Stripe and is unaffected.

It is a fourth feature next to shop, blog and scheduling, and works without the shop. A client
can have `features: ['ordering']` alone, but **ordering needs a Square account and a Square
Terminal** (Square's card reader device) at the counter, which takes payment for pay-at-pickup orders.

**Why not just Square Online?** Square's own ordering site already does pickup. What we add: the ordering
page lives on the client's own site with its design, accessibility comes first (Square Online's
pages are Square's to fix, not ours), and we have controls Square Online lacks (automatic pacing and
pausing, running late, the status page). Tell clients this when pitching it.

## Decisions to confirm

These are my recommendations. Each one changes the schema or the flow, so settle them before phase 1.

| Question | Recommendation |
| --- | --- |
| Payment modes | `online` (pay to order), `pickup` (pay at counter), **plus** `choice` (customer picks). Pay at pickup is charged on the shop's **Square Terminal** (see [Paying at pickup](#phase-3-paying-at-pickup-cancelling-and-refunds)). |
| How to pay online | **Square's Web Payments SDK**: Square's card field, Apple Pay, Google Pay and Cash App Pay, **on our checkout page**. Our server creates the order, then the payment against it (`CreatePayment` with `order_id`). Square documents this pattern as the way to make an API order appear on the till. Card data stays in Square's field (PCI SAQ A). **Before relying on it, test the card field with screen readers in phase 0.** If it fails, use Square's hosted payment links (`CreatePaymentLink`), with an unconfirmed pickup setup. |
| Menu | **From Square's catalog**, synced into our database. Square's item and modifier reports only work when orders use catalog ids. Names, prices, modifiers and sold out are edited in Square. Our admin adds only what Square lacks (allergens, photo, time-of-day windows…). |
| Tax | **Square's tax setup**, through `CalculateOrder`, so online totals match the till to the cent. |
| Hours and time zone | **Hours from the Square location** (`business_hours`), so they're set in one place. The time zone is `timeZone` in `client.config.ts` (the whole site uses it); `npm run check` warns if the Square location's differs. Holiday closures stay ours, because the location's regular hours don't cover them. |
| Tips | Optional, set by the business (preset percentages plus a custom amount), as `tip_money` on online payments. At the counter, the tip goes through the Square reader. |
| When customers can pick up | **Today only, ASAP or a time slot**, within opening hours and after the prep time. Ordering ahead for another day goes in TODO. |
| Locations | **One Square location** (`SQUARE_LOCATION_ID`). Several locations go in TODO. |
| Telling customers the order is ready | A **live status page** (a signed link) and email. When staff mark the order ready on Square's screens, our status page follows. Text messages need Twilio, which is already a TODO for booking. |

## Pacing and pausing orders

Busy shops slow orders down in three ways, from fully automatic to manual. Staff must be able
to stop online orders in one or two taps from wherever they are in the admin, and orders must
start again without anyone having to remember. These follow what Toast, Square, DoorDash, ChowNow
and Owner do.

| Control | Who sets it | What customers see |
| --- | --- | --- |
| **Pacing** (automatic) | The business, once, in Settings: "Most 8 items per 15 minutes" | Nothing special, only a later pickup time: "Pickup in about 25 min" |
| **Busy** (+10 / +20 / +30 min, for 30 / 60 min) | Staff, on the board | The same: a later pickup time, never the word "busy" |
| **Pause** (15 / 30 / 60 min, rest of today, until turned back on) | Staff, or **automatically** (below) | Ordering closed, menu still visible: "Online ordering is paused. Back at 2:30 pm" (plus an optional message, e.g. "Come in and order at the counter!") |

Customers are only told the time they can expect, as Toast does. "Busy" puts people off without
telling them anything useful, so the word is only shown to staff.

### Pacing

- Setting: `pace_items_per_slot` (empty = off). It counts **items**, not orders: one office order of
  six drinks is more work than three single lattes (Owner caps items; Toast and ChowNow cap orders).
  Slots are 15 minutes.
- When the earliest slot is full, the ASAP time moves to the next slot with room, as Toast and
  Owner do. Customers are never turned away for pacing alone.
- A large order still goes through. It fills its own slot and uses up room in the next ones, so the orders after it are quoted later.
- Scheduled times work the same way: full slots aren't offered in the pickup-time select. They are
  left out, not shown disabled, because a disabled `<option>` is skipped or read inconsistently by screen readers.
- `quotePickup(now, itemCount)` in `packages/ordering` combines prep time, busy minutes and pacing, and returns
  the earliest time. The banner, `pickupSlots` and `placeOrder` all use it, so the quote shown
  and the time saved always agree. `placeOrder` runs it again in a **short** transaction with a lock on the
  settings row, and saves the order there, so two orders placed at the same moment can't both take the
  last room in a slot. Calls to Square happen **after** that transaction commits, never while the lock is
  held. The saved order (`pending_payment`) keeps its room in the slot until it's paid or abandoned.

### Busy

- Staff choose how much time to add and for how long. While it is on, the control shows the time left
  ("Busy · +15 min · 23 min left") with **Extend** (+15 min more of busy) and **End now**
  buttons, as Square does.
- Busy adds to pacing; it doesn't replace it. With pacing off, it's the only way to slow orders down.

### Pause

- "Rest of today" ends at closing time, so it can't keep the shop closed the next morning by
  mistake. "Until I turn it back on" carries over to the next day, and the admin home shows
  a warning as long as it lasts.

### Automatic pause when new orders aren't being started (optional)

Inspired by DoorDash, which pauses stores whose wait times run long. It protects against the board tablet being off or
nobody watching it while pay-at-pickup orders pile up.

- **Business settings**, admins only, **off by default**: "Pause online orders when an order has
  waited for more than [10] minutes without being started" and "for [20] minutes". Fields:
  `auto_pause_enabled`, `auto_pause_after_minutes`, `auto_pause_minutes`.
- "Waited" is counted from when the order should have been started, not from when it was placed: ASAP orders
  from placement, scheduled orders from their start time (pickup time minus prep time). A 2:30 pm order
  placed at 9 am doesn't trip it.
- No scheduled job: the check runs inside `getOrderingStatus`, which every menu load, checkout
  and board refresh already calls. If an order is overdue and nothing is paused already, it writes
  the pause (`paused_by: null`, `reason: 'auto'`) and logs it.
- When it trips: the board shows "Paused automatically: order #1042 wasn't started within 10 minutes",
  announced in a live region and with the chime if it's on. `notify_email` gets an email (sent with `after()`)
  so an owner who isn't there finds out. Resuming works like any pause. Starting the overdue order
  doesn't resume on its own, because a person should decide the shop is back on top of it.
- Customers see the normal pause message. Orders already placed are unaffected.

### Running late on one order

- Each ticket has "Running late" with +5 / +10 / +15 min (Square lets staff delay single orders). This sets
  `orders.delay_minutes` and the new `ready_by` time.
- The customer's status page announces it in its live region: "Running a few minutes late. Now ready
  about 2:45 pm". If the customer gave an email, they get a short email as well (one per order, so
  repeated delays don't flood them).
- The ticket shows the new time and "Delayed +10 min" in text. The "Late" label (past the ready time)
  uses the new time.

### How it is stored

- Settings stores times, not a true/false flag: `paused_at`, `resume_at` (null = until
  turned back on), `paused_by`, `pause_reason` (`manual | auto`), `pause_message`,
  `busy_extra_minutes`, `busy_until`. `getOrderingStatus(now)` compares them to the current time,
  so **a pause or busy period ends at its time without any scheduled job**.
- `placeOrder` re-checks the status at submit time, in the short transaction that saves the order. A customer who
  was already at checkout when the pause began gets a clear message, and their cart is kept for later.
  Orders already placed are unaffected: they stay on the board.
- Payment is taken inside `placeOrder`, after the status check, so a customer can't pay for an order
  that is then turned away. If a payment was already approved by the time the pause began, the order
  goes ahead and the board flags it "Placed before pause".
- The pause, busy and running-late actions call `requireArea('ordering')`, so any staff member with the area can use
  them, not only admins. The pacing and automatic-pause settings use `requireAdmin`. Pause, busy and resume
  events (`ordering.status_log`: who or "automatic", when, how long) are listed under Settings, so the owner
  can see how often the shop was paused and why.

### Where the control appears (`OrderingControl`)

- At the top of the order board, on the Ordering overview, and as a status card on the admin home
  ("Online ordering: Open · pickup in 8 min · Pause"). On phones it is the first thing in the board's
  header, not hidden in a menu.
- One button: **"Pause orders"** opens a small menu (15 min / 30 min / 1 hour / Rest of today /
  Until I turn it back on / Add time (busy)…). Pausing has no "Are you sure?" step: it is easily
  undone, and a toast offers **Undo**. While paused, the control changes to a large **"Resume orders"**
  button showing the state in text ("Paused until 2:30 pm by Sam", "Paused automatically at 8:12 am").
  While busy, it shows the time left with Extend and End now.
- Accessibility: the state, current pickup quote and time left are text in a `role="status"`
  region, not just a colour or a switch. The countdown updates once a minute and only the changes
  are announced, never each tick. Every choice is a real button reachable by keyboard. Undo is
  also available without the toast (the Resume button), because a toast can disappear before a
  screen reader user reaches it.

**With Square:** pausing and pacing are ours. Square's own Busy mode and pause only affect Square
Online. Pacing counts our online orders only; walk-in queues aren't visible to it. Counting Square's
open orders too is in "later".

**Turning ordering off for longer** (renovation, the off-season) uses the same pause with "until
turned back on", or closures under Settings for known dates. Removing the feature entirely is
a change to `client.config.ts`, which we make, not the business.

## Names and where things go

| Thing | Value |
| --- | --- |
| Feature key | `ordering` (in `packages/site-kit/src/features.ts`) |
| Label / path | "Order online" / `/order` |
| App | `apps/ordering` (dev port 3005, `basePath: '/order'`), a new service and rewrite in `vercel.json` |
| Server packages | `packages/ordering` (`.`, `./schema`, `./config`) and `packages/square` (API client, webhooks, catalog sync). Both are added to `FEATURE_PACKAGES` in `scripts/create-client.mts`, so they're removed with the feature |
| DB schema | Postgres schema `ordering` in `packages/db/src/schema/ordering.ts` |
| Admin section | `apps/admin/src/app/(dashboard)/ordering/`, protected by `requireArea('ordering')`. Settings use `requireAdmin` |
| Env | `SQUARE_APPLICATION_ID` (public, for the Web Payments SDK and OAuth), `SQUARE_APPLICATION_SECRET`, `SQUARE_TOKEN_KEY` (encrypts the stored tokens), `SQUARE_LOCATION_ID`, `SQUARE_WEBHOOK_SIGNATURE_KEY`, `SQUARE_WEBHOOK_URL`, `CRON_SECRET`, `SQUARE_ENVIRONMENT` (`sandbox` locally and on preview, `production` live, so the preview database never writes to the real till) |
| Terminal | `ordering.settings.terminal_device_id`, set by pairing in Settings (below) |
| Webhook | `apps/ordering/src/app/api/square/webhook/route.ts`, subscribed to `catalog.version.updated`, `payment.updated`, `order.updated`, `order.fulfillment.updated`, `refund.updated`, `location.updated`, `inventory.count.updated`, `terminal.checkout.updated`, `device.code.paired`, `oauth.authorization.revoked` |

Every place that switches on the feature list needs `ordering` added: landing links and proxy,
admin nav, `check-client.mts` (also checks the Square vars), `create-client.mts`,
`feature:ordering` markers in README/CLAUDE.md/.env.example, `docs/new-client.md` (Square app and
webhook setup), and the `/new-client` skill.

**Connecting to Square:** OAuth with only the scopes ordering needs, not a personal access token
(see [Security](#security)). Square tokens expire after 30 days, so they're refreshed nightly.

## Phase 0: groundwork and a Square sandbox check

### Shared code

Ordering must not import `@site-templates/shop` or `@site-templates/booking`, because a client may have neither.
This moves code without changing behaviour.

1. **Money helpers to `packages/shared`**: `fromCents` / `formatMoney` from `shop/src/money.ts`
   (the shop re-imports them). Square's amounts are also whole cents (`{ amount, currency }`).
2. **Currency and time zone in `client.config.ts`** (`currency: 'USD'`, `timeZone:
   'America/Denver'`), set by create-client and checked by `npm run check`. The shop, booking's prices,
   admin dates and ordering read them. Phase 1's check also warns if the Square location's currency or
   time zone is different.
3. **Time helpers to `packages/shared/src/time`**: `zonedIso`, `todayIn`, `dateIn`,
   `wallClock`, `dayBounds`, `toMinutes`/`fromMinutes`, `addDays`, `weekday` from
   `booking/src/time.ts`. Booking re-imports them. Ordering uses them for hours and pickup slots.
4. **Admin dates in the business's time zone** (an existing TODO): `apps/admin/src/lib/format.ts` uses
   the client config's `timeZone`.
5. **Security headers** (done in phase 2, with checkout): the ordering app allows Square's Web Payments
   SDK scripts and frames (Square requires a proper CSP and HTTPS for the SDK), and checkout gets the strict
   nonce-based policy (see [Security](#security)).
6. **Expiring signed links**: `signExpiringToken` / `readExpiringToken` in `packages/auth/src/secret.ts`
   (the blog preview's hand-built version, made shared), for status links.

### Sandbox check (before phase 1)

Several things this plan relies on come from Square's developer forums, not its documentation. Check each in
a Square sandbox and on a real Square POS or KDS in sandbox mode, and write down what happens:

- [ ] An API order with a `PICKUP` fulfillment, paid with `CreatePayment` + `order_id`, **shows in
      Order Manager and on KDS**. Also check which fulfillment state it needs; one forum report saw a paid
      `PROPOSED` pickup order missing from search.
- [ ] An **unpaid** API order really doesn't show on the till (the forums say so).
- [ ] `order.fulfillment.updated` fires when staff mark an order ready or complete on POS and on KDS (the webhook is beta).
- [ ] `tip_money` on `CreatePayment` shows as a tip in Square's reports.
- [ ] The **Terminal API** can take payment for an existing API order on a paired Square Terminal
      (`CreateTerminalCheckout` with `order_id`), with a tip prompt on the Terminal, and the order then
      shows in Order Manager and on KDS.
- [ ] The Web Payments SDK card field works with **VoiceOver on iOS Safari, TalkBack on Android Chrome**, the keyboard alone,
      and 200% zoom; errors are announced; and its styling can follow the DS tokens.
      If it fails, switch to Square's hosted payment links and check that their orders can be pickup orders.
- [ ] Apple Pay with the Web Payments SDK on a client domain (needs domain verification: a
      `/.well-known/apple-developer-merchantid-domain-association` file, which **the landing app** serves
      because it owns the root path).
- [ ] OAuth with only the scopes in [Security](#security) is enough for every call in this plan
      (catalog, inventory, orders, payments, refunds, Terminal checkouts, device codes).
- [ ] Sold out set on the till shows up in the catalog (item variation `location_overrides`) and
      triggers `catalog.version.updated`.

### `packages/square`

- Square's official Node SDK, created from env like `getStripe()` is in the shop. Every write uses an
  idempotency key made from our own ids.
- `verifySquareWebhook(body, signature)`: HMAC-SHA256 of `SQUARE_WEBHOOK_URL` plus the raw body,
  with the signature key, compared in constant time. Events are handled once (`ordering.square_events`, like
  the shop's `stripe_events`), and the object is re-fetched from Square before acting (see [Security](#security)).
- OAuth connect and refresh, with the tokens stored encrypted in `ordering.square_connection`.
- Local webhooks: Square has no `stripe listen` equivalent, so use a tunnel (cloudflared) to the
  local site. The board's refresh also re-reads open orders from Square, so a missed event
  is noticed within seconds anyway.
- Preview deploys: same issue as the Stripe preview-webhook TODO (Vercel protection blocks
  Square's webhook calls). Use the protection-bypass secret in the sandbox webhook URL.

## Phase 1: menu sync, settings and the public menu

### Schema (`ordering.*`, cents and timestamptz as in the shop)

Synced from Square (Square's fields are read-only on our side):
- `categories`: `square_id`, name, position.
- `items`: `square_id`, `square_version`, category, name, slug, description, Square's image,
  `sold_out`, `archived` (items deleted in Square are archived here, never deleted, so past
  orders keep their lines). **Our own fields** on the same row: photo override (media library), allergens
  (fixed list of the 9 main US allergens), dietary tags, `visible_online` (e.g. hide bottled drinks),
  `available_from` / `available_until` time of day (breakfast until 11), `allow_notes`.
- `variations`: `square_id`, item, name ("Small", "Large"), price, `sold_out`. An item with
  several variations shows them as a required "Size" choice.
- `modifier_groups`: `square_id` (Square modifier list), name, `min_select`, `max_select`.
- `modifiers`: `square_id`, group, name, price, `sold_out`, `is_default`.
- `item_modifier_groups`: item ↔ group, with Square's per-item overrides (min/max, hidden).
- `location`: the Square location's name, address, phone, time zone, currency and `business_hours`
  (synced on `location.updated`).

Ours alone:
- `closures`: date range plus reason (holidays). Shown to customers.
- `status_log`: pause, busy and resume events (who or "automatic", when, until when).
- `settings` (single row): pause and pacing fields (`paused_at`, `resume_at`, `paused_by`,
  `pause_reason`, `pause_message`; `busy_extra_minutes`, `busy_until`; `pace_items_per_slot`;
  `auto_pause_enabled`, `auto_pause_after_minutes`, `auto_pause_minutes`; see
  [Pacing and pausing orders](#pacing-and-pausing-orders)), `payment_mode`
  (`online | pickup | choice`), `prep_minutes`, `slot_minutes`, `last_order_minutes` (stop taking
  orders this long before closing, default 15), `tip_percents int[]`
  (empty = no tips), `pickup_instructions`, `max_unpaid_total` (cap on pay-at-pickup
  orders), `allow_notes` (business-wide default), `notify_email`, `last_catalog_sync`,
  `terminal_device_id` (phase 3).

### Catalog sync (`packages/square`)

- `catalog.version.updated` → `SearchCatalogObjects` changed since `last_catalog_sync`
  (items, variations, modifier lists, modifiers, categories, images, taxes). Upserted in one
  transaction, skipping any object whose `square_version` isn't newer.
- **Sync now** button (admins) and a nightly full sync (Vercel Cron) to catch anything missed. Square
  write-ups mention timing issues when reading the catalog right after a change, so the webhook handler waits a few
  seconds and reads again if the version it got is older than the event's.
- Only items Square marks as available for online ordering at our location are shown, plus our `visible_online` switch.
- Variations with **variable pricing** (price set at the till) are never offered online.
- Items whose stock Square tracks (counted pastries): `inventory.count.updated` keeps a `stock` count,
  and an item at 0 shows as sold out. `priceOrder` also checks the count, and Square's own count is the final word.
- Modifier lists that allow a quantity ("Extra shot ×3") keep Square's limit as `max_quantity` on the modifier.

### Package (`packages/ordering`)

- `getMenu()`: categories with items, variations and modifiers. Sold-out items are shown and
  marked "Sold out" rather than hidden, so regulars aren't left wondering where their drink went. Items
  outside their time window show "Available 7–11 am" and can't be added.
- `getOrderingStatus(now)`: open / busy / paused / closed (Square location hours plus our
  closures), with the next opening or resume time and the current pickup quote (from
  `quotePickup`). Also runs the automatic-pause check (phase 2).
- `pauseOrdering`, `resumeOrdering`, `setBusy`, `extendBusy`, `endBusy`.
- `quotePickup(now, itemCount)` and `pickupSlots(now, itemCount)`: ASAP plus the remaining slots today.
  Pacing is applied from phase 2, once there are orders to count.
- `./schema`: Zod form schemas built from `shared/validation`, as the other packages do.

### Admin

- **Ordering › Menu**: the synced menu as Square has it, with "Edit in Square" links and a
  "Last synced 2 min ago · Sync now" line. Each item opens **our details** only: photo,
  allergens, dietary tags, time window, notes on or off, shown online. A notice explains that
  names, prices, modifiers and sold out are changed in Square.
- **Ordering › Settings** (admins): payment mode, tips, prep time, closures, notifications,
  pacing (items per 15 minutes), the optional automatic pause (off by default), the pickup
  instructions, a downloadable QR code to `/order`, and (phase 3) Square Terminal pairing. Hours, tax and the address show as
  read-only from Square.
- **`OrderingControl`** (see [Pacing and pausing orders](#pacing-and-pausing-orders)) built in this
  phase, on the Ordering overview and the admin home, so pausing works before the order board exists.

### Public app (read-only in this phase)

- `/order`: name, status banner ("Open until 6 pm · pickup in about 8 min" /
  "Online ordering is paused. Back at 2:30 pm" / "Closed, opens 7 am tomorrow"),
  category jump nav, items, and "Prefer to order by phone? (303) 555-0100" from the Square location
  (an accessibility fallback, not a substitute).
- The menu page is rendered on the server and revalidated when a sync changes something
  (`revalidatePath` from the webhook, in the same app, so no cross-app refresh problem). The banner is rendered
  per request. Placing an order always re-prices through Square.

## Phase 2: placing orders, paying online, and the staff board

Paying online comes first because it is Square's main path. A paid API order appears on the till by
itself, while unpaid ones don't (phase 3).

### Schema

- `orders`: number (identity from 1001, also sent to Square as `reference_id` and shown on
  the ticket), `square_order_id`, `square_payment_id`, customer name, phone, email,
  `pickup_at` (null = ASAP), `asap`, `notes`, `status` (`pending_payment | new |
  in_progress | ready | picked_up | cancelled`), `payment_method` (`online | pickup`),
  `payment_status` (`unpaid | pending | paid | partly_refunded | refunded | failed`), subtotal, tax, tip, total
  (all as Square calculated them), `ready_by` (the quoted time, moved by "Running late"),
  `delay_minutes`, `item_count` (for pacing), `square_sync_status` (`ok | pending | failed`),
  `needs_attention`, `ready_at`, `picked_up_at`, timestamps.
- `order_lines`: snapshot of item and variation name, Square catalog ids, unit price, quantity,
  line total, `modifiers jsonb` (`[{ group, name, squareId, price }]`), and the line note.
- `square_events`: events already handled.

### Package

- `priceOrder(lines)`: checks our rules first (min/max per group, sold out, time windows, visible online),
  then **`CalculateOrder`** with catalog ids for Square's exact totals and tax. Returns `changes[]`
  messages like the shop's `priceCart` ("Oat milk is sold out and was removed").
- `placeOrder(input)` for online payment, all with idempotency keys from our order id:
  1. In one short transaction: re-check the status, re-run `quotePickup` (with the pacing lock), and save
     our order (`pending_payment`). Nothing below runs inside that transaction.
  2. `CreateOrder` in Square: catalog line items with modifiers and notes, a `PICKUP` fulfillment
     (`pickup_at` = `ready_by`, or `schedule_type: ASAP` with the prep time; recipient name, phone in
     E.164 form, and email), our order number as `reference_id`. Unpaid, so it isn't on the till yet. If
     Square's total differs from the one the customer saw (a price changed in between), stop and show the
     change before taking payment.
  3. `verifyBuyer` in the browser, then `CreatePayment` (key: order id + attempt number) with the browser's payment token as `source_id`, `order_id`, `amount_money`,
     `tip_money`, `buyer_email_address`, and `reference_id`. Once it's approved, the order is **paid and appears
     on Square POS and KDS**. Our order becomes `new` / `paid`, the emails are sent, and the customer goes to
     the status page.
  4. Payment declined: the customer stays on checkout with Square's message, and the Square order stays open
     so retrying uses it. Abandoned unpaid orders are cancelled in Square after 30 minutes (on the next
     board refresh, or by the nightly job).
  5. If step 3 times out: retry the same attempt with the **same** key, then let `payment.updated` decide.
     The status page says "Confirming your payment…" until it does. A timed-out attempt is never retried
     with a new key, so the customer can't be charged twice.
  6. **Square unavailable** (errors or timeouts on steps 2–3 for several orders in a row): checkout
     shows "Online ordering isn't available right now. Please order at the counter" and the
     admin home says why. The menu still renders from our database. It recovers by itself on the next successful call.
- Staff: `listBoard()`, `advanceOrder(id, to)`, `delayOrder(id, minutes)`,
  `cancelOrder(id, reason)` (phase 3 adds refunds).
- **Two-way status with Square**: our board's changes go to Square (`UpdateOrder`, fulfillment state
  `RESERVED` → `PREPARED` → `COMPLETED`). Changes made on Square's POS or KDS come back through
  `order.fulfillment.updated`. That webhook is beta, so the board refresh also reads open
  orders from Square. **Baristas can work from Square KDS alone**; our board stays for pausing, pacing,
  running late and pay-at-pickup orders.
- Status links: `signExpiringToken('ordering-status', orderId, 2 days)` from `packages/auth/src/secret.ts`.

### Abuse and safety

- `hitLimit` per IP and per phone/email on `placeOrder`, plus booking's hidden trap field.
- Most lines per order and most of one line (in config).
- Server actions validate with the shared `./schema`. The board actions call `requireArea('ordering')`.
- Card testing, buyer verification, the decline breaker and the required bot check: see [Security](#security).

### Public app

- **Item sheet**: tapping an item opens a Dialog with its size, modifier groups, quantity, an
  optional note (when allowed), and an "Add to order · $5.25" button that shows the running price.
- **Order bar**: a sticky bar at the bottom, "View order · 3 items · $14.50", shown once the cart has items.
- **`/order/checkout`**: lines (edit or remove), pickup time, name / phone / email, tip,
  Square's totals, then **Square's payment form** (Apple Pay / Google Pay / Cash App Pay buttons first
  on phones, then the card field) and "Pay $14.50 and place order".
- **`/order/status/[token]`**: order number, name, pickup time, items, payment status, progress
  (Received → Being made → Ready) and the ready-by time. Checks for updates every 20 s and
  announces changes, including a new time from "Running late". Pickup instructions are shown here.
- Cart: localStorage, like the shop's `CartProvider`, under its own key. A line is identified by
  variation plus its chosen modifiers, so two differently made lattes stay separate lines.

### Admin board (Ordering › Orders)

- Three columns on wide screens (New / In progress / Ready) and Tabs with counts on phones.
  **Scheduled orders** sit in a collapsed "Upcoming" list until their start time (pickup time minus prep time),
  then move to New and are announced. Otherwise a 2:30 order placed at 9 am clutters New all morning.
  (Square's KDS has its own timing for scheduled orders.)
- Each ticket shows the number, name, ready-by time (with "Delayed +10 min" when moved), how long
  ago it was placed, lines with modifiers and notes, Paid / Pay at pickup, and "Not on Square
  yet" (in text) if sending it to Square failed. It has **one main button** for the next step ("Start",
  "Ready", "Picked up"), with Running late (+5 / +10 / +15) and Cancel in a menu.
- Updates: `router.refresh()` every 10 s while the tab is visible (no websockets needed
  on Vercel). New orders are announced in a live region. An optional chime can be switched on
  (browsers need a tap before playing sound). An optional "Keep screen on" uses the Wake Lock API for counter tablets.
- Header controls: the **`OrderingControl`** (pause / busy with time left, Extend, End now /
  resume), always at the top of the board, and the current pickup quote.
- Pacing and the automatic pause are built in this phase (see
  [Pacing and pausing orders](#pacing-and-pausing-orders)): both need orders to count.
- **Ordering › History**: a paged, searchable Table, with the order detail page and a link to the
  order in the Square dashboard.

### Email (`packages/email`)

- To the customer: "We got your order #1042" with the status link and the pickup details.
  Optionally "Your order is ready". "Running a little late" (at most once per order). All sent with `after()`.
  Square's own receipt email is also sent if the business has turned it on.
- To `notify_email`: new order (optional; the board and Square are the main channels), the automatic pause,
  and orders that couldn't be sent to Square.

## Phase 3: paying at pickup, cancelling and refunds

### Paying at pickup

Square doesn't show unpaid API orders on the till, and has no API to put one there as an open
ticket. So a pay-at-pickup order lives **on our board** until it's paid on the shop's
Square Terminal (every client has one):

- **Pairing (once, in Settings, admins):** "Connect Square Terminal" creates a device code
  (`CreateDeviceCode`, product type `TERMINAL_API`) and shows it in large text. Staff sign in to the
  Terminal with that code, `device.code.paired` arrives, and the device id is saved. Settings
  then shows "Terminal connected", with "Replace Terminal" for a new device. `npm run check` and the
  admin home warn if pay at pickup is on but no Terminal is paired.
- **Card:** "Take payment" on the ticket starts a **Terminal API** checkout
  (`CreateTerminalCheckout` with the Square `order_id`) on the paired Terminal. The customer taps their card (with a tip on the Terminal), the
  order is paid in Square, it appears on the till and in reports, and `terminal.checkout.updated` marks it paid on our side.
- **Cash**: "Paid in cash" records a `CASH` payment on the Square order.
- While the checkout is on the Terminal, the ticket shows "Waiting for card on Terminal" with
  **Cancel on Terminal** (`CancelTerminalCheckout`). Declined, cancelled or timed out, it shows the
  reason in text and "Take payment" again.
- Terminal offline or busy with another sale: the error is shown on the ticket in text, with
  "Paid in cash" still available.
- Unpaid orders don't reach Square's KDS, so baristas see them only on our board. The board marks them
  "Pay at pickup" in text, and Settings explains this before the mode is turned on.
- `max_unpaid_total` (for example $60): larger orders must pay online. Pay-at-pickup orders
  cost nothing to place, so the phase 2 limits matter even more here.
- Picked up but never paid (a no-show, or the customer walked off): "Cancel, not collected" cancels the
  Square order and counts as a no-show (see [Security](#security): repeat no-shows must pay online).

### `choice` mode

- A RadioGroup "Pay now / Pay at pickup" on checkout. Pay at pickup is hidden when the total is over
  `max_unpaid_total` or when ordering is busy, with the reason shown in text.

### Cancel and refund

- **Cancel and refund** from the board for paid orders: `RefundPayment` (idempotency key from the order id)
  and the Square order is cancelled. Coffee shops cancel when something runs out, so making staff go into the Square
  dashboard to refund is too slow. `refund.updated` confirms it, and the status page tells the customer.
- Refunds made on the Square till or dashboard (including partial ones) come back through `refund.updated`
  and show on our order, as `partly_refunded` when they don't cover the total.
- Who can refund, and the log of money actions: see [Security](#security).
- Cancelling an unpaid order just cancels the Square order.
- Customers can't cancel online: the status page and email give the shop's phone number. Drinks are usually
  started within minutes, so the shop should decide.

## Phase 4: accessibility checks and polish

- Add **Playwright + `@axe-core/playwright`** (the repo has no browser tests yet), starting
  with ordering: menu → item sheet → checkout → status, and the admin board. Run at a 375 px
  viewport and on desktop, and include a customised drink built with the keyboard alone (the Domino's case).
  Square's sandbox test card numbers cover payment.
- Unit tests (node:test, like `packages/booking`) for `quotePickup` and pacing (including DST days and the
  last-order cutoff), the automatic-pause check, the status rules (forward only), webhook signature checks,
  and tip limits.
- Manual pass using the checklist below. Fix what it finds, in the DS when the problem is in a shared
  component. Problems inside Square's payment field get reported to Square, with a written workaround.
- Seed data: a script (refuses production) that fills a **Square sandbox** catalog with a café menu (shared Milk / Syrup
  modifier lists, Small / Large variations), then syncs it.
- `docs/new-client.md`: creating the Square app, the token and location id, the webhook subscription,
  Apple Pay domain verification, and turning on online ordering for catalog items.

## Security

Ordering takes money and puts work on the counter, so a weakness here costs the business real money or
wasted drinks. Each point below names its threat.

### Square credentials

- **Least access.** A Square personal access token can do everything on the seller's account
  (refunds, payouts, customers, staff). **Use OAuth with only the scopes ordering needs**, even though we
  set each business up ourselves: `ITEMS_READ`, `INVENTORY_READ`, `ORDERS_READ`, `ORDERS_WRITE`,
  `PAYMENTS_READ`, `PAYMENTS_WRITE`, `MERCHANT_PROFILE_READ`, `DEVICE_CREDENTIAL_MANAGEMENT`.
  We run one OAuth app. Each business authorises it once from Ordering › Settings (admins), and the refresh token
  is stored **encrypted** (AES-GCM, key from `SQUARE_TOKEN_KEY` in env) in `ordering.square_connection`.
  Square access tokens expire after 30 days, so the nightly job refreshes them, and the admin home warns
  when a refresh fails or the business revokes access.
- `SQUARE_APPLICATION_ID` is public (the browser needs it). Everything else is server-only, marked
  **Sensitive** in Vercel, and production values are set only for Production.
- `npm run check` refuses a production token with `SQUARE_ENVIRONMENT=sandbox` and the other way round,
  and the seed script refuses to run against production.

### Webhooks

- Verify every call: HMAC-SHA256 over **the configured notification URL** (`SQUARE_WEBHOOK_URL`
  in env, never built from the request's Host header, which is wrong behind Vercel's rewrites)
  plus the raw body. Compare in constant time. Reject before parsing the JSON.
- **Don't trust the event's copy of the data.** Use the event only as a signal, then fetch the object from Square
  (`RetrievePayment`, `RetrieveOrder`, `GetTerminalCheckout`…) and check its `location_id` is ours and
  its `reference_id` / `order_id` matches one of our orders. A replayed or misrouted event can't then change
  anything it shouldn't.
- Each event id is handled once (`square_events`). Status changes only move forward
  (`paid` never goes back to `pending`), so events arriving out of order are harmless.
- `device.code.paired` is accepted only for the device code we created and still have pending
  (stored with an expiry), so no other pairing can take over the Terminal setting.

### Taking payment

- **Amounts never come from the browser.** Square calculates the order total. `CreatePayment` sends
  that total (Square rejects payments that don't match the order). The only number the customer picks is
  the tip, which is checked on the server: whole cents, at least 0, at most the greater of 50% of the subtotal or $20.
- **Idempotency keys:** each payment *attempt* gets its own key (`order id` + attempt number),
  because reusing a key after a decline would just return the same decline. A retry of the **same** attempt after
  a timeout reuses its key, so a customer is never charged twice.
- **Buyer verification:** call the Web Payments SDK's `verifyBuyer` (3-D Secure when the bank asks for it)
  before `CreatePayment`. It moves liability for fraudulent card payments and stops some stolen-card use.
- **Card testing** (bots trying stolen card numbers through our form, which costs the business fees and can
  get the Square account frozen):
  - Per-IP, per-email and per-phone limits on payment attempts (`hitLimit`), counting **declines** separately
    with a tighter limit.
  - A **site-wide decline breaker**: more than N declines in 10 minutes turns on the bot check for everyone
    and emails `notify_email`.
  - The bot check is **required for ordering**, not optional: **Vercel BotID** (never shows a puzzle,
    so nothing for screen reader users to solve; Cloudflare Turnstile in managed mode for sites not on Vercel), invisible
    until the breaker trips or the rate limits get close.
- **PCI:** card details only ever go into Square's field (SAQ A). Under PCI DSS 4.0.1, SAQ A
  merchants must confirm their payment page isn't open to script attacks. So the **checkout page gets a strict
  Content-Security-Policy with nonces** (it's rendered per request anyway): `script-src` limited to our nonce
  and Square's SDK hosts, `frame-src` / `connect-src` to Square's. This is the strict-CSP TODO, done for this page.
  (Check the current SAQ A wording when building.)

### Pay-at-pickup abuse (orders that cost nothing to place)

- One **open unpaid order per phone, per email and per IP** at a time. More unpaid orders wait until the first
  is collected or cancelled.
- `max_unpaid_total`, and the line and quantity limits.
- **No-shows:** "Cancel, not collected" counts against the phone number and email. After N no-shows (Settings,
  default 2), that phone or email has to pay online. Admins can clear it. Stored as a hash of the
  normalised phone or email, so the list of no-shows doesn't keep anyone's details.
- The confirmation email goes to whatever address was typed, so someone could use it to send our emails to other people.
  The per-email limit and fixed email wording (no customer text in the subject; names
  escaped) keep it useless for spam.

### Customer data and the status link

- The status token carries the order id **and an expiry** (`signToken` has no expiry of its own today:
  add an `exp` to the payload and check it in `readToken`). The link stays valid for 2 days.
- The status page shows only the first name, items, times and status: no phone, email or full name,
  because links get forwarded. It sends `Referrer-Policy: no-referrer` and `Cache-Control: private, no-store`.
- The status page's polling is rate limited per token and per IP.
- Phone and email are kept only as long as they're needed: a retention setting (default 12 months) clears them
  from old orders on the nightly job. Square keeps its own copy under the business's Square account.
- A privacy notice link on checkout says what's collected and why. This needs one in the client's site
  footer; it's added to `docs/new-client.md`.
- Free text (name, notes) is length-limited (name 60, notes 200; Square's limits are higher),
  has control characters removed, and is shown as text everywhere: React escapes it, the email templates
  escape it, and Square shows it as text.

### Staff actions

- Every board, settings and sync action calls `requireArea('ordering')` or `requireAdmin` (CLAUDE.md
  rule). Actions take **our** order id and look the Square ids up on the server, never the reverse.
- **Money actions** (refund, paid in cash, cancel a paid order) are logged with who, when and how much in
  `ordering.order_events`, shown on the order page.
  - **Refunds: any staff member with the area**, like cash (decided: no separate permission). Full
    refunds only from the board, and only up to what was paid; partial refunds are done in the Square
    dashboard and come back by webhook. Every refund is logged and listed on the order page, and the
    owner gets an email for each (`notify_email`), so a mistaken or unwanted refund is noticed.
  - Paid in cash: any staff member with the area, logged, as on a till.
- State changes are conditional (`where status = <the one the button showed>`), so two tablets tapping
  at the same moment can't both "Start" or refund an order.
- Terminal pairing, OAuth connect and Sync now: admins only. Sync now is rate limited.

### Scheduled jobs

- The nightly job (catalog sync, token refresh, cancelling abandoned Square orders, data retention) is a
  Vercel Cron route that checks `Authorization: Bearer ${CRON_SECRET}`, the first cron in this repo. Each part is
  idempotent and can be safely run twice.

## Accessibility and mobile

Target WCAG 2.2 AA, designed for phones first. Specifics:

**Menu and item sheet**
- Each item is one button whose accessible name is its name, price and status ("Oat latte,
  from $5.25, sold out"). Sold out is written out in text; it is never shown only by greying the item out.
- The category nav is a list of links that scrolls sideways. `aria-current` marks the section on
  screen, scroll position is never taken over, and smooth scrolling is off under `prefers-reduced-motion`.
- Each modifier group is a `fieldset` whose `legend` gives its rule in words: "Milk (required,
  choose 1)", "Syrups (optional, up to 2)". Price changes read as "+$0.75", not just "0.75".
- Once the maximum is reached, the other checkboxes **stay enabled**. Choosing one more shows an error
  that can be read out, instead of silently disabling choices (disabled inputs can't be focused, so
  screen reader users wouldn't learn why).
- The sheet is a native `<dialog>` (focus trapped, Escape closes it, focus returns to the item). On
  small screens it fills the screen with the add button pinned at the bottom.
- After adding: the sheet closes, focus goes back to the item, and a polite announcement says
  "Added Oat latte. 3 items, $14.50."

**Checkout**
- `autocomplete="name" / "tel" / "email"`, `inputmode="tel"`, `enterkeyhint`, 16 px+
  inputs (no iOS zoom), and errors linked with `aria-describedby` plus a summary at the top
  that receives focus (the existing validation helpers).
- Pickup time uses a **native select**. It is the most dependable control on mobile screen readers,
  and its wheel picker is built in.
- Price changes from `priceOrder` are shown as an Alert above the summary, never applied silently.
- Square's payment field sits inside our page with a visible label and our own error summary; a declined
  payment moves focus to the error. The wallet buttons have text names ("Pay with Apple Pay").
- No time limits. The cart survives reloads, and closing time is explained in text.

**Status page**
- The status is text in a `role="status"` region. Progress is an ordered list with the current
  step marked in text, not by colour alone. There is no auto-redirect.

**Everywhere**
- Touch targets of at least 44 × 44 px. The sticky bar respects `env(safe-area-inset-bottom)` and
  reserves its own height so it never covers the last item or the page footer.
- Readable at 320 px wide, at 200% text size and at 400% zoom. Works in `forced-colors` mode. Status is never shown by colour alone.
- Staff board: usable with the keyboard only, large buttons, text plus colour for status,
  no flashing. Sound is optional and paired with a visible and announced change.
- Manual testing on VoiceOver + iOS Safari, TalkBack + Android Chrome, keyboard only, and
  200% / 400% zoom, in light and dark.

**Performance on phones**
- The menu is server-rendered HTML. Client JavaScript is only the cart provider, the item sheet and the
  order bar. Images use `loading="lazy"` with a width and height (no layout shift). The menu should
  be usable before any JavaScript has loaded (items are links to `/order/item/[slug]`,
  which the sheet takes over once loaded).

## Components: design system or this repo

### Design system (`~/Documents/Repos/design-system`, with changesets)

These are general pieces, not specific to ordering. Each one either already appears in the Housekeeping TODOs or
will be needed again (shop drawer, booking, blog).

| Component | Kind | Why it belongs in the DS |
| --- | --- | --- |
| **`CheckboxGroup`** | molecule | Multi-select modifiers. The admin already has its own (`apps/admin/src/components/CheckboxGroup`); it is in the TODO. Same API as `RadioGroup` (legend, hint, error). |
| **`Dialog placement="bottom"`** | organism change | A bottom sheet on `--smui` (full height when the content is tall) and centered on `--lgui`, with a footer pinned at the bottom. Item sheets now; the shop's quick add and filters later. |
| **`ActionBar`** | molecule | A fixed bottom bar with safe-area padding and a spacer that reserves its height. For any mobile call to action (order bar, booking "Continue"). |
| **`announce()`** | util | A polite or assertive live region with a function API, like `toast()` but not shown. Cart adds, new board orders, status changes. Today each feature would have to build its own. |
| **`MenuItem`** | molecule | A compact row: name, description, price ("from"), optional thumbnail, tags, and a sold-out state. The whole row is one control. Sits beside `ProductCard` as the list-style counterpart. |
| **`TableOfContents orientation="horizontal"`** | molecule change | Category jump nav. It already has `trackActive` and `aria-current`; it needs a version that scrolls sideways with the active link kept in view. |
| **`Stepper` without navigation** | molecule change | Order progress. `Stepper` is a `nav` of links; a status tracker is an `ol` in a status region. Either a prop (`as="progress"`) or a small `ProgressSteps`. |
| ~~`RadioGroup appearance="buttons"`~~ | not needed | `OptionPicker variant="button"` already is segmented buttons over real radios: use it for tip presets and ASAP / Later. |
| **`DescriptionList`** | molecule | Order detail and ticket fields. Already in the TODO (booking's page CSS). |
| `CartLineItem` `options` label optional | small change | Modifiers read better as "Oat milk · Extra shot ×2" than "Milk: Oat milk". |

Build these first (phase 0–1) and release them, so the app is built on real components rather than
stand-ins that get replaced later. **Status:** all built on the DS branch `online-ordering-components`
(with stories, tests and changesets), waiting for release. `Stepper` became `as="div"`, and
`ActionBar` is sticky rather than fixed, so it needs no spacer.

### This repo

**`apps/ordering/src/components/`** (shared across its pages): `OrderProvider` (cart),
`OrderBar` (on `ActionBar`), `OrderingStatusBanner`.

**`apps/ordering/src/app/_components/`** and page-level: `MenuView` / `MenuSection`,
`ItemSheet`, `ModifierGroupField` (chooses `RadioGroup`, `CheckboxGroup` or `QuantityInput`
from min/max and enforces the rules), `CheckoutForm`, `PickupTimeField`, `TipField`,
`PaymentChoice`, `SquarePaymentForm` (loads the Web Payments SDK, styles the card field with DS
token values, wallet buttons), `OrderStatusView` (polling plus announcements).

**`apps/ordering/src/hooks/`**: `usePolling(interval)` (pauses while the tab is hidden). The admin
board needs the same thing, so it may go in `site-kit` once both use it.

**Admin `ordering/_components/`**: `OrderBoard`, `OrderTicket` (with Take payment / Paid in cash),
`BoardControls` (chime, keep screen on), `OrderStatusBadge`, `SyncedMenuList`, `ItemDetailsForm`
(our fields on a Square item), `SyncStatus`, `OrderingSettingsForm`, `ClosuresTable`.

**Admin `src/components/`** (used by more than one section): `OrderingControl` (pause /
busy / resume, used on the board, the Ordering overview and the admin home).

These stay here because they hold ordering's own rules and data shapes. Pieces that turn out to be
generic as they're built (a `Switch` row with save state, say) go into the DS.

## Left for later (goes in TODO.md once this starts)

- Ordering ahead for other days.
- Several Square locations.
- Changing sold out from our admin back into Square (staff use the till for now).
- Pacing that also counts Square's walk-in orders.
- Sending shop (Stripe) orders into Square too, for clients with both features.
- Text message when ready (Twilio, shared with booking reminders).
- Upsells at checkout. Loyalty (Square Loyalty API) and promo codes (Square discounts).
- Printing tickets (Square's own printers already print paid orders).
- Delivery (needs addresses, zones and fees; a different feature).
- A "Ready for pickup" TV screen. Ordering from a table.
- "Order again" from recent orders kept on the phone, and remembered name / phone / email.
- An item-totals strip on the board ("4 oat lattes open") for batching drinks.
