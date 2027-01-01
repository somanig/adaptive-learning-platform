# Topic video catalogue report

## Scope
Adds a topic-specific video card beneath the selected topic on the live MEDHORA Practice page. A lesson is displayed only for an exact grade, pathway and topic key. Topics without a verified match remain on Coming soon. Two lessons are intentionally shared across pathways only where the underlying topic is the same: P5 volume and P6 average.

## Files
| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `medhora/src/components/TopicVideo.tsx` | Added | Exact topic-to-video mapping and accessible video card | 218 | `medhora/tests/topicVideo.test.ts` |
| `medhora/src/components/TopicVideo.css` | Added | Responsive video-card styling | 110 | Visual review required |
| `medhora/src/pages/PracticePage.tsx` | Changed | Mounts the topic video card below selected topic metadata | 739 | `medhora/tests/topicVideo.test.ts` |
| `medhora/tests/topicVideo.test.ts` | Added | Verifies mappings, pathway isolation, intentional shared lessons and all curriculum topic states | 168 | itself |
| `medhora/VIDEO_CATALOGUE_REPORT.md` | Added | Change and verification record | 34 | n/a |

## Catalogue
22 of 85 curriculum topic/pathway combinations have verified matching videos. The remaining 63 show Coming soon. Mappings cover P1 Numbers up to 100, Addition and Subtraction, and Money; P2 Fraction of a Whole, Time, Money and 3D Shapes; P3 Numbers up to 10 000 and Area and Perimeter; P4 Factors and Multiples; P5 Standard Rate, Triangle, Area of Triangle and Volume of Cube and Cuboid; P5 Foundation Volume of Cube and Cuboid; P6 Standard Algebra, Percentage, Ratio, Special Quadrilaterals and Average of a Set of Data; P6 Foundation Fraction and Division and Average of a Set of Data.

The same P5 volume lesson and P6 average lesson are shared between pathways because the underlying concepts match. Other pathway mappings remain separate. No unrelated lesson is substituted.

## Video sources
- Practicle Math: Primary 1 number bonds, Primary 4 factors, Primary 5 rate and triangle-area problem solving.
- NUMBEROCK: Primary 2 fractions and 3D shapes; Primary 6 ratios.
- Maths Made Easy: Primary 3 numbers to 10,000 and area/perimeter.
- Singapore Spontaneous Math: Primary 1 numbers to 100 and money; Primary 2 money and time.
- Home Campus: Primary 5 triangle properties and volume; Primary 6 algebra, percentage, special quadrilaterals, average and fraction division.

## Checks
- Automated tests now assert 22 available mappings and lookup coverage for all 85 curriculum topic/pathway combinations. Not run locally.
- MEDHORA lint, typecheck, Vitest and production build: not run because the GitHub connector does not provide a local Node workspace and the container could not reach GitHub to clone the repository.
- CI gate: pending GitHub Actions.
- No packages changed.
- No database, migrations, production data, deployment or live service touched.
- No merge performed. The PR branch remains two commits behind main; per repository rules, main was not merged into the task branch.
