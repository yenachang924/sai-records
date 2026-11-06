import { NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { apiError, requireUuid } from '@/lib/http';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = requireUuid((await context.params).id);
    const story = await getRepository().getStory(id);
    return story ? NextResponse.json({ story }) : NextResponse.json({ error: '고민을 찾을 수 없습니다.' }, { status: 404 });
  } catch (error) { return apiError(error); }
}
