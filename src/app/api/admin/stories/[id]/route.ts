import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getRepository } from '@/lib/db';
import { apiError, readBody, requireAdmin, requireUuid } from '@/lib/http';

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    requireAdmin(request);
    const id = requireUuid((await context.params).id);
    const { action } = z.object({ action: z.enum(['publish', 'hide']) }).parse(await readBody(request));
    await getRepository().moderateStory(id, action);
    return NextResponse.json({ success: true });
  } catch (error) { return apiError(error); }
}
