import { z } from 'zod';

const uuid = z.uuid();
const body = z.string().trim().min(12, '조금 더 이야기해 주세요.').max(3000, '글이 너무 깁니다.');
const inviteCode = z.string().trim().min(8).max(128);

export const storyInput = z.object({
  questionId: z.string().regex(/^[a-z0-9-]{3,64}$/),
  body: body.min(20),
  inviteCode,
});

export const replyInput = z.object({
  body,
  inviteCode,
  parentId: uuid.optional(),
  manageToken: z.string().min(32).max(256).optional(),
});

export const reportInput = z.object({
  targetType: z.enum(['story', 'reply']),
  targetId: uuid,
  reason: z.enum(['spam', 'harassment', 'personal_info', 'other']),
});

export const feedbackInput = z.object({ score: z.number().int().min(1).max(5) });

export const resourceInput = z.object({
  questionId: z.string().regex(/^[a-z0-9-]{3,64}$/),
  title: z.string().trim().min(3).max(160),
  url: z.url().refine((value) => /^https?:\/\//.test(value)),
  context: z.string().trim().min(10).max(300),
});
