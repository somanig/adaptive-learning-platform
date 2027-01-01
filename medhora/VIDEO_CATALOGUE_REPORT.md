# Topic video catalogue report

## Scope
Adds a topic-specific video card beneath the selected topic on the live MEDHORA Practice page. One or more lesson links are displayed only for an exact grade, pathway and topic key. Combined topics can show multiple subtopic lessons. Topics without a verified match remain on Coming soon. A video is shared across grades or pathways only where its underlying concept is directly relevant.

## Files
| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `medhora/src/components/TopicVideo.tsx` | Added | Exact topic-to-video mapping and accessible video card | 357 | `medhora/tests/topicVideo.test.ts` |
| `medhora/src/components/TopicVideo.css` | Added | Responsive video-card styling | 114 | Visual review required |
| `medhora/src/pages/PracticePage.tsx` | Changed | Mounts the topic video card below selected topic metadata | 739 | `medhora/tests/topicVideo.test.ts` |
| `medhora/tests/topicVideo.test.ts` | Added | Verifies mappings, pathway isolation, multi-video topics and all curriculum topic states | 257 | itself |
| `medhora/VIDEO_CATALOGUE_REPORT.md` | Added | Change and verification record | 34 | n/a |

## Catalogue
41 of 85 curriculum topic/pathway combinations have verified matching videos. The remaining 44 show Coming soon. Mappings cover P1 Numbers up to 100, Addition and Subtraction, Multiplication and Division, Money and 2D Shapes; P2 Fraction of a Whole, Multiplication and Division, Money, Time and 3D Shapes; P3 Numbers up to 10 000, Multiplication and Division, Equivalent Fractions and Area and Perimeter; P4 Addition and Subtraction, Multiplication and Division, Mixed Numbers and Improper Fractions, Factors and Multiples, Area and Perimeter and Angles; P5 Standard Numbers up to 10 million, Four Operations, Rate, Triangle, Area of Triangle and Volume of Cube and Cuboid; P5 Foundation Numbers up to 10 million, Equivalent Fractions, Mixed Numbers and Improper Fractions and Volume of Cube and Cuboid; P6 Standard Four Operations, Percentage, Ratio, Algebra, Area and Circumference of Circle, Special Quadrilaterals and Average of a Set of Data; P6 Foundation Fraction and Division, Area of Triangle, Volume of Cube and Cuboid and Average of a Set of Data.

Some lessons are shared across pathways or levels when the same concept is taught, such as whole-number place value, equivalent fractions, mixed-number conversion, triangle area, cube/cuboid volume and average. Other mappings remain pathway-specific. Multi-part topics can show separate links for their component skills.

## Video sources
- Practicle Math: Primary 1 number bonds and mixed operations, Primary 4 factors/mixed-number conversion/multiplication, Primary 5 place value, order of operations, rate and triangle-area problem solving.
- NUMBEROCK: Primary 1 2D shapes; Primary 2 fractions and 3D shapes; Primary 3/P5 Foundation equivalent fractions; Primary 6 ratios.
- Maths Made Easy: Primary 1 multiplication and division, Primary 3 numbers to 10,000 and division, Primary 4 addition/subtraction.
- Singapore Spontaneous Math: Primary 1 numbers to 100 and money; Primary 2 money and time.
- Home Campus: Primary 5 triangle properties and volume; Primary 6 algebra, percentage, circle area/circumference, special quadrilaterals, average and fraction division.

## Checks
- Automated tests now assert 41 available topic/pathway mappings and lookup coverage for all 85 curriculum topic/pathway combinations, including multiple links on combined topics. Not run locally.
- MEDHORA lint, typecheck, Vitest and production build: not run because the GitHub connector does not provide a local Node workspace and the container could not reach GitHub to clone the repository.
- CI gate: pending GitHub Actions.
- No packages changed.
- No database, migrations, production data, deployment or live service touched.
- No merge performed. The PR branch remains two commits behind main; per repository rules, main was not merged into the task branch.
