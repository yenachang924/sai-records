import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { apiError, readBody, requireUuid } from '@/lib/http';

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const id = requireUuid((await context.params).id);
    const result = await getRepository().submitReply(id, await readBody(request) as { body: string; inviteCode: string; parentId?: string; manageToken?: string });
    return NextResponse.json(result, { status: 201 });
  } catch (error) { return apiError(error); }
}
