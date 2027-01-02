import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { LEGAL_DOCUMENTS } from '../src/content/legal.generated';

function allText(slug: 'privacy' | 'terms'): string {
  const document = LEGAL_DOCUMENTS[slug];
  const blocks = [
    ...document.preamble,
    ...document.sections.flatMap((section) => [
      { kind: 'paragraph' as const, text: section.heading },
      ...section.blocks,
    ]),
  ];
  return blocks
    .flatMap((block) => (block.kind === 'paragraph' ? [block.text] : block.items))
    .join(' ');
}

describe('published privacy notice and terms of use', () => {
  it('matches the documents in docs/ so the two copies cannot drift', () => {
    const result = execFileSync('node', ['scripts/generateLegalContent.mjs', '--check'], {
      cwd: process.cwd(),
      encoding: 'utf8',
    });
    expect(result).toContain('matches');
  });

  it('publishes both documents with a title, a date and numbered sections', () => {
    for (const slug of ['privacy', 'terms'] as const) {
      const document = LEGAL_DOCUMENTS[slug];
      expect(document.slug).toBe(slug);
      expect(document.title.length).toBeGreaterThan(10);
      expect(document.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(document.preamble.length).toBeGreaterThan(0);
      expect(document.sections.length).toBeGreaterThanOrEqual(5);
      expect(document.sections[0]?.heading).toMatch(/^1\. /);
    }
  });

  it('tells a parent what is collected and how to reach us', () => {
    const privacy = allText('privacy');
    expect(privacy).toMatch(/Personal Data Protection Act/);
    expect(privacy).toMatch(/how long we keep it/i);
    expect(privacy).toMatch(/withdraw consent/i);
    const terms = allText('terms');
    expect(terms).toMatch(/governed by the laws of Singapore/i);
    expect(terms).toMatch(/Privacy Notice/);
  });

  it('holds no contact details or learner data', () => {
    for (const slug of ['privacy', 'terms'] as const) {
      const text = allText(slug);
      expect(text).not.toMatch(/\S+@\S+\.\S+/);
      expect(text).not.toMatch(/\b\d{8}\b/);
    }
  });
});
