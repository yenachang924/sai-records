import { NextRequest, NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { apiError, requireAdmin, requireUuid } from '@/lib/http';

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    requireAdmin(request);
    await getRepository().resolveReport(requireUuid((await context.params).id));
    return NextResponse.json({ success: true });
  } catch (error) { return apiError(error); }
}
