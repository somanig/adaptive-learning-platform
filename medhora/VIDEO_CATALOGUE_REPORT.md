# Topic video catalogue report

## Scope
Adds an accessible, responsive topic video card beneath the selected topic on the MEDHORA Practice page. It displays one or more lesson links for an exact grade, pathway and topic key. Combined topics can show separate subtopic lessons. All current curriculum topic/pathway combinations have a matching catalogue entry.

## Files
| File | Change | Purpose | Lines now | Tests covering it |
|---|---|---|---:|---|
| `medhora/src/components/TopicVideo.tsx` | Added | Exact topic-to-video mapping, multi-link lessons and accessible video card | 683 | `medhora/tests/topicVideo.test.ts` |
| `medhora/src/components/TopicVideo.css` | Added | Responsive video-card styling and stacked lesson links | 114 | Visual review required |
| `medhora/src/pages/PracticePage.tsx` | Changed | Mounts the topic video card below selected topic metadata | 739 | `medhora/tests/topicVideo.test.ts` |
| `medhora/tests/topicVideo.test.ts` | Added | Verifies mappings, pathway handling, multi-video topics and all curriculum combinations | 451 | itself |
| `medhora/VIDEO_CATALOGUE_REPORT.md` | Added | Change and verification record | 38 | n/a |

## Catalogue coverage
85 of 85 curriculum topic/pathway combinations now have at least one video link. There are 95 video links across those 85 entries, because combined topics can contain multiple subtopic videos. P1–P4 use the common pathway; P5 and P6 Standard/Foundation are mapped separately where the learning objectives differ. Some foundational concepts share a video across grades or pathways when the lesson directly matches both.

The catalogue includes number and operation topics, fractions, decimals, percentages, rate, time, measurement, geometry, data handling, algebra, ratio, volume, and PSLE-style worked examples. The automated test asserts 85 curriculum combinations and 85 available topic states.

## Sources
- NUMBEROCK: animated lessons for shapes, fractions, equivalent fractions, graphs, angles, ratios and decimals.
- Matholia: short Singapore-pedagogy videos for measurement, time, picture graphs and number concepts.
- Singapore Spontaneous Math: Singapore Primary lessons for number, operations, measurement, geometry and data handling.
- Home Campus: Singapore Primary lessons for algebra, percentages, geometry, measurement, fractions and averages.
- Practicle Math and Maths Made Easy: worked Singapore Primary examples and problem-solving lessons.
- Other topic-specific sources: iMatter SG, Education Galaxy, Tambuwal Maths Class, Lim Yu Su, Nithin Academy, SAM n Philz Club and Singapore Math Guru.

## Important content note
The catalogue is complete in terms of topic coverage, but the videos are from third-party educators and vary in length, animation style and teaching approach. Not every link is as short or song-based as NUMBEROCK. MEDHORA's original AI-generated animated explanations remain a separate future feature; these links are the current starter library, not AI-generated MEDHORA videos.

## Checks and release status
- Automated tests are written to assert all 85 topic/pathway combinations are available and all 95 lesson URLs are valid YouTube watch URLs. Tests have not been run locally.
- MEDHORA lint, typecheck, Vitest and production build have not been run because the connected GitHub workspace provides repository editing but no local Node runtime; the container could not clone the repository because network DNS was unavailable.
- No successful GitHub Actions run is visible for the latest head commit.
- No dependencies changed.
- No database, migrations, production data, live service or deployment touched.
- No merge or deployment performed. This final task branch was created from the latest main and is five commits ahead with no commits behind; the draft PR still requires verification and review.
