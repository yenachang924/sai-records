import { NextRequest, NextResponse } from 'next/server';
import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { ZodError } from 'zod';
import { AppError } from './repository';
import { verifyAdminSession } from './security';

export async function readBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError('올바른 요청 내용을 보내 주세요.');
  }
}

export function apiError(error: unknown): NextResponse {
  if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof ZodError) return NextResponse.json({ error: '입력 내용을 확인해 주세요.', details: error.flatten().fieldErrors }, { status: 400 });
  console.error('API request failed:', error);
  return NextResponse.json({ error: '잠시 후 다시 시도해 주세요.' }, { status: 500 });
}

export function requireAdmin(request: NextRequest): void {
  const key = process.env.ADMIN_SESSION_SECRET;
  if (!key || !verifyAdminSession(request.cookies.get('admin_session')?.value, key)) {
    throw new AppError('운영자 로그인이 필요합니다.', 401);
  }
}

export function requireUuid(value: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new AppError('올바른 주소가 아닙니다.', 404);
  }
  return value;
}

export function clientLimitKey(request: NextRequest, scope: string): string {
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!secret) throw new Error('RATE_LIMIT_SECRET is not configured');
  const forwarded = process.env.VERCEL === '1' ? request.headers.get('x-forwarded-for') : null;
  const identity = forwarded && isIP(forwarded) ? forwarded : 'unknown-client';
  return createHmac('sha256', secret).update(`${scope}:${identity}`).digest('hex');
}
