import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { apiError, readBody, requireUuid } from '@/lib/http';

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const id = requireUuid((await context.params).id);
    const token = request.nextUrl.searchParams.get('token') ?? '';
    const story = await getRepository().getManagedStory(id, token);
    return story ? NextResponse.json({ story }, { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } }) : NextResponse.json({ error: '관리 링크를 확인해 주세요.' }, { status: 403 });
  } catch (error) { return apiError(error); }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const id = requireUuid((await context.params).id);
    const body = await readBody(request) as { manageToken?: string };
    await getRepository().deleteStory(id, body.manageToken ?? '');
    return NextResponse.json({ success: true });
  } catch (error) { return apiError(error); }
}
