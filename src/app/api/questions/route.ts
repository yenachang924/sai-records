import { NextResponse } from 'next/server';
import { getRepository } from '@/lib/db';
import { apiError } from '@/lib/http';

export async function GET() {
  try { return NextResponse.json({ questions: await getRepository().listQuestions() }); }
  catch (error) { return apiError(error); }
}
