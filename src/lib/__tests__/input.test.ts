import { describe, expect, it } from 'vitest';
import { storyInput, replyInput, reportInput, feedbackInput } from '../input';

describe('public input', () => {
  it('requires a valid invitation and a substantive story', () => {
    expect(storyInput.safeParse({ questionId: 'ai-future', body: '짧음', inviteCode: 'ABC' }).success).toBe(false);
    expect(storyInput.safeParse({ questionId: 'ai-future', body: 'AI가 빠르게 변해서 무엇을 공부해야 할지 모르겠습니다.', inviteCode: 'invite-123456' }).success).toBe(true);
  });

  it('rejects a nested reply beyond one level through its parent shape', () => {
    expect(replyInput.safeParse({ body: '저도 비슷했어요.', inviteCode: 'invite-123456', parentId: 'not-a-uuid' }).success).toBe(false);
  });

  it('limits reports to story or reply targets', () => {
    expect(reportInput.safeParse({ targetType: 'user', targetId: 'x', reason: 'spam' }).success).toBe(false);
  });

  it('accepts only the five feedback scores', () => {
    expect(feedbackInput.safeParse({ score: 0 }).success).toBe(false);
    expect(feedbackInput.safeParse({ score: 5 }).success).toBe(true);
  });
});
