# Topic video catalogue report

## Scope
Adds a topic-specific video card to the live MEDHORA practice page. A lesson is shown only when its grade, pathway and topic key match exactly. Unverified or mismatched topics remain marked as coming soon; videos are not reused between P5/P6 Standard and Foundation.

## Files
| File | Change | Purpose | Lines | Tests |
|---|---|---|---:|---|
| `medhora/src/components/TopicVideo.tsx` | Added | Exact topic-to-video mapping and accessible video card | 140 | `medhora/tests/topicVideo.test.ts` |
| `medhora/src/components/TopicVideo.css` | Added | Responsive video-card styling | 110 | Visual review required |
| `medhora/src/pages/PracticePage.tsx` | Changed | Mounts the topic video card beneath the selected topic metadata | existing | `medhora/tests/topicVideo.test.ts` |
| `medhora/tests/topicVideo.test.ts` | Added | Verifies mappings, pathway isolation and all curriculum topic states | 103 | itself |
| `medhora/VIDEO_CATALOGUE_REPORT.md` | Added | Change and verification record | 23 | n/a |

## Catalogue
Nine exact mappings are included: P1 Addition and Subtraction; P2 Fraction of a Whole and 3D Shapes; P3 Numbers up to 10 000 and Area and Perimeter; P5 Standard Rate and Area of Triangle; P6 Standard Algebra and Ratio. The catalogue covers the lookup state for all 85 curriculum topic/pathway combinations, but only nine currently have a verified exact video. The other 76 correctly show Coming soon.

## Checks
- Curriculum topic/pathway coverage: encoded in the test; not run in this environment.
- MEDHORA lint, typecheck, Vitest and production build: not run; the GitHub connector can edit repository files but does not provide a local Node workspace.
- CI gate: pending the pull request.
- No package changes.
- No database, migration, live deployment or production data touched.
- No merge performed.
