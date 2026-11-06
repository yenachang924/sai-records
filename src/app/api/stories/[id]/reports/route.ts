import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { apiError, clientLimitKey, readBody, requireUuid } from '@/lib/http';

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const storyId = requireUuid((await context.params).id);
    const repository = getRepository();
    await repository.consumeRateLimit(clientLimitKey(request, 'report'), 3, 60 * 60_000);
    const body = await readBody(request) as { targetType: 'story' | 'reply'; targetId: string; reason: 'spam' | 'harassment' | 'personal_info' | 'other' };
    if (body.targetType === 'story' && body.targetId !== storyId) return NextResponse.json({ error: '신고 대상을 확인해 주세요.' }, { status: 400 });
    const result = await repository.createReport(body, storyId);
    return NextResponse.json(result, { status: 201 });
  } catch (error) { return apiError(error); }
}
