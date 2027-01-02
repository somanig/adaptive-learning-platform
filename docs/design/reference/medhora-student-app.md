# Medhora student app reference (owner's format)

Owner message, 2026-12-31 13:17 SGT: "This is the code for the homepage. We have to use at least 95% of this format."

The owner shared a complete single-page HTML mock of the signed-in Medhora app. This file records its format and behaviour so it can be rebuilt inside `medhora/` (React + TypeScript + Vite). The mock is visual and interaction reference. Its example data is not real. Never ship the example name "Alex Tan", the example points, streak, mastery percentages, recent work, leaderboard names or tutor replies. Use the signed-in person's real saved data or an honest empty or coming soon state.

## Look and tokens

- Two-column app shell. Left dark navy sidebar, fixed on desktop and sticky, 256px wide, colour `#0b0f1f`, text slate-300. The dark navy is used only for the sidebar. Main area sits on the light canvas `#f8f9fc`.
- Fonts: Fraunces (serif, weights 500 to 700) for big headings. Plus Jakarta Sans (400 to 700) for body and controls.
- Colours: canvas `#f8f9fc`, ink `#111827`, muted `#6b7280`, line `#e5e7eb`, brand violet `#6d28d9`, bright violet `#7c3aed`, teal progress bars `#0d9488`, gold accent `#d97706` (points and streak pills only), green `#16a34a` (full score only).
- Type sizes: heading 1.5rem / 1.25 line, body 0.9375rem / 1.55 line, meta 0.8125rem / 1.4 line. Headings use the serif. Body uses the sans.
- Cards: white, rounded 2xl, 1px `line` border, padding 24px. Buttons rounded xl. Pills rounded full. Focus ring 2px `#7c3aed`. Thin 6px scrollbar.

## Sidebar

Top: violet rounded-xl logo tile with a white sparkle icon, then "Medhora" in bold white. A close button on mobile.
Navigation, one item per row with a small line icon. Active item is a violet pill with white text. Inactive items are slate-300, hover white on white/10. Order:
1. Home
2. Levels & topics
3. Practice
4. Videos
5. Chill corner
6. Stories
7. Pet shop
8. Study circle

Bottom, above a divider: a "100% Free" pill with shield icon, then a "Support Medhora" button that opens the donate modal.
On screens under 1024px the sidebar slides out as a drawer over a dark backdrop. A menu button in the top bar opens it.

## Top bar (sticky)

Left: small round menu button on mobile, then a serif heading "Good afternoon, {first name}" and under it a small link with a chevron showing the saved level and pathway, for example "Primary 5 · Standard". That link opens Levels & topics.
Right:
- Gold points pill (amber border, amber-50 fill, gold text) with a coin icon and "{n} pts". Click opens a popover titled "Points economy" that explains how points are earned and spent, with an "Earn points in Practice" button.
- Gold streak pill with flame icon and "{n} days". Click opens a small popover.
- Round bell button with a red dot. Opens a small "Updates" popover.
- Round avatar button with initials. Opens a menu with "Change level & topic", "Study circle settings", "Support Medhora".

## Views

### Home (four rows)

1. Hero card. Violet fill, white text, rounded 2xl, padding 32px. Eyebrow meta line "Next lesson · {strand}". Serif title. One or two line description. Two buttons: white button "Continue lesson" and translucent outline button "Watch {video} video". On the right a translucent panel with an inline SVG bar model diagram, for example 3 of 4 parts shaded and the caption "3/4 shared equally into 3 parts". Other diagram keys: triangle (1/2 x base x height) and stats (bar chart with average line).
2. Grid 2/3 + 1/3.
   - Left: "Mastery & progress" card. Header right shows "{strand} · {n}%". A row of strand pills: "Number & Algebra", "Measurement & Geometry", "Statistics". Active pill is ink dark with white text. Under it teal progress bars with topic name on the left and percent on the right. Footer row with a divider and three small icon notes.
   - Right: "AI Tutor" card. A small outline icon tile, title, one line "Stuck on a step? Ask for a hint, example, or bar model." and a full width outline button "Open tutor".
3. "Recent work" card. Header and a right button "Browse levels & topics". A quiet list with dividers. Each row: title, meta line, and a score on the right.
4. Three slim doorway tiles in one row: "Chill corner" (relaxing games), "Stories" (unlock chapters), "Pet" (care for Lumie). Each card has a small icon tile on the left, title and one meta line. Tapping opens the matching view.

### Levels & topics

Serif heading and one line. A white card with P1 to P6 pill buttons in one row. Active level is violet. For P5 and P6 a Standard / Foundation toggle sits on the right. Under it a meta line "Showing Singapore MOE {level} Mathematics syllabus topics."
Below, a grid of topic cards. Each card: strand meta line, topic name, and a mastery line with a teal bar. Clicking a card opens the practice mode chooser modal.

### Practice

One white card, max width 2xl. Top row: "Question 1 of 3 · {mode}" on the left, "{n}% complete" in teal on the right. Under it a topic badge "{level} · {topic}", a thin teal progress bar, the question in body bold, then stacked option buttons (full width, white, line border, hover grey). A feedback box appears after answering (green tint for correct, canvas for wrong). Buttons: primary violet "Next question" (label "Finish set (+50 pts bonus)" on the last question), outline "Ask tutor for a hint", outline "Change topic".

### Videos

Serif heading "Teaching videos" and one line. Three-column grid of cards. Each card: a light header area with a diagram SVG, then title and subtitle. Clicking opens the video modal with a 16:9 embed and two buttons: outline link "Open on YouTube / Numberock" and violet "Done watching". The mock uses YouTube embeds with `youtube-nocookie.com` and Numberock maths songs.

### Chill corner

Header row: serif title "Chill corner", one line about relaxing games, and a right outline button "Earn more points".
Two large cards side by side:
- Zen Tile Match. Title, moves counter. Line "Flip and match calm colour pairs at your own pace." A 4-column board of 16 tiles. Before start, a canvas placeholder says "Unlock a session to start matching tiles." Full width violet button "Play · 30 pts". Game: 6 colour pairs, tap two tiles to flip, matched pairs stay open, counter of moves, toast when all pairs are found.
- Calm Star Catcher. Title, caught counter. Line about moving the basket with mouse or finger. A canvas 400x220. Full width violet button "Play · 30 pts". Game: violet basket follows pointer, gold dots fall, caught counter goes up.

### Stories

Serif heading "Stories" and one line. Two-column grid of chapter cards. Each: "Chapter n", title, preview line, and a full width button "Unlock chapter · 25 pts" (violet) or "Read chapter" (outline when unlocked). Clicking opens the story reader modal with title, body text and a full width violet "Close chapter" button.

### Pet shop

Serif heading "Pet shop" and one line. Two columns:
- Left card: Lumie the fox illustration (inline SVG: lavender circle, orange fox, white cheeks, violet scarf hidden until bought), name "Lumie the fox" and a status line under it.
- Right card: three item rows with title, one line and a price button: "Warm berry snack" 40 pts, "Cozy cushion" 80 pts, "Violet scarf" 120 pts (cosmetic, button becomes "Equipped" after buying).

### Study circle

One white card max width 2xl. Header row: serif "Study circle" and a small toggle "This week" / "All time". Line "Optional group view. You can hide your name at any time." A heading "Showing: This week" and rows of name plus points, dividers between them. The signed-in person's row is bold.

## Modals, drawer and toast

- Practice mode chooser: small white modal. Meta line with level and pathway, topic title "Choose how to practise", three option cards: "Quick quiz" (3 short questions, points), "Word problems" (real-life stories with partial credit working), "Step-by-step guided" (solve together with gentle hints). Cancel button.
- Video modal: see Videos.
- Story reader modal: see Stories.
- Donate modal: title "Support Medhora", honest text that donations are voluntary and all learning stays free, a canvas box that says public PayNow donations are disabled pending verification, and a "Return to Medhora" button.
  - 2 January 2027: this modal now carries the same honest text and leads to a working `/donate` support page for grown-up accounts. See `docs/DONATIONS.md`. Real money stays off until the owner approves it.
- AI Tutor drawer: slides in from the right, max width md, full height, white, left border. Header "AI Tutor" with level sub line and close button. Scrollable canvas-coloured message area with white bordered bubbles. Bottom input row with text field "Ask for a hint or example..." and violet Send button.
- Toast: bottom centre, dark ink pill with white text, fades after 3 seconds.

## Mock points and streak rules shown in the reference

These are the owner's intended rules. They are not built yet and must not show fake values.
- Earn: +20 pts per correct answer, +50 pts for finishing a 3-question set. Points come only from maths practice.
- Spend: chill corner game 30 pts, story chapter 25 pts, pet shop items 40 to 120 pts.
- Streak counts days with practice.

## Truth rules for the real build

- Keep the format at least 95 percent the same: layout, sidebar, top bar, cards, colours, fonts, spacing, icons style, modals and wording style.
- Real data only. Name, level, pathway, strand progress, recent work, points, streak and leaderboard rows come from the signed-in account and saved Turso data through the worker. Use an honest empty state when there is no data yet.
- Features that have no saved data or backend yet (points, streak, chill corner, stories, pet shop, study circle, AI tutor) keep their place in the layout with a simple "coming soon" or empty message. Do not invent numbers or people.
- Videos may show real Numberock YouTube embeds in the modal if the links work. Keep the existing sign-in and sign-out.
