# Step 3 — Real-browser acceptance results

**Date:** 2026-12-02
**Status:** **FAILED — two browser release blockers remain.**
**Evidence:** [GitHub Actions run 46823202183](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/46823202183)
**Frontend commit tested:** `8df43b1483f3c62b5735a9902fb3434de1730957`
**Backend:** `feature/learning-experience` checked out by the workflow; the exact SHA is recorded in the job summary.

## Test environment

Playwright 1.56.1 controlling real Google Chrome on GitHub Ubuntu 24.04, production-built frontend and backend, dedicated PostgreSQL 17 `practice_tracker_test`, isolated test accounts, same-origin frontend API proxy. No production services or customer data were used. The browser job uploads its failure screenshots, trace, and JSON results as the workflow artifact `learning-browser-acceptance-46823202183`.

The standard frontend check and HTTP/PostgreSQL acceptance both **passed** in this run; these do not replace real-browser acceptance.

## Browser result: 8 passed / 2 failed

| Journey | Result |
| --- | --- |
| Browser login, private guide creation, and root step | PASS |
| Curriculum nested step and unsaved title discard confirmation | PASS |
| Lesson authoring, autosave to PostgreSQL, reload/read-back | PASS |
| Coding-problem link in authored lesson | PASS |
| Study view renders a saved lesson and navigation | **FAIL** |
| Assessment authoring, publication, and learner attempt | **FAIL** |
| Portable JSON download, import preview, and new guide | PASS |
| Light/dark/system preference persistence and keyboard focus | PASS |
| Mobile guide overview and lesson authoring without horizontal overflow | PASS |
| Second-account guide privacy and unauthorized access denial | PASS |

## Confirmed blocking issues — next Step 4

### P0: Study route fails into Solid error boundary

**Reproduce:** As the owner, create a guide and step; author text content; verify it saved; navigate to `/app/learning/:guideId/study/:nodeId`.

**Observed:** App displays “Something went wrong / This page hit an unexpected problem.” Console output includes:

```text
[solid] error caught by boundary
Error: effect callback returned an invalid cleanup value.
Return a cleanup function or undefined.
```

**Expected:** Render the study reader, saved text and curriculum navigation.

**Scope:** Fix the offending Solid reactive effect/cleanup in the Study view or a nested component, with a regression test. Do not add new recovery systems. Re-run Chrome acceptance after the fix.

### P0: Assessment author route renders learner view

**Reproduce:** Create an assessment via `/app/learning/:guideId/assessments`; follow the application to `/app/learning/:guideId/assessments/:assessmentId/author`.

**Observed:** Instead of the editor and “+ True / false” action, the page shows the learner assessment UI and “Published assessment was not found.” The `author.tsx` component exists but is not rendered at this URL.

**Expected:** Assessment authoring UI with draft question editing, saving, and publication.

**Scope:** Fix file-system route registration/matching for the assessment author and learner routes. Add a regression test against the generated route table and verify the full browser author → publish → attempt journey.

## Boundaries / not yet verified

- The authored-quiz learner attempt could not execute because the author route was inaccessible.
- The actual Study reader's mobile rendering and manual completion are blocked by the Study-route error; mobile guide overview and authoring passed.
- No public staging deployment, live Cloudinary upload, or non-Chrome cross-browser acceptance was performed.
- Browser screenshots and traces are failure evidence, not a claim of comprehensive accessibility certification.

## Next planned action

**Step 4 — fix these two observed defects**, with small focused commits and regression tests. Re-run the browser workflow and confirm all ten journeys pass before continuing to staging verification. Do not expand product scope.
