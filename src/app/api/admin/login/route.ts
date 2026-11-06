import { NextRequest, NextResponse } from 'next/server';
import { apiError, clientLimitKey, readBody } from '@/lib/http';
import { getRepository } from '@/lib/db';
import { AppError } from '@/lib/repository';
import { createAdminSession, secretsMatch } from '@/lib/security';

export async function POST(request: NextRequest) {
  try {
    const body = await readBody(request) as { password?: string };
    const expectedHash = process.env.ADMIN_PASSWORD_HASH;
    const sessionSecret = process.env.ADMIN_SESSION_SECRET;
    if (!expectedHash || !sessionSecret) throw new Error('Admin credentials are not configured');
    await getRepository().consumeRateLimit(clientLimitKey(request, 'admin-login'), 5, 15 * 60_000);
    if (typeof body.password !== 'string' || !secretsMatch(body.password, expectedHash)) throw new AppError('비밀번호를 확인해 주세요.', 401);
    const response = NextResponse.json({ success: true });
    response.cookies.set('admin_session', createAdminSession(sessionSecret), {
      httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 24 * 60 * 60,
    });
    return response;
  } catch (error) { return apiError(error); }
}
