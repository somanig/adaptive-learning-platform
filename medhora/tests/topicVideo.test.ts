import { describe, expect, it } from 'vitest';
import { getTopicVideo } from '../src/components/TopicVideo';

describe('topic video registry', () => {
  it('returns a matching P6 Standard Algebra lesson', () => {
    expect(getTopicVideo(6, 'standard', 'Algebra')).toMatchObject({
      provider: 'Khan Academy',
      url: 'https://www.youtube.com/watch?v=640-86yn2wM',
    });
  });

  it('does not reuse the Standard lesson for Foundation or another topic', () => {
    expect(getTopicVideo(6, 'foundation', 'Algebra')).toBeNull();
    expect(getTopicVideo(6, 'standard', 'Percentage')).toBeNull();
  });

  it('uses the common pathway for P1–P4', () => {
    expect(getTopicVideo(4, null, 'Algebra')).toBeNull();
  });
});
