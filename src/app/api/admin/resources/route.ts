import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { apiError, readBody, requireAdmin } from '@/lib/http';

export async function POST(request: NextRequest) {
  try {
    requireAdmin(request);
    const result = await getRepository().addResource(await readBody(request) as { questionId: string; title: string; url: string; context: string });
    return NextResponse.json(result, { status: 201 });
  } catch (error) { return apiError(error); }
}
