import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { apiError, readBody } from '@/lib/http';

export async function GET(request: NextRequest) {
  try {
    const questionId = request.nextUrl.searchParams.get('questionId') ?? undefined;
    return NextResponse.json({ stories: await getRepository().listStories(questionId) });
  } catch (error) { return apiError(error); }
}

export async function POST(request: NextRequest) {
  try {
    const result = await getRepository().submitStory(await readBody(request) as { questionId: string; body: string; inviteCode: string });
    return NextResponse.json(result, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return apiError(error); }
}
