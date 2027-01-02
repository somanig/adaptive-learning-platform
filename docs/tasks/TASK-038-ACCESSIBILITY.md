# TASK-038 - Accessibility pass on the student and parent screens

Status: implemented on branch `agent/openhands/task-038-accessibility`, pull request open, not
merged, not deployed. No migration. Needs Freebuff review and the owner's approval.

Last updated: 2 January 2027.

## What the task asked for

- The student and parent screens pass WCAG AA for keyboard use, contrast, labels and screen
  readers.
- Scope is `medhora/src/` markup and styles. Behaviour must not change.
- One test: a keyboard path through a practice answer, the consent screen and the child link.

## How the work was measured, not guessed

Three tools, because no single one of them sees everything:

1. **axe-core 4.14.1** in jsdom over each screen and its real content: the practice topic picker,
   a practice question and its feedback, the progress page, the starting check, the consent screen,
   the parent dashboard with a linked child, the student shell, the Support Medhora dialog, and the
   six student areas (Chill corner, Stories, Pet shop, Study circle, My class, Levels and topics).
2. **Colour pairs read out of the stylesheets** and converted to WCAG contrast ratios. jsdom has no
   layout, so axe cannot measure colour; the test parses `color` and `background` out of
   `global.css`, `StudentAppShell.css`, `world.css`, `class-pages.css`, `next-steps.css` and
   `starting-check.css` and computes the ratio itself. This means a future colour edit that drops
   below AA fails the suite.
3. **Keyboard paths** driven with real focus and key events, asserting where focus lands.

## What was already sound

The screens were better than expected, and this pass did not rewrite what worked: every input had a
label, practice feedback sat in a live region, the answer box was named, the practice progress bar
had `aria-valuetext`, the shell had labelled landmarks, and a global `:focus-visible` ring existed.
axe found no structural violation in any of the states above, before or after the changes.

The real gaps were the ones axe cannot see: where focus goes, whether a change is announced, and
colour values that measure below AA.

## What was wrong, and what changed

| Screen | Problem | Change |
| --- | --- | --- |
| Student shell | A keyboard user tabbed through 22 controls before reaching content (WCAG 2.4.1) | New `Skip to main content` link, the first focusable element, off screen until focused; `main#mh-main` is the target |
| Student shell | Switching area (Home, Practice, Chill corner...) left focus on the navigation button and announced nothing (2.4.3, 4.1.3) | Focus moves to `main`, and a polite live region says `<area> opened` |
| Student shell | The current area was shown by colour only (1.4.1, 4.1.2) | `aria-current="page"` on the active navigation button, `aria-label="Learning areas"` on the navigation |
| Student shell | The Support Medhora modal and the tutor drawer had `role="dialog"` but keyboard focus stayed in the page behind them, Escape did nothing and focus was lost on close (2.4.3) | New `useDialogFocus` hook: focus moves to the first control, Tab wraps inside, Escape closes, focus returns to the button that opened it |
| Student shell | Point, streak, update and account popovers could not be closed with the keyboard (2.1.1) | `useEscapeToClose`; the account button now reports `aria-expanded` and `aria-haspopup` |
| Practice | A new question appeared without moving focus or entering the heading outline; a result was announced but focus stayed on the button | The question is now an `h2` that takes focus when it loads; the answer box points at it with `aria-describedby`; the feedback panel takes focus when the answer is checked; `Try again` still returns focus to the answer box |
| Consent screen | `.page-shell`, `.narrow-card`, `.row-actions` and `.muted-copy` were used but never defined, so the screen rendered as unstyled text | Rules added to `global.css`, matching the existing card design, with a small-screen variant |
| Parent dashboard | The link-code label used an `.sr-only` class that did not exist | `.sr-only` defined in `global.css` |

## Contrast, measured before and after

Small text needs 4.5:1. The values below are computed from the stylesheets, not estimated.

| Rule | Before | After |
| --- | --- | --- |
| `.mh-topic-card small` and 11 other quiet greys in the shell (`#9ca3af` on white) | 2.54:1 | 5.93:1 (`--mh-soft: #5f6470`) |
| `.mh-eyebrow` and 4 other violet labels (`#8b5cf6` on white) | 4.23:1 | 5.70:1 (`--mh-bright: #7c3aed`) |
| `.mh-hero-kicker` on the light end of the hero gradient (`#ddd6fe` on `#8b5cf6`) | 3.05:1 | 5.12:1 (gradient stop is now `#6d28d9`) |
| `.w-note`, `.w-shop-note`, `.w-popover-meta` and 7 more in `world.css` | 2.54:1 | 5.93:1 |
| `.w-price`, `.w-wallet-coin` (`#a16207` on `#fef3c7`) | 4.42:1 | 6.37:1 (`#92400e`) |
| `.class-privacy-note`, `.class-card small` | 2.54:1 | 5.93:1 |
| `.next-steps-eyebrow`, `.starting-check-eyebrow` | 4.23:1 | 5.70:1 |
| 12 parent-dashboard greys, e.g. `.guardian-evidence-note`, `.guardian-topic-table small` | 3.70:1 to 4.39:1 | 6.53:1 (`--muted-quiet: #625a70`) |
| `.guardian-outcome` on its lavender chip | 3.98:1 | 5.85:1 |
| `.guardian-outcome.is-incorrect` on its amber chip | 4.11:1 | 5.37:1 |
| Memory card back and caught star in the calm game (graphics, 3:1) | 1.75:1 and 3.07:1 | 4.02:1 and 4.84:1 |

Two focus-ring colours were kept apart on purpose: the violet ring reads on white cards, and the
dark sidebar and top bar now use a lighter ring where the violet one would disappear.

## What is tested

`medhora/tests/accessibility.test.tsx` (16 tests) and one added test in
`medhora/tests/student-world-ui.test.tsx`:

- axe: no violation on the practice picker, a practice question, practice feedback, the progress
  page, the starting check, the consent screen, the parent dashboard with a linked child, the shell,
  the Support Medhora dialog, and the six student areas.
- heading order: no skipped level on any of those screens.
- keyboard, practice answer: focus lands on the question, the answer box names it, Enter on the
  button checks the answer, focus moves to the result, and the retry path returns focus to the box.
- keyboard, consent: the code is real text, and both buttons take focus and activate from the
  keyboard.
- keyboard, child link: the code field is labelled, takes focus, submits, and the result appears in
  a live region.
- shell: the skip link is first and points at `main`; switching area moves focus and announces; the
  support dialog closes on Escape and returns focus to its button; `aria-current` follows the area.
- contrast: 32 real selector pairs at or above 4.5:1, and the hero kicker at or above 4.5:1 on every
  gradient stop.

Commands run on this branch, all clean:

- `npm run test` - 541 tests in 72 files passed (524 before this branch).
- `npm run lint` - 0 errors, 2 warnings that already existed in `TopicVideo.tsx`.
- `npm run typecheck` - clean.
- `npm run build` - built.

## Known gaps, written down for the manual review (TASK-071)

- axe and the contrast table cover the student and parent screens. The landing page, the teacher
  workspace, the admin screens and the donation screens have their own low-contrast greys, measured
  but not changed here because they are outside this task. The worst landing-page pairs are around
  2.6:1 (`#94A3B8` on white) and the admin greys around 3.85:1.
- No real screen reader was run. VoiceOver, NVDA and TalkBack need a person and a browser; that is
  the manual review that follows this task.
- jsdom has no layout, so nothing here measures 200% zoom, reflow, or small-screen layout.
- `prefers-reduced-motion` was not part of this task and was not touched.

## What still needs approval

- Freebuff review, then the owner's merge.
- No migration, no environment variable, no deployment and no live payment path is involved, so
  nothing else is blocked on approval.
