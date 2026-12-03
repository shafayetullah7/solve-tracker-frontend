# Phase E — Browser acceptance checklist

Scope: Phases A–D (study navigation, editor navigation, browse transitions, targeted revalidation).

## Prerequisites

- Use the `refactor/targeted-revalidation` branch with a running frontend and backend.
- Sign in with a test account containing a guide with nested sections and at least 10 steps, two problems, and two topics.
- Run `pnpm check` and `VITE_PUBLIC_SITE_URL=http://localhost:3001 pnpm build` before signing off.
- In browser DevTools, open Network, enable *Preserve log*, and filter to Fetch/XHR. Test at normal speed and with network throttling.
- Record **pass/fail**, browser, viewport, console warnings, and unexpected API requests for each case.

## A. Study navigation

- [ ] Open a step of a long guide; expand two curriculum branches, enter a curriculum search, and scroll the curriculum independently from the reader.
- [ ] Navigate with **Next**, **Previous**, a curriculum link, and browser **Back/Forward**. The same curriculum DOM node and scroll position should survive; search and manual expansion should persist except where revealing the active step intentionally expands ancestors.
- [ ] On each step change, only selected-step content and step-specific private notes load; guide metadata and full tree do not repeatedly reload.
- [ ] Switch rapidly among three steps under Slow 3G. The title/content/notes never show another step's data and older responses never overwrite the last selection.
- [ ] Mark a manual step complete. Only relevant progress changes; outline remains mounted; no duplicate completion mutation.
- [ ] Edit private notes without saving and try Next, Previous, and a curriculum link. Canceling the navigation retains the draft, accepting it discards it intentionally.
- [ ] Reload the tab after externally changing the guide in another session. Existing content remains visible during non-destructive refresh and updated progress appears.
- [ ] Force node-content API failure: the selected step shows an inline retry, while the guide outline remains usable.
- [ ] Verify keyboard traversal and focus after moving between steps; focus must not jump to an unrelated control.

## B. Content editor

- [ ] Open content editor, expand a tree branch, scroll the outline, navigate to another node. Outline scroll and expansion persist; only the editor document resets.
- [ ] Make an unsaved edit and navigate away; verify the existing discard/cancel safeguard, including browser Back.
- [ ] Save a block, then navigate between nodes. Confirm revisions, saved content, and no draft bleed.
- [ ] Force a node-content load error and retry without losing sidebar state.
- [ ] In a second tab, make a conflicting edit; verify conflict/read-back behavior and preservation of the first tab's draft.

## C. Browse transitions

- [ ] In Problems, change topic/status filters and page under a throttled connection. Previous rows remain visible **labeled as previous results** and are noninteractive until the current query completes.
- [ ] On a failed list refresh, confirm a clear retry. No stale row may be edited/deleted as if it belonged to the new filter.
- [ ] In the guide library, search, switch Active/Archived, archive and unarchive. Confirm exactly one list refresh after each successful lifecycle mutation.
- [ ] In Discover People, change rails rapidly and force a failure. The newest filter wins and previous rows are clearly labeled as read-only.
- [ ] Logout during an outstanding private list request. Old account data must not reappear.

## D. Targeted revalidation

- [ ] Solve/revert a problem and delete a problem. Verify the list and aggregate progress both update, without duplicate requests.
- [ ] Create, rename, delete, and toggle sharing for topics. Existing rows remain mounted during background refresh; each affected summary updates.
- [ ] A failed mutation must not be reported as a successful mutation followed by a refresh error. A failed refresh must be distinguishable and retryable.
- [ ] With two tabs open, ensure a slow earlier response cannot overwrite a newer result or restore data after logout.

## Responsive and accessibility pass

- [ ] Repeat study/editor outline navigation at desktop width, 768px, and narrow mobile width.
- [ ] Check no unexpected scroll jumps, clipped buttons, inaccessible dialogs, or trapped focus.
- [ ] Confirm no Solid reactivity diagnostics, uncaught exceptions, or hydration mismatches in console.

## Sign-off

Record browser/version, exact test account dataset, result for every case, and any reproduction steps/screenshots. **Do not merge solely because unit tests pass.** Browser outcomes are required for a full Phase E sign-off.
