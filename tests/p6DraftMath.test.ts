import { parseRational } from '../src/lib/mathEvaluator';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { factories } from '../scripts/draft-remaining-p6-topics';
import { p6ReviewDecision, readP6ReviewManifest, readP6SourceDigests } from '../scripts/p6ContentReview';

// Independent arithmetic expectations for each of the four task variants.
function expected(topic: string, n: number, v: number): number {
  const a = n + 1, d = 2 ** Math.ceil(Math.log2(a + 1));
  switch (topic) {
    case 'p6-algebra-equations': return n + 2;
    case 'p6-circle': return [44*a, 154*a*a, 7*a, 14*a][v];
    case 'p6-composite-circle': {
      const r=14*a;
      return [11*r*r/7, 11*r*r/14, 22*r/7+2*r, (r+4)*r+11*r*r/28][v];
    }
    case 'p6-volume-unknown': return [5, n+3, 5, n+3][v];
    case 'p6-composite-angles': return [165-n, 170-n, 90-(10+n)/2, 170-n][v];
    case 'p6-average':
    case 'p6f-average': return [n+6, 4*(n+4), 3, 6][v];
    case 'p6f-frac-div': return [a/2, a/[2,4,5,8][v], a/[2,4,5,8][v], a/[2,4,5,8][v]][v];
    case 'p6f-frac-divide': return [a/d/2, 2*a, 2*a/d, 4*a/d][v];
    case 'p6f-decimal': return [(n+10)*0.3, (n+10)/10, Math.round((n+100)/10)/10, (n+10)/10][v];
    case 'p6f-percent': return [5*a, 18*a, 21.8*a, a][v];
    case 'p6f-triangle-area': return [6*(n+2), 6, 6*(n+2), 18*(n+2)][v];
    case 'p6f-volume': return [20*(n+2), (n+2)**3, 50*(n+2), 1000*(n+2)][v];
    case 'p6f-triangle-geometry': return [150-n/2, (170-n/2)/2, 85-n/4, 150-n/2][v];
    case 'p6f-pie': return [3*a, 4*a, 60, 5*a][v];
    default: throw new Error('Unknown topic: ' + topic);
  }
}

test('all generated P6 draft answers match the mathematical relationships', () => {
  for (const [id, factory] of Object.entries(factories)) {
    const slug = id.replace('sg-math-', '');
    for (let level=1; level<=10; level++) {
      const file = join('content/drafts/question-bank', slug, 'level-' + String(level).padStart(2,'0') + '.json');
      const batch = JSON.parse(readFileSync(file, 'utf8')) as { questions: Array<{answer: string; purpose: string; requiresHumanReview: boolean}> };
      assert.equal(batch.questions.length, 16);
      for (let index=0; index<16; index++) {
        const v=index%4, p=Math.floor(index/4), n=(level-1)*16+p*4+v+1;
        const target = expected(slug,n,v);
        assert.ok(target > 0 && Number.isFinite(target), slug);
        const rational = parseRational(batch.questions[index].answer);
        assert.ok(rational);
        assert.ok(Math.abs(rational.num/rational.den-target) < 1e-10, slug + ' ' + level + ' ' + index);
        assert.equal(batch.questions[index].requiresHumanReview, true);
        assert.ok(Math.abs(factory(n,v).answer - rational.num/rational.den) < 1e-10);
      }
    }
  }
});

test('unapproved draft topics stay outside the generated runtime evidence', () => {
  const manifest=readP6ReviewManifest(), digests=readP6SourceDigests();
  const evidence = JSON.parse(readFileSync('server/data/generatedP6ReleaseEvidence.json', 'utf8')) as { generatedTopicIds: string[] };
  for (const id of Object.keys(factories)) {
    const decision = p6ReviewDecision(id, digests[id], manifest);
    if (decision !== 'approved') assert.equal(evidence.generatedTopicIds.includes(id), false, id);
  }
});
