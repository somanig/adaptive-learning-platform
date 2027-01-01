# Question Bank Query Report (TASK-048)

## Scope
This report covers the content-review and question-bank queries in `medhora/worker/`. Only files under `medhora/` were changed. Migration `migrations/0010_question_bank_indexes.sql` adds indexes only (`CREATE INDEX IF NOT EXISTS`).

## Queries reviewed

| # | Name | Exact SQL (from worker) | Table(s) |
|---|------|--------------------------|----------|
| 1 | loadTopic | `SELECT id,digest,objective_json,question_count,release_digest,published_by,published_at FROM topics WHERE id=?` | topics |
| 2 | loadQuestions | `SELECT id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example,content_review_pass FROM questions WHERE topic_id=? ORDER BY ordinal, id` | questions |
| 3 | loadSignoffs | `SELECT question_id,topic_id,review_pass,content_hash,decision,comment,reviewer_uid,created_at FROM question_signoffs WHERE topic_id=? ORDER BY question_id, review_pass DESC` | question_signoffs |
| 4 | getReviewerQueueStatus count | `SELECT count(*) AS count FROM questions q JOIN topics t ON t.id=q.topic_id WHERE t.id=? AND q.digest=t.digest AND q.valid=1 AND NOT EXISTS(SELECT 1 FROM reviews r WHERE r.question_id=q.id AND r.digest=t.digest AND r.dimension=? AND r.uid=?)` | questions, topics, reviews |
| 5 | getReviewerQueueStatus next | `SELECT q.ordinal FROM questions q JOIN topics t ON t.id=q.topic_id WHERE t.id=? AND q.digest=t.digest AND q.valid=1 AND NOT EXISTS(...reviews...) ORDER BY q.ordinal LIMIT 1` | questions, topics, reviews |
| 6 | getReviewPage | `SELECT q.id,q.review_json,t.digest,t.objective_json,t.question_count,t.release_digest FROM questions q JOIN topics t ON t.id=q.topic_id WHERE t.id=? AND q.ordinal=? AND q.digest=t.digest` | questions, topics |
| 7 | listTopicReleaseGates | `SELECT id,digest,objective_json,question_count,release_digest,published_by,published_at FROM topics ORDER BY id` | topics |
| 8 | GATE_STATS_SQL | `SELECT q.topic_id, COUNT(*), ... FROM questions q JOIN topics t ON t.id=q.topic_id LEFT JOIN question_signoffs s ON s.question_id=q.id AND s.review_pass=q.content_review_pass GROUP BY q.topic_id` | questions, topics, question_signoffs |
| 9 | released-topic read | `SELECT id,digest,objective_json,question_count,release_digest FROM topics WHERE release_digest = digest` | topics |
| 10 | curriculum by level/pathway | `SELECT id, subject, level, pathway, content_strand, sub_strand, topic, objective_code, objective_text, notes FROM curriculum WHERE level = ? AND pathway = ?` | curriculum |

Queries that filter by a topic id or level/pathway and would otherwise scan a whole table at one million rows: #2, #3, #4, #5, #6, #10. Query #8 aggregates all questions by design (full scan expected). Query #9 compares two columns of the same row (full scan expected).

## Indexes added (0010)

- `idx_questions_topic_ordinal_id` on `questions(topic_id, ordinal, id)`
- `idx_questions_topic_digest` on `questions(topic_id, digest)`
- `idx_questions_topic_valid_ordinal` on `questions(topic_id, valid, ordinal)`
- `idx_question_signoffs_topic_question_pass` on `question_signoffs(topic_id, question_id, review_pass DESC)`
- `idx_topics_release_digest` on `topics(release_digest, digest)`
- `idx_curriculum_level_pathway` on `curriculum(level, pathway, id)`

## Benchmark
Script: `medhora/scripts/benchmark-question-bank.mjs`. It builds a scratch `file:` libSQL database in the OS temp directory, applies migrations 0001-0009, seeds 1,000,000 questions across 1,000 topics, times each query (best of 3 runs), runs `EXPLAIN QUERY PLAN`, then applies migration 0010 and repeats. The live Turso database is never touched.

Seed time: 25,524 ms. Index creation time: 5,299 ms.

### Plans and timings

| Query | Without 0010 plan | Without (ms) | With 0010 plan | With (ms) |
|-------|-------------------|--------------|----------------|-----------|
| loadTopic | SEARCH topics USING INDEX sqlite_autoindex_topics_1 (id=?) | 0.13 | SEARCH topics USING INDEX sqlite_autoindex_topics_1 (id=?) | 0.09 |
| loadQuestions | SEARCH questions USING INDEX questions_topic_ordinal (topic_id=?) USE TEMP B-TREE FOR RIGHT PART OF ORDER BY | 13.65 | SEARCH questions USING INDEX idx_questions_topic_ordinal_id (topic_id=?) | 13.26 |
| loadSignoffs | SEARCH question_signoffs USING INDEX question_signoffs_topic (topic_id=?) USE TEMP B-TREE FOR ORDER BY | 0.17 | SEARCH question_signoffs USING INDEX idx_question_signoffs_topic_question_pass (topic_id=?) | 0.11 |
| getReviewerQueueStatus count | SEARCH q USING INDEX questions_topic_ordinal (topic_id=?) | 0.82 | SEARCH q USING INDEX idx_questions_topic_digest (topic_id=? AND digest=?) | 0.67 |
| getReviewerQueueStatus next | SEARCH q USING INDEX questions_topic_ordinal (topic_id=?) | 0.11 | SEARCH q USING INDEX idx_questions_topic_valid_ordinal (topic_id=? AND valid=?) | 0.14 |
| getReviewPage | SEARCH q USING INDEX questions_topic_ordinal (topic_id=? AND ordinal=? AND digest=?) | 0.15 | SEARCH q USING INDEX questions_topic_ordinal (topic_id=? AND ordinal=? AND digest=?) | 0.17 |
| listTopicReleaseGates | SCAN topics USING INDEX sqlite_autoindex_topics_1 | 9.17 | SCAN topics USING INDEX sqlite_autoindex_topics_1 | 8.44 |
| released-topic read | SCAN topics | 0.18 | SCAN topics | 0.13 |
| curriculum by level/pathway | SCAN curriculum | 0.19 | SEARCH curriculum USING INDEX idx_curriculum_level_pathway (level=? AND pathway=?) | 0.22 |

### Main question-pick query
The main question-pick query is `loadQuestions` (`questions WHERE topic_id=? ORDER BY ordinal, id`). With migration 0010 it uses `idx_questions_topic_ordinal_id` and no longer uses a temporary B-tree for ordering.

## Notes
- `listTopicReleaseGates` and `released-topic read` still scan `topics`; topics are not expected to reach one million rows, and the released-topic predicate compares two columns of the same row, so an index cannot remove the scan.
- `GATE_STATS_SQL` aggregates all questions by topic and is expected to scan the questions table.