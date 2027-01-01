-- Add-only indexes for question-bank and content-review queries at scale.
-- No tables or columns are changed; every statement is idempotent.

-- Question reads by topic, including ordinal ordering used by the sign-off queue.
CREATE INDEX IF NOT EXISTS idx_questions_topic_ordinal_id
  ON questions (topic_id, ordinal, id);

-- Question reads that filter by topic and content digest.
CREATE INDEX IF NOT EXISTS idx_questions_topic_digest
  ON questions (topic_id, digest);

-- Reviewer queue reads that filter by topic, digest and validity.
CREATE INDEX IF NOT EXISTS idx_questions_topic_valid_ordinal
  ON questions (topic_id, valid, ordinal);

-- Sign-off reads by topic, including question and review-pass ordering.
CREATE INDEX IF NOT EXISTS idx_question_signoffs_topic_question_pass
  ON question_signoffs (topic_id, question_id, review_pass DESC);

-- Released-topic reads (topics whose release digest matches their content digest).
CREATE INDEX IF NOT EXISTS idx_topics_release_digest
  ON topics (release_digest, digest);

-- Curriculum reads by level and pathway (question selection by level/pathway).
CREATE INDEX IF NOT EXISTS idx_curriculum_level_pathway
  ON curriculum (level, pathway, id);