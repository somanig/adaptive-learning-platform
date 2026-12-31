# NovaStudy cover page reference (visual direction for Medhora)

Owner supplied a full working HTML page (NovaStudy) plus a screenshot of its hero. Goal for Medhora: 90 percent the same look and feel, with Medhora name, brand and true content. This file keeps the design tokens and section recipe. No fake copy is carried over.

## Design tokens

- Background page: #FAF9FF (porcelain). Dark text: #0F172A, deep purple text: #1E103C (midnight).
- Brand violet: #6D28D9, bright violet: #7C3AED, lavender #C4B5FD, lavender mist #EDE9FE, lavender pale #DDD6FE.
- Borders: #E2E0F0. Muted text: #475569. Soft text: #64748B.
- Fonts: body Inter (300 to 700), display Plus Jakarta Sans (500 to 800). Headline letter spacing -0.035em, line height 1.06.
- Page background layer: fixed. White to #FAF9FF to #F4F1FF vertical gradient. Soft radial dot grid (violet at 11 percent, 1px dots, 28px spacing), masked by an ellipse at 50% 25%. Three huge blurred blobs: lavender mist top left, lavender pale top right, pale slate bottom, 120 to 140px blur, slow drifting animations (16s and 20s, alternate).

## Key styles

- Glass nav: sticky top, rgba(255,255,255,.78), blur 20px, 1px bottom border #E2E0F0, height 72px.
- Glass panel: rgba(255,255,255,.84), blur 18px, 1px #E2E0F0 border, soft violet shadow.
- Bento card: white 0.88, 1px border, radius 24px (rounded-3xl), 28 to 32px padding. Hover lifts 3px, border turns lavender, shadow deepens, and a radial lavender spotlight follows the mouse (CSS variable --mouse-x, --mouse-y).
- Primary button: pill, gradient 135deg #1E103C 0%, #4C1D95 55%, #6D28D9 100%, violet glow shadow, hover lifts 1px and brightens.
- Secondary button: white pill, 1px #E2E0F0 border, dark text, hover lavender mist tint.
- Hero gradient text: 135deg #1E103C, #6D28D9 52%, #7C3AED 85%, #9333EA.
- Dashboard preview: perspective 1600px, rotateX(5deg), white card, radius 24px, top bar with three dots and segmented tabs, straightens on hover. Inner panels are white with 1px border radius 16px, soft shadows, line area chart in violet gradient, thin progress bars, ring gauge.
- Scroll reveal: opacity 0 to 1, translateY 22px to 0, 0.7s ease.
- FAQ accordion: grid-template-rows 0fr to 1fr, 0.35s. Plus sign rotates 45 degrees. Open item gets lavender border.
- Scrollbar 8px, thumb #D8D2EB, hover lavender.

## Section order and layout

1. Sticky glass navbar. Left: rounded square violet gradient logo mark (four point star) plus wordmark, second half of name in violet. Centre: pill container with white 80% fill, 1px border, links Features, How It Works, Results, FAQ. Right: text link Sign In and primary pill Create Account. Mobile: hamburger opens a white drawer with links and two buttons.
2. Hero, centred, max width about 56rem (960px), top padding 10rem. Small pill badge with pulsing violet dot and arrow. Huge two line headline (4.5rem desktop): first line in midnight, second line in gradient. One paragraph in muted slate, max width 42rem. Two pill buttons in a row, primary with arrow, then white Sign In. Below, thin top border and a small uppercase proof row. For Medhora this proof row must be true facts, for example: Primary 1 to Primary 6, Standard and Foundation, 288 learning objectives, MOE primary mathematics. No invented user counts or school logos.
3. Dashboard preview under hero, max width 64rem. Replace the NovaStudy content with an example Medhora practice screen, clearly marked as an example. Tabs: Practice, Progress, Levels. Show a real algebra question example, answer field, step feedback, and a small progress card. No fake 18.4 hours or GPA.
4. Bento features, max width 80rem. Section label in small violet uppercase, big two line heading, one line paragraph. Grid of 6 columns: one wide card spanning 4 (with a before and after mini visual), then small cards spanning 2 each. Medhora cards: adaptive practice, instant marking with steps, topic by topic coverage, Primary 1 to 6 levels, Standard and Foundation pathways, progress that follows the child. A flipped flashcard card is a nice interactive touch if it shows a real Medhora question.
5. Three step workflow. Centred label and heading. Three glass panels with number chips 01, 02, 03 and a faint connecting line on desktop. Steps: create account and pick level, practise one topic at a time, see progress and choose the next topic.
6. Numbers band. Three glass panels, large gradient numbers and one line label each. Only true numbers: 288 objectives, 6 primary levels, 2 pathways for P5 and P6. Then, if there are no real quotes yet, leave testimonials out. Do not invent people.
7. FAQ accordion, max width 48rem, centred heading, five questions about access, levels and pathways, question types, who can use it, and data and privacy. Short honest answers.
8. Closing banner: rounded 36px box, lavender border, diagonal lavender mist to white to very pale violet gradient, blurred blob at top, centred heading, one line, primary button, one small note.
9. Footer: white 80%, top border. Brand column with short line, Product links, Legal links, and one more real column such as Levels or Contact. Bottom row with copyright and one tagline. No fake newsletter form.

## Motion and accessibility

- Smooth scroll. Respect prefers-reduced-motion for the drifting blobs and reveals.
- Keyboard focus rings visible. All buttons and links work. No dead buttons or placeholder forms.
- Works at 390px width: nav collapses to drawer, hero text scales to 2.25rem, buttons stack full width, cards stack in one column.
- No Tailwind CDN in production. Recreate styles in the Medhora app CSS with the existing React setup.

## Rules for Medhora

- Brand name is MEDHORA, same logo mark if one exists in the app; otherwise the four point star mark in violet gradient.
- True product only: MOE Primary Mathematics, P1 to P6, Standard and Foundation, 288 objectives, adaptive practice, instant marking, step by step answers, free pilot.
- Remove NovaStudy words and fake claims: AI Sync, 50,000 students, MIT, Stanford, NUS, Oxford, ETH, 4.9/5, 3.2x, 50K+, 3.92 GPA, app store rating, testimonials, Apple sign-in, newsletter, offline mode, study groups, GPA predictor, AI note summary, .edu discount.
- Use the real Firebase Google and email sign-in. Keep the auth logic untouched.
