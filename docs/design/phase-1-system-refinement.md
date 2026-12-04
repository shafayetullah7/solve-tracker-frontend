# Phase 1 — Design system refinement

Date: 2026-12-04  
Branch: `design/phase-1-system-refinement` (stacked on `design/phase-0-visual-baseline`)

## Objective and scope

Improve shared typography, surface separation and control feedback while retaining
Practice's existing system fonts, green palette, content density, responsive
geometry, keyboard interaction and reduced-motion semantics. This phase deliberately
does not reshape navigation, dashboard card composition or the landing page;
those belong to Phases 2–4.

## Implemented

1. **Subtle surface separator token.** Added `--color-line-soft` for light
   and dark palettes, also in the CSS system-theme fallback. Existing `--color-line`
   remains unchanged for controls, outlines, form fields, dividers, and strong
   structural boundaries. Used the softer separator on `.ui-panel` only.
2. **Shared card typography.** Panel headings use a single CSS-owned
   `.ui-panel-title` rule with balanced wrapping, a compact line height
   and slightly stronger typographic hierarchy. Removed duplicate Tailwind
   font/title utilities from the Panel component so the rule is authoritative.
   Description text gains consistent comfortable leading.
3. **Control state consistency.** Base `.ui-button` transitions now cover
   text, background, border and shadow with the same 150ms ease.
   Ghost buttons gain clearer text contrast on hover. Base `.ui-field`
   gains a predictable hover border and disabled treatment; placeholder
   opacity is explicitly stable. Reduced motion still disables button
   transitions, and existing workspace overrides remain respected.
4. **Badge resilience.** Neutral and semantic badges wrap safely within
   narrow parent widths, matching existing workspace constraints.
5. **Dashboard action chips.** Corrected an undefined `text-foreground`
   utility to the project's existing semantic `text-ink` token. Added
   explicit focus-visible and reduced-motion states.

## Deliberate non-changes

- No custom typefaces, new dependencies, blanket card-shadow additions,
  aggressive color changes, or global border removal.
- No modification of reader/authoring pane geometry, data flow, visual
  hierarchy of individual dashboard sections, or navigation links.
- Keep stronger control borders (`--workspace-control-line`) distinct
  from softly framed content panels.
- Do not merge branch before checking representative public and authenticated
  before/after screenshots in both themes.

## Verification

The Phase 0 automated screenshot workflow and the standard frontend/full-stack/
Chromium CI workflow have been enabled for this branch. Compare images from
the Phase 0 artifact with the Phase 1 artifact using identical 390x844 and
1440x900 viewports and light/dark appearance. The repository's screenshot
collector validates effective theme, page errors, and viewport overflow.
Pixel diffs alone are not a design-quality measurement.

### Acceptance checklist

- [x] All edits use existing components and CSS tokens.
- [x] Scope restricted to shared design primitives and one incorrect utility.
- [x] Reduced-motion and focus-visible behavior intentionally preserved.
- [ ] Confirm full CI passes at final branch SHA.
- [ ] Inspect generated public and authenticated screenshots for regressions.
- [ ] Confirm control focus / disabled / hover appearance in browser interaction review.

Phase 2 starts from this branch after verification; do not merge intermediate
phases into `main` unless intentionally publishing partial work.
