import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { apiError, requireAdmin } from '@/lib/http';

export async function GET(request: NextRequest) {
  try {
    requireAdmin(request);
    return NextResponse.json(await getRepository().getAdminQueue(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return apiError(error); }
}
