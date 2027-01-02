# Roadmap task list (TASK-051 to TASK-120)

This page makes the task list complete against the owner's roadmap do-list (74 items).
It keeps TASK-001 to TASK-050 as they are, adds new blocks for the roadmap items no task
covers yet, and sets the order. Set by the integrator on 1 January 2027.

How to read:
- Roadmap item numbers are the owner's do-list, 1 to 74.
- Existing tasks keep their numbers. New tasks are TASK-051 to TASK-120.
- Every roadmap item maps to at least one task (table below). Nothing is dropped.
- Each task block says what to build, when it is done, and what it needs on main first.
- Rules: docs/CODING_RULES.md, docs/AGENT_CONTEXT.md, One Room (4 tasks per room).

## 1. Coverage table: roadmap item -> task

| Item | Short name | Task |
| --- | --- | --- |
| 1 | Reviewer helper flags | 052 |
| 2 | Learning profile evidence | 013, 030, 037 |
| 3 | Admin edit question, withdraw topic | 019, 035, 053 |
| 4 | Flagged and reported at top of queue | 052 |
| 5 | Reviewer accounts, first topic live | 051, 034, 035 |
| 6 | Worked examples before practice | 054 |
| 7 | Bar model and picture tools | 055 |
| 8 | Basic hints and step feedback | 020, 056 |
| 9 | Diagnostic starting check | 057 |
| 10 | Adaptive selection with reason | 030, 058 |
| 11 | Re-check, transfer, retention live | 037, 059 |
| 12 | Daily practice, streak, badges | 060 |
| 13 | Student next steps page | 061 |
| 14 | Parent progress summary | 062 |
| 15 | Read-aloud, text size, keyboard | 038, 072 |
| 16 | Manual accessibility review | 071 |
| 17 | Privacy notice and terms | 063 |
| 18 | Child data policy, retention expiry | 046, 064 |
| 19 | Incident and safeguarding runbook | 065 |
| 20 | Repo private, answers not public | 066 |
| 21 | Backup D1 and prove restore | 041, 049, 067 |
| 22 | Rate-limit ids unique | 040, 068 |
| 23 | Alert thresholds and daily email | 047, 069 |
| 24 | Independent safety review | 070 |
| 25 | Release remaining P6 topics | 051, 052, 053, 073 |
| 26 | P5 question bank MVP | 074 |
| 27 | P4 question bank MVP | 075 |
| 28 | Wrong-answer report | 036 |
| 29 | Student doubt box | 076 |
| 30 | Pause and resume a lesson | 077 |
| 31 | Email service, weekly parent summary | 078 |
| 32 | Feedback pages | 079 |
| 33 | Account and role admin screen | 080 |
| 34 | Audit trail viewer | 081 |
| 35 | Parent onboarding guide | 082 |
| 36 | Help page, FAQ, support contact | 083 |
| 37 | Cost and free-tier usage watch | 084 |
| 38 | Pilot impact report | 085 |
| 39 | End-to-end browser tests, 4 roles | 039, 086 |
| 40 | Real phones and tablets | 087 |
| 41 | Printable worksheets and papers | 088 |
| 42 | Parent-assigned homework | 089 |
| 43 | Student pathways | 090 |
| 44 | Referral program, parents first | 091 |
| 45 | Student friends | 092 |
| 55 | AI tutor safe hints, cost limits | 121 |
| 46 | Teacher role and login | 093 |
| 47 | Classes, join codes, mapping | 094 |
| 48 | Assign topics with due dates | 095 |
| 49 | Class reports | 096 |
| 50 | Teacher-made pathways | 097 |
| 51 | Student messages teacher | 098 |
| 52 | Teacher guide and sample | 099 |
| 53 | Pick-question quizzes | 100 |
| 54 | Animated tutorials, video library | 106 |
| 56 | PSLE-style timed papers | 104 |
| 57 | Student-chosen study plan | 105 |
| 58 | Read-aloud scoring | 107 |
| 59 | Parent mobile app | 108 |
| 60 | School and cluster grouping | 102 |
| 61 | CSV import of class list | 101 |
| 62 | Multi-language support | 109 |
| 63 | P1 content, animated lessons | 110 |
| 64 | P2 content, animated lessons | 111 |
| 65 | P3 content, animated lessons | 112 |
| 66 | Class events and competitions | 103 |
| 67 | Other subjects (business case) | 113 |
| 68 | Live online classes (decision) | 114 |
| 69 | Points wallet | 115 |
| 70 | Games centre | 116 |
| 71 | Story unlocks | 117 |
| 72 | Virtual pets and rewards shop | 118 |
| 73 | Streak leaderboard | 119 |
| 74 | Monthly mystery gift | 120 |

## 2. Order of work

Order rule: fix what blocks a live learner first, then finish the P6 MVP on the unified API,
then the safety gates before the first real child, then release, then the next question banks,
then the rest in the owner's order. Games and rewards stay last.

### Phase 0 - done on main (reference only)
TASK-001 to TASK-018, 019, 020, 021, 023, 025, 026, 027, 028, 029, 030, 031, 032, 033, 034, 035, 036, 037, 040, 041, 042, 044, 045, 049, 052, 054, 057, 058, 060, 067, 106, 115, 116, 117, 118.

### Phase 1 - blockers and live gaps (start now, parallel)
1. TASK-020 tutor module (in progress, pilot lead). Roadmap 8.
2. TASK-022 Turso adapters for content, guardian, admin and learning (second coder).
3. TASK-024 MEDHORA read routes on the new Worker (pilot lead).
4. TASK-051 Sign-off crash and bulk topic approval. Roadmap 5. Needs 027.
5. TASK-066 Make the repository private. Roadmap 20. Owner action.

### Phase 2 - P6 MVP on the unified API
6. TASK-030 Learning engine to practice and checks. Needs 013, 014, 016, 027.
7. TASK-031 MEDHORA write routes. Needs 024.
8. TASK-040 Rate limits on every public route. Needs 023.
9. TASK-047 Monitoring dashboards and alerts. Needs 023.
10. TASK-029 Guardian and consent screens. Needs 023, 024.
11. TASK-032 Student screens on the unified API. Needs 031.
12. TASK-033 Parent and guardian screens. Needs 029.
13. TASK-034 Reviewer screens. Needs 031.
14. TASK-035 Admin screens. Needs 019, 031.
15. TASK-052 Reviewer helper flags, report order, queue order. Needs 027.
16. TASK-053 Admin edit question withdraws the topic. Needs 019, 031, 035.
17. TASK-056 Step feedback and one small hint. Needs 020, 032.
18. TASK-058 Adaptive next question with saved reason. Needs 030.
19. TASK-054 Worked examples before practice. Needs 022, 032.
20. TASK-055 Bar model and picture tools in questions. Needs 032.
21. TASK-057 Diagnostic starting check. Needs 030, 032.
22. TASK-059 Re-check, transfer, retention in the live flow. Needs 030, 037.
23. TASK-060 Daily practice with streak and badges. Needs 030, 032.
24. TASK-061 Student next steps page. Needs 032.
25. TASK-062 Parent monthly progress summary. Needs 030, 033.
   (TASK-036 report button, 037 mastery prompts, 038 accessibility pass, 050 tutor flags
    run in this phase as soon as their prerequisites land.)

### Phase 3 - safety gates before any real child (parallel with Phase 2)
26. TASK-063 Privacy notice and terms of use. Needs 033.
27. TASK-064 Child data policy and retention expiry. Needs 046.
28. TASK-065 Incident and safeguarding runbook.
29. TASK-067 Backup D1 and prove a restore. Needs 041, 049.
30. TASK-068 Confirm rate-limit ids are unique. Needs 040.
31. TASK-069 Alert thresholds and daily health email. Needs 047.
32. TASK-071 Manual accessibility review and fixes. Needs 032, 033, 038.
33. TASK-072 Read-aloud, text size, keyboard support. Needs 038.
34. TASK-070 Independent privacy, security and child-safety review. Needs 064, 065, 069, 072.
   Readiness stays NO-GO until the owner gives a written GO in this thread.

### Phase 4 - release P6, then P5, then P4
35. TASK-073 Review and release the remaining P6 topics. Needs 051, 052, 053, 070.
36. TASK-074 P5 question bank MVP. Needs 073.
37. TASK-075 P4 question bank MVP. Needs 074.
   TASK-043 (retire the pilot Worker and prototype folders) runs after 032, 034, 035.

### Phase 5 - parent and student features (owner's items 28 to 45, 55 to 58)
38. TASK-076 Student doubt box. Needs 020, 032, 052.
39. TASK-077 Pause and resume a lesson. Needs 032.
40. TASK-078 Email service and weekly parent summary. Needs 062.
41. TASK-079 Feedback pages. Needs 032, 033.
42. TASK-080 Account and role admin screen. Needs 035.
43. TASK-081 Audit trail viewer. Needs 019, 035.
44. TASK-082 Parent onboarding guide. Needs 033.
45. TASK-083 Help page, FAQ and support contact. Needs 032, 033, 035.
46. TASK-084 Cost and free-tier usage watch. Needs 047.
47. TASK-085 Pilot impact report. Needs 062.
48. TASK-086 End-to-end browser tests for the four roles. Needs 032, 033, 034, 035.
49. TASK-087 Test on real phones and tablets. Needs 086.
50. TASK-088 Printable worksheets and quiz papers. Needs 073.
51. TASK-089 Parent-assigned homework. Needs 033, 062.
52. TASK-090 Student pathways. Needs 059, 061.
53. TASK-091 Referral program for parents. Needs 080, 082.
54. TASK-121 AI tutor safe hints with cost limits. Needs 020, 050.
55. TASK-104 PSLE-style timed papers with review. Needs 073, 077.
56. TASK-105 Student-chosen study plan. Needs 058, 061.
57. TASK-106 Animated tutorials and video library. Needs 032.
58. TASK-107 Read-aloud scoring for spoken answers. Needs 072.

### Phase 6 - teacher features (owner's items 45 to 53, 60, 61, 66)
59. TASK-093 Teacher role and login. Needs 080.
60. TASK-094 Classes, join codes and student mapping. Needs 093.
61. TASK-095 Assign released topics with due dates (default 7 days). Needs 094, 073.
62. TASK-096 Class reports. Needs 095.
63. TASK-097 Teacher-made pathways. Needs 094, 090.
64. TASK-098 Student messages teacher, read-only parent view. Needs 094.
65. TASK-100 Pick-question quizzes and assessments. Needs 095.
66. TASK-101 CSV import of a class list. Needs 094.
67. TASK-102 School and cluster grouping. Needs 094.
68. TASK-103 Class events and competitions, effort only. Needs 096.
69. TASK-099 Teacher guide and training sample. Needs 095, 100.
70. TASK-092 Student friends (class only, both parents approve, stickers only). Needs 094, 033.

### Phase 7 - content growth and platform extras
71. TASK-110 P1 content with animations. Needs 106, 073.
72. TASK-111 P2 content with animations. Needs 110.
73. TASK-112 P3 content with animations. Needs 111.
74. TASK-109 Multi-language support. Needs 083.
75. TASK-108 Parent mobile app. Needs 062, 078.
76. TASK-113 Other subjects business case (decision only). Needs 085.
77. TASK-114 Live online classes decision (decision only). Needs 085.

### Phase 8 - points, games and rewards (last, as decided)
78. TASK-115 Points wallet. Needs 030, 032, 062.
79. TASK-116 Games centre with parent play limits. Needs 115.
80. TASK-117 Story unlocks. Needs 115.
81. TASK-118 Virtual pets and rewards shop. Needs 115.
82. TASK-119 Streak leaderboard, display names, parent opt-in. Needs 060, 115.
83. TASK-120 Monthly mystery gift for the top 5 streaks. Needs 119.

## 3. New task blocks

### TASK-051 - Sign-off crash and bulk topic approval (roadmap 5)
Build: find the cause of the "Service unavailable" crash on the sign-off page and fix it. Add one action that approves all questions in a topic for a reviewer (server route, role check, audit row per question, no partial pass on error).
Done when: a reviewer signs off one question and a whole topic without an error, and the audit trail shows every sign-off.
Needs: TASK-027 (done).

### TASK-052 - Reviewer helper and queue order (roadmap 1, 4)
Build: reviewer helper in api/content that flags duplicate questions (same stem or same answer set), hint leaks (answer visible in the hint) and answer mismatches (computed answer differs from the stored one). Per-topic report lists likely problems first. Review queue puts flagged and student-reported items above clean ones, with the reason shown.
Done when: a topic report lists likely problems first, and a flagged or reported question sits at the top of the reviewer queue.
Needs: TASK-027 (done).

### TASK-053 - Admin question edit withdraws the topic (roadmap 3)
Build: admin screen to edit a question in the live app. Saving an edit starts a new review pass for that question and withdraws its topic from release until it is reviewed again.
Done when: an admin fixes a question, the topic goes offline, and the new review pass is open.
Needs: TASK-019, 031, 035.

### TASK-054 - Worked examples before practice (roadmap 6)
Build: serve one worked example per topic from the database and show it to the student before practice starts.
Done when: a student opens a worked example for a topic before practising it.
Needs: TASK-022, 032.

### TASK-055 - Bar model and picture tools in questions (roadmap 7)
Build: draw bar models and simple pictures inside a question from data (add-only field), no image files.
Done when: a student sees a bar model inside a question and can answer it.
Needs: TASK-032.

### TASK-056 - Step feedback and one small hint (roadmap 8)
Build: a wrong answer shows which step went wrong and one small hint. Wire the tutor module behind its off flag. No full answer shown before the student tries again.
Done when: a wrong answer shows the wrong step and one hint, and the flag stays off by default.
Needs: TASK-020, 032.

### TASK-057 - Diagnostic starting check (roadmap 9)
Build: short starting check for a new student; the result sets a starting level per objective from the engine.
Done when: a new student finishes the check and practice starts from that level.
Needs: TASK-030, 032.

### TASK-058 - Adaptive next question with saved reason (roadmap 10)
Build: the engine picks the next objective, then the next question, and saves the reason with each pick.
Done when: the next question follows the profile and the reason is stored and readable by the parent view.
Needs: TASK-030.

### TASK-059 - Re-check, transfer and retention in the live flow (roadmap 11)
Build: wire the misconception re-check, transfer and spacing rules to real practice sessions.
Done when: tests show they change the next activity only for the right reasons.
Needs: TASK-030, 037.

### TASK-060 - Daily practice, streak and badges (roadmap 12)
Build: short daily task built from weak objectives, Singapore-time streak, simple badges. No ability ranking.
Done when: a student sees a daily task and keeps a streak across two days.
Needs: TASK-030, 032.

### TASK-061 - Student next steps page (roadmap 13)
Build: one page in plain words saying what to do next, no internal labels or codes.
Done when: a student sees what to do next without internal words.
Needs: TASK-032.

### TASK-062 - Parent monthly progress summary (roadmap 14)
Build: monthly plan for the parent from the child's own work: strengths, gaps, next goals. This completes the P6 MVP.
Done when: a parent sees strengths, gaps and next goals for the month.
Needs: TASK-030, 033.
Built: summary builder in `api/guardian/monthlySummary.ts` with the month window in
`monthlyWindow.ts` and the child-work port in `monthlySummaryPorts.ts`; route
`GET /api/guardian/monthly-summary` in `api/worker/routes/guardian.ts`. Tests:
`npm run test:guardian` and `npm run test:worker`. The parent screen still runs on the MEDHORA
Worker, so nothing shows it yet; see `api/guardian/REPORT.md`.

### TASK-063 - Privacy notice and terms of use (roadmap 17)
Build: write both pages and link them on every sign-in, parent and consent screen.
Done when: both are published and linked.
Needs: TASK-033.

### TASK-064 - Child data policy and retention expiry (roadmap 18)
Build: retention schedule per data type and a scheduled job that deletes or anonymises data after its date. Safety check runs before any delete.
Done when: old data expires on schedule and the job is tested.
Needs: TASK-046.
Built: schedule in `api/guardian/retentionPolicy.ts`, safety gate in `api/guardian/retentionSafety.ts`, daily
Worker tick in `api/worker/scheduled.ts`, policy in `docs/RETENTION_POLICY.md`. Tests: `npm run test:retention`.

### TASK-065 - Incident and safeguarding runbook (roadmap 19)
Build: written steps, contacts and who decides what for a data incident or a child-safety concern.
Done when: the runbook is on main, linked from README, and the owner and pilot lead confirm they know it.
Needs: none.

### TASK-066 - Repository private (roadmap 20)
Build: set the GitHub repo to private and check that question answers are no longer publicly readable.
Done when: the repo is private and an anonymous fetch of the repo and question data fails.
Needs: owner action.

### TASK-067 - Backup D1 and prove a restore (roadmap 21)
Build: run the backup guard, take a backup, restore it to a copy and check row counts and spot rows match.
Done when: a restore on a copy works and the result is written in the report.
Needs: TASK-041 (done), 049.

### TASK-068 - Rate-limit ids unique (roadmap 22)
Status: done, merged 2 January 2027 via PR #391.
Build: list every rate-limit id used in the app and the Cloudflare config, compare them, fix any clash.
Done when: the Cloudflare account shows no clash.
Needs: TASK-040.

### TASK-069 - Alert thresholds and daily health email (roadmap 23)
Build: daily health check email to the owner, alert above 5% errors or zero successful answers in 24 hours. Receiver and sender set from secrets.
Done when: a test alert arrives in the owner's mailbox.
Needs: TASK-047.

### TASK-070 - Independent privacy, security and child-safety review (roadmap 24)
Status: done, merged 2 January 2027 via PR #388.
Build: a review by someone who did not write the code, covering the policy, data flow, access, and the child-safety rules. Close every action it raises.
Done when: the review passes and its actions are closed; readiness stays NO-GO until the owner's written GO.
Needs: TASK-064, 065, 069, 072.

### TASK-071 - Manual accessibility review and fixes (roadmap 16)
Status: done, merged 2 January 2027 via PR #390.
Build: go through the main screens with keyboard, screen reader and zoom; fix what fails.
Done when: the main screens pass the review.
Needs: TASK-032, 033, 038.

### TASK-072 - Read-aloud, text size and keyboard use (roadmap 15)
Status: done, merged 2 January 2027 via PR #386.
Build: browser read-aloud on the main screens, a text size control, and full keyboard use.
Done when: the main screens support all three.
Needs: TASK-038.

### TASK-073 - Release the remaining P6 topics (roadmap 25)
Status: done, merged 2 January 2027 via PR #392.
Build: run the review and release process topic by topic, with the lighter rule (one reviewer check plus student reports).
Done when: all 23 topics are released, or a written plan covers the rest.
Needs: TASK-051, 052, 053, 070.

### TASK-074 - P5 question bank MVP (roadmap 26)
Build: author P5 questions where needed, review and release enough P5 topics for a P5 student to practise.
Done when: enough P5 topics are live.
Needs: TASK-073.

### TASK-075 - P4 question bank MVP (roadmap 27)
Build: same steps as P5 for P4.
Done when: enough P4 topics are live.
Needs: TASK-074.

### TASK-076 - Student doubt box (roadmap 29)
Status: done, merged 2 January 2027 via PR #395.
Build: a student asks a doubt; the tutor gives a safe hint; the doubt appears in the reviewer or admin list.
Done when: a doubt gets a safe hint and appears in the list.
Needs: TASK-020, 032, 052.

### TASK-077 - Pause and resume a lesson (roadmap 30)
Agent: OpenHands (2 January 2027 room)
Branch: `agent/openhands/task-077-pause-resume`
Status: in review
Build: save the place, hint and answer draft; a lesson resumes at the same task.
Done when: a lesson resumes at the same task, hint and answer draft.
Needs: TASK-032.

### TASK-078 - Email service and weekly parent summary (roadmap 31)
Build: one email provider behind an interface, templates, and a weekly parent summary from monthly data.
Done when: a parent gets the first weekly email.
Needs: TASK-062.

### TASK-079 - Feedback pages (roadmap 32)
Build: send feedback, my feedback, and the admin inbox with a reply.
Done when: an admin replies and the sender sees the reply.
Needs: TASK-032, 033.
Status: in review on `agent/openhands/task-079-feedback` (API side). Built in `api/admin/`: `feedback.ts` sends, lists a sender's own entries, lists the inbox and replies, `MemoryFeedbackStore` is the test adapter, `migrations/0001_feedback.sql` is add-only and unrun. A reply is saved with its audit line in one call, and the sender reads the reply from their own list. The screens wait for TASK-032 and TASK-033, both still in review.

### TASK-080 - Account and role admin screen (roadmap 33)
Build: admins approve, disable, set roles and manage accounts, with audit rows.
Done when: an admin can approve, disable and set roles from the screen.
Needs: TASK-035.

### TASK-081 - Audit trail viewer (roadmap 34)
Build: admin view of role, link, release and report changes.
Done when: an admin sees the change history with actor and time.
Needs: TASK-019, 035.

### TASK-082 - Parent onboarding guide (roadmap 35)
Status: done, merged 2 January 2027 via PR #394.
Build: short guide in the app for linking a child and giving consent.
Done when: a new parent completes link and consent without help.
Needs: TASK-033.

### TASK-083 - Help page, FAQ and support contact (roadmap 36)
Build: help page, FAQ and support contact, linked in every workspace.
Done when: they are published and linked in student, parent, reviewer and admin views.
Needs: TASK-032, 033, 035.

### TASK-084 - Cost and free-tier usage watch (roadmap 37)
Build: weekly report to admins of usage against free-tier limits.
Done when: an admin sees weekly use against the limits.
Needs: TASK-047.

### TASK-085 - Pilot impact report (roadmap 38)
Build: monthly report of use and learning gain.
Done when: a monthly report shows use and learning gain.
Needs: TASK-062.

### TASK-086 - End-to-end browser tests for the four roles (roadmap 39)
Build: one browser test per job: student, parent, reviewer, admin.
Done when: each job has a passing browser test in CI.
Needs: TASK-032, 033, 034, 035 (extends TASK-039).
Status: in review on `agent/openhands/task-086-four-role-e2e`. `scripts/medhora-e2e/` runs the real MEDHORA Worker over a throwaway SQLite file and serves the built screens; `tests/medhora-e2e/` has one job per file (student, parent, reviewer, admin) plus a phone-sized pass, with synthetic sign-in only. The `Medhora checks` CI job runs `npm run test:e2e:medhora`, which feeds `CI gate`. See `docs/medhora-browser-tests.md`.

### TASK-087 - Test on real phones and tablets (roadmap 40)
Build: run the main flows on real iOS and Android devices, fix what fails.
Done when: the main flows pass on real devices.
Needs: TASK-086.

### TASK-088 - Printable worksheets and quiz papers (roadmap 41)
Build: pick released topics and print a paper with an answer sheet.
Done when: a parent can print a paper with answers.
Needs: TASK-073.

### TASK-089 - Parent-assigned homework (roadmap 42)
Build: a parent assigns a released topic with a due date (default 7 days); the child sees it at the top.
Done when: a parent assigns a topic and the child sees it.
Needs: TASK-033, 062.

### TASK-090 - Student pathways (roadmap 43)
Build: an app-proposed route through steps; a required step finishes only when the evidence rule is met.
Done when: a required step finishes only when the evidence rule is met.
Needs: TASK-059, 061.
Status: in review on `agent/openhands/task-090-student-pathways`. Built in `api/learning/`: `pathwayPlan.ts` proposes the route, `pathwayEvidence.ts` decides whether a step's rule is met, `pathwayProgress.ts` finishes or skips a step, `PathwayStore` and `MemoryPathwayStore` hold it, `migrations/0002_learning_pathways.sql` is add-only and unrun. A required step refuses to finish on practice or generated evidence; only a released bank check counts. The HTTP route waits for TASK-030, whose `api/worker/routes/learning.ts` still answers 501.

### TASK-091 - Referral program for parents (roadmap 44)
Build: parent referral codes; state moves pending, qualified, rewarded (extra pilot months). Teachers join later.
Done when: a referral moves from pending to qualified to rewarded.
Needs: TASK-080, 082.

### TASK-121 - AI tutor safe hints with cost limits (roadmap 55)
Build: tutor hints with leak checks, per-student and per-day cost limits, kill switch.
Done when: hints pass the leak and cost checks.
Needs: TASK-020, 050.

### TASK-092 - Student friends (roadmap 45)
Build: friends inside one class only, both parents must approve, fixed stickers only, one shared weekly goal. No free text, no photos.
Done when: an approved pair shares a weekly goal and either parent can remove the link.
Needs: TASK-094, 033.

### TASK-093 - Teacher role and login (roadmap 46)
Build: teacher role, approved by an admin, and the teacher workspace shell.
Done when: a teacher signs in and sees the teacher workspace.
Needs: TASK-080.

### TASK-094 - Classes, join codes and student mapping (roadmap 47)
Build: a teacher creates a class, gets a join code; a student joins it; the teacher sees the roster.
Done when: a teacher creates a class and a student joins it.
Needs: TASK-093.

### TASK-095 - Assign released topics with due dates (roadmap 48)
Build: assign a released topic to a class or chosen students, default 7 days; the student sees it at the top of the list.
Done when: a student sees the assignment at the top of the topic list.
Needs: TASK-094, 073.

### TASK-096 - Class reports (roadmap 49)
Build: who started, who needs help, which objectives need class practice. Effort and progress only, no ability ranking.
Done when: a teacher sees the three views for a class.
Needs: TASK-095.

### TASK-097 - Teacher-made pathways (roadmap 50)
Build: a teacher sets steps for a class; a required step finishes by the evidence rule.
Done when: a teacher sets the steps and a required step finishes by the rule.
Needs: TASK-094, 090.

### TASK-098 - Student messages teacher (roadmap 51)
Build: text only, inside the class link, with a read-only parent view. No attachments, no outside contact.
Done when: a student asks, a teacher replies, and a parent can read it.
Needs: TASK-094.

### TASK-099 - Teacher guide and training sample (roadmap 52)
Build: a guide and a sample class for a new teacher.
Done when: a new teacher can run a class alone.
Needs: TASK-095, 100.

### TASK-100 - Pick-question quizzes and assessments (roadmap 53)
Build: a teacher picks questions from released topics and assigns a quiz to a class.
Done when: a teacher picks questions and assigns a quiz, and students see it.
Needs: TASK-095.

### TASK-101 - CSV import of a class list (roadmap 61)
Build: teacher uploads a CSV; accounts are created and mapped to the class; bad rows are reported, not half-created.
Done when: a teacher uploads a list and the accounts are created.
Needs: TASK-094.

### TASK-102 - School and cluster grouping for admins (roadmap 60)
Build: admin groups classes by school and cluster.
Done when: an admin can group classes by school.
Needs: TASK-094.

### TASK-103 - Class events and competitions (roadmap 66)
Build: class events scored on participation and effort only. No ability ranking.
Done when: a class event runs and shows effort only.
Needs: TASK-096.

### TASK-104 - PSLE-style timed papers with review (roadmap 56)
Build: a timed paper from released topics, then a review of the mistakes.
Done when: a student finishes a paper and reviews the mistakes.
Needs: TASK-073, 077.

### TASK-105 - Student-chosen study plan (roadmap 57)
Status: done, merged 2 January 2027 via PR #400.
Build: a student picks a focus and the app builds a plan from the engine.
Done when: a student picks a focus and gets a plan.
Needs: TASK-058, 061.

### TASK-106 - Animated tutorials and video library (roadmap 54)
Build: short animated tutorials per topic, hosted outside the repo, listed in the app.
Done when: the first topic videos are live for students.
Needs: TASK-032.

### TASK-107 - Read-aloud scoring for spoken answers (roadmap 58)
Status: done, merged 2 January 2027 via PR #387.
Build: spoken answers scored on device or by the approved service, with a clear fallback.
Done when: a spoken answer is scored.
Needs: TASK-072.

### TASK-108 - Parent mobile app (roadmap 59)
Build: parent app with the summary and action approvals.
Done when: a parent sees the summary and approves actions in the app.
Needs: TASK-062, 078.

### TASK-109 - Multi-language support (roadmap 62)
Build: text catalogue and a second language in the pilot screens.
Done when: a second language is live in the pilot screens.
Needs: TASK-083.

### TASK-110 - P1 content with animated lessons (roadmap 63)
Build: P1 topics in the new lesson style with animations.
Done when: enough P1 topics are live with the new lesson style.
Needs: TASK-106, 073.

### TASK-111 - P2 content with animated lessons (roadmap 64)
Build: same as P1 for P2.
Done when: enough P2 topics are live with the new lesson style.
Needs: TASK-110.

### TASK-112 - P3 content with animated lessons (roadmap 65)
Build: same as P1 for P3.
Done when: enough P3 topics are live with the new lesson style.
Needs: TASK-111.

### TASK-113 - Other subjects business case (roadmap 67)
Build: a written business case. Decision only, no code.
Done when: a business case exists and the owner decides.
Needs: TASK-085.

### TASK-114 - Live online classes decision (roadmap 68)
Build: a written class model and cost. Decision only, no code.
Done when: a class model is agreed.
Needs: TASK-085.

### TASK-115 - Points wallet (roadmap 69)
Build: points earned by real practice and daily tasks, saved on completion, visible to the child and the parent.
Done when: points are saved after a completed practice and the parent can see them.
Needs: TASK-030, 032, 062.
Status: done, merged 2 January 2027 via PR #362. See `docs/tasks/TASK-115-118-STUDENT-WORLD.md`.

### TASK-116 - Games centre (roadmap 70)
Build: short maths games bought with points; parent sets play limits.
Done when: a student plays a game with earned points and the limit holds.
Needs: TASK-115.
Status: done, merged 2 January 2027 via PR #362. See `docs/tasks/TASK-115-118-STUDENT-WORLD.md`.

### TASK-117 - Story unlocks (roadmap 71)
Build: short maths stories unlocked with points.
Done when: a student unlocks a story with points.
Needs: TASK-115.
Status: done, merged 2 January 2027 via PR #362. See `docs/tasks/TASK-115-118-STUDENT-WORLD.md`.

### TASK-118 - Virtual pets and rewards shop (roadmap 72)
Build: spend points on pets and items.
Done when: earned points can be spent.
Needs: TASK-115.
Status: done, merged 2 January 2027 via PR #362. See `docs/tasks/TASK-115-118-STUDENT-WORLD.md`.

### TASK-119 - Streak leaderboard (roadmap 73)
Status: done, merged 2 January 2027 via PR #401.
Build: rank by streak only, display names only, only for children whose parent opted in. No ability scores.
Done when: a student climbs the board by keeping a streak.
Needs: TASK-060, 115.

### TASK-120 - Monthly mystery gift (roadmap 74)
Build: admin sees the monthly top 5 on the streak board and arranges the gift with each parent. No child contact details shown.
Done when: the first monthly top 5 is chosen and the gifts are arranged.
Needs: TASK-119.

### TASK-121 - Study circle (proposed, needs owner approval)
Build: a class study circle where learners join with a teacher's code, run saved focus blocks and
send ready-made cheers. Weekly minutes are shared as a circle total only.
Done when: a learner joins a circle, finishes a focus block and the minutes and points are saved.
Needs: TASK-115.
Status: done, merged 2 January 2027 via PR #362 (implemented with TASK-115 to 118).
This number is a proposal from the coding room, not an owner decision.

## 4. Order validation and iteration rounds

### Round 1 - map every item, keep the owner's order
Mapped all 74 roadmap items to tasks. Found gaps:
- Items 1, 4, 6, 7, 9, 12, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 40 to 74 had no task.
- Item 5 (first topic live) had no task for the sign-off crash and bulk approval that block it.
- Items 28, 39 and 15, 16 were partly covered by TASK-036, 039 and 038.
Problem with the raw order: roadmap item 5 (release a topic) comes before the new API is wired,
item 3 (admin edit) comes before the write routes and admin screens exist, and item 8 (hints)
comes before the tutor module is merged. Following the owner's order literally would block
three tasks on code that does not exist yet.

### Round 2 - reorder by real dependency
- Moved the API wiring (022, 024, 030, 031) before the screens and before everything that needs a
  live database row.
- Moved the sign-off crash fix (051) to Phase 1 because it blocks the first release and is a
  live bug the owner already approved.
- Moved the repository privacy step (066) to Phase 1: public answer data is a safety issue and
  does not wait for code.
- Moved the safety gates (063, 064, 065, 067, 068, 069, 070, 071) to run in parallel with
  Phase 2, before any release to real children and before the independent review.
- Split the worker-heavy features into one task each (parent summary from 062, email from 078)
  so no task needs two rooms at once.
- Kept one job per function: the reviewer helper (052) is separate from the reviewer screens
  (034) and from release (073).

### Round 3 - check the chain end to end
- Checked every task lists a prerequisite that appears earlier in the order, or is already done.
  Fixed TASK-070 to wait on 072 and on 069; fixed TASK-110 to wait on 106; fixed TASK-097 to
  wait on 090.
- Checked the owner's fixed decisions: repo private first (066 early); P6 MVP then P5 then P4
  (073, 074, 075); P1 to P3 after animation work (110 to 112 after 106); games and rewards last
  (115 to 120); teacher work after student and parent work (Phase 6); streak leaderboard ranks
  streak only with parent opt-in (119); default assignment 7 days (089, 095); English only in
  the pilot (109 late); no child address or phone anywhere (098, 120 state it).
- Checked that readiness stays NO-GO until the owner's written GO after TASK-070.
- Checked size: 120 tasks in total, 70 new. Each new task fits one room slot; rooms close
  after 4 tasks as before.

### Verdict
The order makes sense after Round 3. The only place it leaves the owner's literal order is
deliberate: technical prerequisites and safety gates come first. Every roadmap item is still
covered, in the owner's relative order wherever the code allows it.
