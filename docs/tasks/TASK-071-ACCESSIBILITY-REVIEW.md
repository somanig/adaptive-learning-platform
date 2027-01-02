# TASK-071 - Manual accessibility review and fixes

Status: implemented on branch `agent/openhands/task-071-accessibility-review`, pull request open, not
merged, not deployed. No migration. Needs Freebuff review and the owner's approval.

Last updated: 2 January 2027.

## What the task asked for

- Go through the main screens with a keyboard, a screen reader and zoom; fix what fails.
- Scope is `medhora/src/` markup and styles. Behaviour must not change.
- This task closes the gaps that TASK-038 wrote down when it finished the student and parent screens.

## What TASK-038 left open, and what this pass did about it

| Gap TASK-038 recorded | Outcome here |
| --- | --- |
| The landing page, teacher workspace, admin screens and donation screens were measured but not fixed (worst pairs 2.6:1 and 3.85:1) | Fixed. Every quiet grey on those screens now measures 5.9:1 or better; a test reads the stylesheets and fails if a future edit drops below 4.5:1 |
| No real screen reader was run | Still open. VoiceOver, NVDA and TalkBack need a person at a browser; see "What still needs a person" below |
| Nothing measured 200% zoom, reflow or small screens | A real Chromium test at a 320px CSS viewport (200% zoom on a 640px window) now checks reflow and the skip link on five screens. Two real overflows were found and fixed |
| `prefers-reduced-motion` was not touched | Checked, not changed. `global.css` already turns animations and transitions off when the user asks for less motion |

## What was already sound

TASK-038 had already fixed the student and parent screens, and this pass did not rewrite that work:
the student shell had a skip link, `aria-current`, a focus ring, labelled dialogs and a live region
for practice feedback. The landing page and the staff screens were the ones with no skip link, no
per-screen title and the low-contrast greys.

## What was wrong, and what changed

| Screen | Problem | Change |
| --- | --- | --- |
| Every screen | A single-page app kept one document title, so a screen reader could not tell which screen it was on, and the browser tab never changed (2.4.2) | New `lib/screenTitles.ts` names every route; `RouteAnnouncer` sets `document.title` on each route change |
| Every screen | Moving to another screen left focus on the link that was followed and announced nothing (2.4.3, 4.1.3) | The new `main` takes focus, and a polite live region says `<screen> opened` |
| Landing, teacher, admin, donations | No way past the repeated header for a keyboard user (2.4.1) | New `components/SkipLink.tsx`, the first focusable element on eight screens; each `main` has an id and `tabindex="-1"` |
| Teacher, admin, donations | The banner sat inside `main`, so a skip link could not skip it and the landmark tree was wrong (1.3.1) | The header moved out of `main`; `main` now holds only page content. No CSS selector depended on the old nesting |
| Admin, accounts, audit, reviewer, donations | The `main` element was the page wrapper, so the header, nav and content shared one landmark | `main` is now the content area, named by its heading |
| Accounts and roles | The per-row role picker was a bare `<select>` with no name, so a screen reader said only "popup button" (1.3.1, 4.1.2) | `aria-label="Role for <account>"`. This was found by axe, not by eye |
| Landing, student home, teacher, admin, donations | Quiet greys measured between 2.54:1 and 4.31:1 on their real backgrounds (1.4.3) | See the table below |
| Landing | Two decorative arrows (`↓`, `→`) were read aloud as words, and a `div` carried an `aria-label` that no role can use (1.3.1) | `aria-hidden="true"` on the arrows, stray `aria-label` removed |

## Contrast, measured before and after

Small text needs 4.5:1. The values are computed from the stylesheets, not estimated.

| Rule | Before | After |
| --- | --- | --- |
| 7 greys at `#9ca3af` on white, e.g. `.mh-topic-card small` | 2.54:1 | 5.93:1 (`#5f6470`) |
| 3 preview greys at `#94a3b8`: `.preview-brand small`, `.preview-tabs span`, `.preview-answer` | 2.56:1 | 7.56:1 (`#4b5563`) |
| 8 greys at `#8a8495` and `#8a7d96`, e.g. `.admin-muted`, `.preview-steps small` | 3.61:1 and 3.85:1 | 5.93:1 |
| 3 greys at `#81758e`, e.g. `.teacher-footer`, `.student-data-note` | 4.31:1 | 5.93:1 |
| `.student-week-days i` (`#a69ab5`), `.topic-status` (`#8b7b9b`) and 6 more student-home greys | 3.01:1 to 3.96:1 | 5.93:1 |
| `.preview-kicker`, `.preview-path i`, `.step-number` (`#8b7aa8`, `#9270c7`) | 3.86:1 and 3.91:1 | 6.78:1 (`#6b4a9e`) |
| `.preview-feedback small` on its mint panel (`#6c8a7c` on `#f2fbf6`) | 3.77:1 | 6.63:1 (`#3f6455`) |
| 5 greys that already passed (`#777184`, `#7d718c` and 3 more, 4.55:1 to 4.69:1) | 4.55:1 to 4.69:1 | 5.93:1, aligned to the same token so one grey does not appear in five shades |

The shared greys are now four values: `#5f6470` for quiet text, `#4b5563` for the darkest preview
chrome, `#6b4a9e` for violet labels and `#3f6455` for the mint feedback note.

## 200% zoom and reflow, measured in a real browser

At 200% zoom a 640px window gives a 320px CSS viewport. Measured in Chromium:

| Screen | Before | After |
| --- | --- | --- |
| Landing page | no sideways scroll | unchanged |
| Student practice | 339px wide in a 320px viewport (the top bar could not shrink) | 320px; the greeting truncates instead of pushing the avatar off screen |
| Administrator dashboard | 364px wide (the header nav could not wrap) | 320px; the header wraps to a second line |
| Accounts and roles | table scrolls inside its own box | unchanged, and the page itself does not scroll sideways |
| Support Medhora | no sideways scroll | unchanged |

## What is tested

`medhora/tests/accessibility-review.test.tsx` (17 tests) and `tests/medhora-e2e/zoom.spec.mjs`
(6 tests, real Chromium):

- axe 4.14.1 over the landing page, teacher workspace, administrator dashboard, accounts, audit,
  reviewer workspace, Support Medhora and administrator donations: no violation on any of them.
- heading order: no skipped level on the screens where a full outline is rendered.
- skip link: it is a link, its target exists, the target is a `main` with `tabindex="-1"`, and the
  header is not inside it. Checked on all eight screens.
- titles: each route maps to its own name, the more specific path wins over its prefix, and an
  unknown route falls back to the home title.
- the announcer sets the title, stays silent on first render, and speaks on a change of screen.
- keyboard source scan: no click handler sits on an element a keyboard cannot reach, and no image
  lacks alternative text, over every file in `pages/` and `components/`.
- contrast: 40 real selector pairs at or above 4.5:1, read from the stylesheets.
- 200% zoom in Chromium: reflow on five screens, the skip link takes the first Tab and moves focus
  to `main`, and the browser tab names the screen.

## Commands run on this branch

- `npm run lint` - 0 errors. Note: `eslint` is not in `package.json` on `main`, so the root lint
  and `tests/questionBankMigration.test.ts` fail on a clean checkout until it is installed; that
  failure is older than this branch and is not caused by it.
- `npm run question-bank:validate-drafts` - clean.
- `npm run build` - built.
- `npm run test` - all 64 verification checks passed.
- `tests/*.test.ts` - 174 pass, 0 fail.
- `npm --prefix medhora run build` - built.
- `medhora` vitest - 74 files, 570 tests passed.
- `npm run test:e2e:medhora` - 20 of 23 pass, including all 6 new zoom tests. The 3 failures
  (`roleParent`, `roleReviewer`, `roleStudent`) fail the same way on `main` without this branch.

## What still needs a person

- A real screen reader run: VoiceOver on Safari, NVDA on Firefox and TalkBack on Android. This
  branch makes the screens easier to read aloud but cannot prove how they sound.
- The reviewer workspace still scrolls sideways on a phone, as TASK-038 recorded. It is a desktop
  tool and was left alone here.
- No migration, no environment variable, no new dependency and no deployment path is touched.
