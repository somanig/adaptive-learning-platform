import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getP6ReviewCatalog, buildReviewedBundle } from '../server/services/p6CollaborativeReview';
import { toStudentDeliveryQuestion } from '../server/lib/questionBankValidator';

// Output is private server data. Never place it in the public asset directory.
const out = join(process.cwd(), '.cloudflare', 'generated');
mkdirSync(out, { recursive: true });
const literal = (s: string) => "'" + s.replaceAll("'", "''") + "'";
const json = (v: unknown) => literal(JSON.stringify(v));
const statements: string[] = [];
let count = 0;
for (const topic of getP6ReviewCatalog().values()) {
  const { id, digest, objective, questions } = topic;
  statements.push(`INSERT INTO topics(id,objective_id,digest,objective_json,question_count) VALUES (${literal(id)},${literal(objective.id)},${literal(digest)},${json(objective)},${questions.length}) ON CONFLICT(id) DO UPDATE SET objective_id=excluded.objective_id,objective_json=excluded.objective_json,question_count=excluded.question_count,release_digest=CASE WHEN topics.digest=excluded.digest THEN topics.release_digest ELSE NULL END,published_by=CASE WHEN topics.digest=excluded.digest THEN topics.published_by ELSE NULL END,published_at=CASE WHEN topics.digest=excluded.digest THEN topics.published_at ELSE NULL END,digest=excluded.digest;`);
  const exampleId = questions.find((q) => q.purpose === 'guided_practice')?.questionId;
  for (const [ordinal, q] of questions.entries()) {
    const bundle = buildReviewedBundle(topic, q);
    const valid = bundle.validationRecord.isValid && bundle.validationRecord.evaluatorSmokePassed &&
      bundle.publicRecord.publicationStatus === 'published' && bundle.publicRecord.quarantineStatus === 'none' &&
      !bundle.publicRecord.requiresHumanReview;
    const privateData = { evaluator: bundle.confidentialRecord.evaluator, explanation: bundle.confidentialRecord.explanation,
      workedSolution: bundle.confidentialRecord.workedSolution };
    statements.push(`INSERT INTO questions(id,topic_id,digest,ordinal,purpose,difficulty,public_json,private_json,review_json,valid,example) VALUES (${literal(q.questionId)},${literal(id)},${literal(digest)},${ordinal},${literal(q.purpose)},${q.internalDifficultyLevel ?? 5},${json(toStudentDeliveryQuestion(bundle.publicRecord))},${json(privateData)},${json(q)},${valid ? 1 : 0},${q.questionId === exampleId ? 1 : 0}) ON CONFLICT(id) DO UPDATE SET topic_id=excluded.topic_id,digest=excluded.digest,ordinal=excluded.ordinal,purpose=excluded.purpose,difficulty=excluded.difficulty,public_json=excluded.public_json,private_json=excluded.private_json,review_json=excluded.review_json,valid=excluded.valid,example=excluded.example;`);
    count++;
  }
}
writeFileSync(join(out, 'p6-seed.sql'), statements.join('\n') + '\n');
console.log(`Generated ${count} private P6 question records in .cloudflare/generated/p6-seed.sql`);
