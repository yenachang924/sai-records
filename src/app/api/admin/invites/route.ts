import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { apiError, readBody, requireAdmin } from '@/lib/http';
import { createSecret } from '@/lib/security';

export async function POST(request: NextRequest) {
  try {
    requireAdmin(request);
    await readBody(request);
    const code = createSecret();
    await getRepository().createInvite(code);
    return NextResponse.json({ code }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return apiError(error); }
}
