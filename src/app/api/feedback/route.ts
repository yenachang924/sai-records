import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { apiError, clientLimitKey, readBody } from '@/lib/http';

export async function POST(request: NextRequest) {
  try {
    const repository = getRepository();
    await repository.consumeRateLimit(clientLimitKey(request, 'feedback'), 2, 24 * 60 * 60_000);
    await repository.createFeedback(await readBody(request) as { score: number });
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) { return apiError(error); }
}
