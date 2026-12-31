---
name: phase-review
description: The review to run when a phase or other large feature is finished, before reporting it done. Runs /simplify, /code-review and /security-review on the uncommitted changes, then this repo's own checks for design-system use (and components that belong in the DS), accessibility, common AI-written-code bugs, performance, file organization, reuse and unneeded comments, fixes what they find, and reruns typecheck, lint and tests. Use when the user asks for a phase review, an end-of-phase check, or says a phase is done.
---

# Phase review

Review everything changed since the last commit (`git status`, `git diff HEAD`, and untracked
files), fix what's wrong, and report. The goal is to catch the mistakes AI-written code tends to
make: code that looks finished but duplicates something that exists, invents an API, skips an
edge case, or explains itself in comments nobody needs.

Fix the problems; don't just list them. When a finding is deliberately skipped, say why. When a
fix belongs elsewhere (the design system, `TODO.md`), say so and put it there.

## 1. Baseline

Run `npx turbo run typecheck lint test` from the root. Fix failures first: the reviews below
assume code that builds. Note the list of changed files; every later step works on that list.

## 2. The three reviews, in order

Run each with the Skill tool and fix what it finds before starting the next, so later reviews
see the fixed code:

1. `simplify`
2. `code-review` (default level; never `max` or `ultra` unless the user asks)
3. `security-review`

## 3. This repo's checks

Go through every changed file against each list. Read the code; don't rely on grep alone.

### Reuse and duplication
- Before keeping any new helper, hook, type, component or constant, search for an existing
  one: `packages/shared` (validation, formatting, time), `packages/site-kit`, `packages/db`
  (pagination, `containsPattern`, error helpers, rate limits), `packages/auth/src/secret.ts`,
  `packages/email`, the feature packages, `apps/*/src/components` and `src/hooks`, and the
  design system (`node_modules/@swargo/design-system/dist`: atoms, molecules, organisms, utils).
  Use the existing one; extend it if it's nearly right.
- Two or more changed files doing the same thing (the same query, form wiring, formatting or
  JSX block): pull it into one place at the level shared by its users.
- Zod rules written twice (server and browser): one schema in the package's `./schema`.

### Design system first
The DS (`@swargo/design-system`, source in `~/Documents/Repos/design-system`) is shared by
every project, so UI built here that others could use belongs there.

**Use what the DS has.** List the DS's components first (`ls` its `dist/atoms`, `molecules`,
`organisms`, `templates`, `utils`) and read the `.d.ts` of any that might fit. Then check every
changed `.tsx` and `.module.css` for:
- Plain elements the DS already wraps, styled locally: `<button>`, `<a>` styled as a button,
  `<input>`, `<select>`, `<textarea>`, checkboxes and radios, `<dialog>`, `<table>`, headings,
  badges, alerts, empty states, spinners or skeletons, layout wrappers (`Stack`, `Container`…).
- Local components that copy a DS one (a custom card, menu, tabs, toast, pagination,
  price or quantity field). Replace them with the DS component.
- CSS that restyles a DS component from outside, or that only works because the DS styles are
  in a cascade layer. The DS needs a prop or variant instead.
- Hand-rolled helpers the DS exports (`cx`, `visuallyHidden`, date and number formatting,
  `mergeRefs`, `useControllableState`).

**Move what others could use into the DS.** For each new or changed component in this repo, ask:
would another feature here, or another site or project, use it as it is? It's a **DS candidate**
when all of these are true:
- It knows nothing about this repo's data: no feature types, database rows, server actions,
  routes or business words in its props (`items`, `label`, `onChange`: yes; `order`, `booking`: no).
- It's a UI pattern rather than a rule: a picker, a bar, a group of fields, a layout, a status
  display, a live-region helper.
- It's used in two or more places here, or it's an obvious general pattern (`CheckboxGroup`,
  a bottom sheet, a sticky action bar).

Components that hold a feature's rules stay here. The usual split is a generic DS part plus a thin
wrapper here that maps the feature's data onto it.

**What to do with candidates and gaps.** Don't build them in this repo as a stopgap if it can be
avoided.
1. List each one in the report: what it is, where it's used, and the proposed DS name, tier
   (atom, molecule, organism, template, util) and props.
2. **Ask the user** before changing the DS repo (it's a separate repo and the owner releases it).
   Once they agree, build it there following that repo's own conventions (CLAUDE.md, stories,
   tests, accessibility), with a changeset. Don't release it.
3. Until the release is out, keep the local version where it is and add a `TODO.md`
   Housekeeping entry naming the DS component that will replace it. Once it's released, update
   the package here, swap the local version for the DS one, and delete the local copy.

### Comments and leftovers
- Delete comments that narrate the code ("Get the user", "Loop over items", "Added for X",
  "Now we…"), restate a name or type, or describe the change rather than the code. Keep only a
  short note on a non-obvious *why* (a workaround, an external constraint, a security reason).
  Doc comments on exported functions follow the existing style: one or two plain sentences.
- Remove dead code, unused exports and imports, `console.log`, commented-out code,
  placeholder text, `TODO` comments (real follow-ups go in `TODO.md`), and test values.
- No `any`, `as unknown as`, non-null `!` on things that can really be missing, or
  `eslint-disable` without a stated reason on the line.

### Organization (CLAUDE.md "UI rules" and "Architecture")
- Components: `<Name>/<Name>.tsx`, `<Name>.module.css`, `index.ts`. Used by one section:
  that section's `_components/`, at the level shared by everything that uses it. Used across
  sections: `src/components/`. Hooks in `src/hooks/`. Page styles in `page.module.css`.
- Server logic in its feature package, not in the app. Browser-safe schemas in `./schema`.
  Plain Node scripts import `site-kit/config` or `/features`, never the main entry.
- CSS Modules use only `var(--ds-*)` tokens and the `--smui` / `--lgui` breakpoints.
- Schema changes have a generated migration (`npm run db:generate`), not a hand-written one.
- New env vars are in `.env.example` (with `feature:` markers where they belong to one
  feature) and in `scripts/check-client.mts`. Template-only text keeps its markers.

### Invented or outdated APIs
- Next.js 16 APIs are checked against `node_modules/next/dist/docs/`, not memory.
- DS component props are checked against their `.d.ts` in `node_modules/@swargo/design-system/dist`.
- Third-party SDK calls (Stripe, Square, Better Auth, Drizzle) are checked against the installed
  package's types or the provider's docs: method names, required fields, enum values, webhook
  event names.

### Common bugs
- Money in whole cents, never floats. Times are timestamptz and go through the shared time
  helpers with the business's time zone; think about DST days, midnight and closing time.
- Every server action and route calls a `require*` guard (CLAUDE.md "Admin access"), checks single
  records with `allowOnly` where the user is scoped, and validates input on the server.
- Missing `await`, floating promises, `catch` blocks that swallow errors, and errors shown to
  users with internal details.
- Concurrent requests: updates that should be conditional (`where status = …`), counts that
  need a lock or a constraint, webhook handlers that must run once (event table) and only move
  state forward. Calls to outside services never inside a database transaction that holds a lock.
- Retries to payment providers use idempotency keys, and never a new key for the same attempt.
- Off-by-one in ranges and pagination, empty lists, the first and last item, `null` from
  optional relations, and values from the browser trusted as prices, ids or roles.
- Dates or numbers formatted without the shared formatter.

### Performance
- Independent awaits run together (`Promise.all`); no request waterfalls in pages.
- No queries in loops (N+1): join or batch. New filters and sorts have an index. Lists are
  paged or capped.
- `'use client'` sits as low in the tree as it can; server components fetch data. No large
  libraries added to the browser bundle when a few lines would do.
- Effects don't refetch on every render, intervals pause when the tab is hidden, and polling
  has a sensible interval.
- Images have width and height (no layout shift) and load lazily below the fold. Pages that
  can be static or revalidated aren't forced dynamic.

### Accessibility (WCAG 2.2 AA, phone first)
- Real elements: buttons for actions, links for navigation, headings in order, lists for lists,
  `fieldset`/`legend` for groups of choices, tables with headers.
- Every control has a visible label or an accessible name; icon-only buttons have one. Images
  have `alt` (empty for decoration).
- Errors: linked to their field (`aria-describedby`), written in text, summarised with focus
  moved to the summary on submit.
- Focus: dialogs trap and return it; after an action that removes or replaces content, focus
  goes somewhere sensible. Nothing is only reachable by mouse or hover.
- Changes that happen without a page load (added to cart, saved, new order, status) are announced
  in a live region, once, not on every tick.
- Nothing is shown by colour alone. Disabled controls aren't used to hide the reason something
  isn't allowed. Animations respect `prefers-reduced-motion`.
- Touch targets at least 44 × 44 px; fixed bars don't cover content; works at 320 px wide and
  at 200% text size.
- If the change has UI and the dev server can run, open the changed pages (the `run` skill) and
  check them with the keyboard alone and at a 375 px width. Say if this couldn't be done.

## 4. Finish

1. Rerun `npx turbo run typecheck lint test` and fix anything the changes broke.
2. Add anything deliberately left for later to `TODO.md`.
3. Report, in this order:
   - each review (`simplify`, `code-review`, `security-review`): what it found, what was fixed,
     and what was skipped and why;
   - this repo's checks: what was found and fixed, grouped by the headings above;
   - DS candidates and gaps, with the proposal for each and whether the user has agreed;
   - the final typecheck, lint and test result, with any failure output;
   - anything that needs the user (a decision, a DS release, a manual check that couldn't run).

Don't commit. The user commits when they're happy with the result.
