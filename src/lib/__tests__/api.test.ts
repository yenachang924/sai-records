import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newDb } from 'pg-mem';
import { NextRequest } from 'next/server';
import { createRepository } from '../repository';
import { hashSecret } from '../security';
import { GET as getQuestions } from '../../app/api/questions/route';
import { GET as getStories, POST as postStory } from '../../app/api/stories/route';
import { GET as getStory } from '../../app/api/stories/[id]/route';
import { GET as getManagedStory, DELETE as deleteStory } from '../../app/api/stories/[id]/manage/route';
import { POST as postReply } from '../../app/api/stories/[id]/replies/route';
import { POST as postReport } from '../../app/api/stories/[id]/reports/route';
import { POST as postFeedback } from '../../app/api/feedback/route';
import { POST as adminLogin } from '../../app/api/admin/login/route';
import { POST as adminLogout } from '../../app/api/admin/logout/route';
import { GET as adminQueue } from '../../app/api/admin/queue/route';
import { POST as adminStory } from '../../app/api/admin/stories/[id]/route';
import { POST as adminReply } from '../../app/api/admin/replies/[id]/route';
import { POST as adminResource } from '../../app/api/admin/resources/route';
import { POST as adminInvite } from '../../app/api/admin/invites/route';
import { POST as adminReport } from '../../app/api/admin/reports/[id]/route';

const state = vi.hoisted(() => ({ repo: null as ReturnType<typeof createRepository> | null }));
vi.mock('../db', () => ({ getRepository: () => state.repo }));

const id = (value: string) => ({ params: Promise.resolve({ id: value }) });
const request = (path: string, method = 'GET', body?: unknown, cookie?: string) => new NextRequest(`http://localhost${path}`, {
  method,
  headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(cookie ? { cookie } : {}) },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

beforeEach(async () => {
  const database = newDb();
  database.public.none(readFileSync(resolve(process.cwd(), 'db/001_init.sql'), 'utf8'));
  const { Pool } = database.adapters.createPg();
  const pool = new Pool();
  state.repo = createRepository((sql, values) => pool.query(sql, values));
  await state.repo.createInvite('invitation-12345');
  process.env.ADMIN_PASSWORD_HASH = hashSecret('test-admin-password');
  process.env.ADMIN_SESSION_SECRET = 'test-session-secret';
  process.env.RATE_LIMIT_SECRET = 'test-rate-limit-secret';
});

async function createDraft() {
  const response = await postStory(request('/api/stories', 'POST', {
    questionId: 'ai-future', body: 'AI가 너무 빨리 변해서 배움이 의미 있는지 불안한 날이 많습니다.', inviteCode: 'invitation-12345',
  }));
  expect(response.status).toBe(201);
  return response.json() as Promise<{ id: string; manageToken: string; status: string }>;
}

async function loginCookie() {
  const response = await adminLogin(request('/api/admin/login', 'POST', { password: 'test-admin-password' }));
  expect(response.status).toBe(200);
  return response.headers.get('set-cookie')?.split(';')[0] ?? '';
}

describe('public API routes', () => {
  it('lists prompts and only approved stories', async () => {
    expect((await (await getQuestions()).json()).questions).toHaveLength(6);
    const draft = await createDraft();
    expect((await (await getStories(request('/api/stories'))).json()).stories).toHaveLength(0);
    expect((await getStory(request(`/api/stories/${draft.id}`), id(draft.id))).status).toBe(404);
    await state.repo!.moderateStory(draft.id, 'publish');
    expect((await (await getStories(request('/api/stories?questionId=ai-future'))).json()).stories).toHaveLength(1);
    expect((await (await getStory(request(`/api/stories/${draft.id}`), id(draft.id))).json()).story.body).toContain('AI가');
  });

  it('validates story input and management credentials', async () => {
    expect((await postStory(request('/api/stories', 'POST', { questionId: 'ai-future', body: 'short', inviteCode: 'bad' }))).status).toBe(400);
    expect((await postStory(new NextRequest('http://localhost/api/stories', { method: 'POST', body: '{broken' }))).status).toBe(400);
    const draft = await createDraft();
    expect((await getManagedStory(request(`/api/stories/${draft.id}/manage?token=wrong`), id(draft.id))).status).toBe(403);
    const managed = await getManagedStory(request(`/api/stories/${draft.id}/manage?token=${draft.manageToken}`), id(draft.id));
    expect((await managed.json()).story.status).toBe('pending');
    expect((await deleteStory(request(`/api/stories/${draft.id}/manage`, 'DELETE', { manageToken: 'wrong' }), id(draft.id))).status).toBe(403);
    expect((await deleteStory(request(`/api/stories/${draft.id}/manage`, 'DELETE', { manageToken: draft.manageToken }), id(draft.id))).status).toBe(200);
  });

  it('accepts replies, reports and anonymous feedback', async () => {
    const draft = await createDraft();
    await state.repo!.moderateStory(draft.id, 'publish');
    const replyResponse = await postReply(request(`/api/stories/${draft.id}/replies`, 'POST', { body: '저도 불안한 시기가 있었고 기초를 다시 공부했어요.', inviteCode: 'invitation-12345', manageToken: draft.manageToken }), id(draft.id));
    expect(replyResponse.status).toBe(201);
    const reply = await replyResponse.json() as { id: string };
    expect((await (await getStory(request(`/api/stories/${draft.id}`), id(draft.id))).json()).story.replies[0].isAuthor).toBe(true);
    expect((await postReport(request(`/api/stories/${draft.id}/reports`, 'POST', { targetType: 'reply', targetId: reply.id, reason: 'other' }), id(draft.id))).status).toBe(201);
    expect((await postFeedback(request('/api/feedback', 'POST', { score: 5 }))).status).toBe(201);
    expect((await postFeedback(request('/api/feedback', 'POST', { score: 7 }))).status).toBe(400);
  });

  it('rejects invalid addresses and mismatched reports', async () => {
    expect((await getStory(request('/api/stories/not-uuid'), id('not-uuid'))).status).toBe(404);
    const draft = await createDraft();
    await state.repo!.moderateStory(draft.id, 'publish');
    const response = await postReport(request(`/api/stories/${draft.id}/reports`, 'POST', { targetType: 'story', targetId: crypto.randomUUID(), reason: 'other' }), id(draft.id));
    expect(response.status).toBe(400);
  });
});

describe('operator API routes', () => {
  it('blocks repeated password attempts from one client', async () => {
    for (let index = 0; index < 5; index += 1) {
      expect((await adminLogin(request('/api/admin/login', 'POST', { password: 'wrong-password' }))).status).toBe(401);
    }
    expect((await adminLogin(request('/api/admin/login', 'POST', { password: 'wrong-password' }))).status).toBe(429);
  });
  it('requires login and moderates stories and reports', async () => {
    const draft = await createDraft();
    expect((await adminQueue(request('/api/admin/queue'))).status).toBe(401);
    expect((await adminLogin(request('/api/admin/login', 'POST', { password: 'wrong-password' }))).status).toBe(401);
    const cookie = await loginCookie();
    expect((await (await adminQueue(request('/api/admin/queue', 'GET', undefined, cookie))).json()).stories).toHaveLength(1);
    expect((await adminStory(request(`/api/admin/stories/${draft.id}`, 'POST', { action: 'publish' }, cookie), id(draft.id))).status).toBe(200);
    const report = await postReport(request(`/api/stories/${draft.id}/reports`, 'POST', { targetType: 'story', targetId: draft.id, reason: 'spam' }), id(draft.id));
    const reportId = (await report.json()).id as string;
    expect((await (await adminQueue(request('/api/admin/queue', 'GET', undefined, cookie))).json()).reports).toHaveLength(1);
    expect((await adminReport(request(`/api/admin/reports/${reportId}`, 'POST', undefined, cookie), id(reportId))).status).toBe(200);
    expect((await adminLogout()).headers.get('set-cookie')).toContain('admin_session=');
  });

  it('creates invites and resources and hides replies', async () => {
    const cookie = await loginCookie();
    const invite = await adminInvite(request('/api/admin/invites', 'POST', {}, cookie));
    expect((await invite.json()).code).toHaveLength(43);
    expect((await adminResource(request('/api/admin/resources', 'POST', { questionId: 'ai-future', title: '생각을 넓히는 글', url: 'https://example.com/article', context: '한 가지 진로만 선택해야 한다는 생각을 다시 살펴봅니다.' }, cookie))).status).toBe(201);
    const draft = await createDraft();
    await state.repo!.moderateStory(draft.id, 'publish');
    const reply = await state.repo!.submitReply(draft.id, { body: '저도 비슷한 고민을 했었습니다.', inviteCode: 'invitation-12345' });
    expect((await adminReply(request(`/api/admin/replies/${reply.id}`, 'POST', { action: 'hide' }, cookie), id(reply.id))).status).toBe(200);
    expect((await state.repo!.getStory(draft.id))?.replies).toHaveLength(0);
  });
});

describe('open write limits', () => {
  it('limits repeated reports and feedback from one client', async () => {
    const draft = await createDraft();
    await state.repo!.moderateStory(draft.id, 'publish');
    for (let index = 0; index < 3; index += 1) {
      expect((await postReport(request(`/api/stories/${draft.id}/reports`, 'POST', { targetType: 'story', targetId: draft.id, reason: 'other' }), id(draft.id))).status).toBe(201);
    }
    expect((await postReport(request(`/api/stories/${draft.id}/reports`, 'POST', { targetType: 'story', targetId: draft.id, reason: 'other' }), id(draft.id))).status).toBe(429);
    for (let index = 0; index < 2; index += 1) expect((await postFeedback(request('/api/feedback', 'POST', { score: 5 }))).status).toBe(201);
    expect((await postFeedback(request('/api/feedback', 'POST', { score: 5 }))).status).toBe(429);
  });
});
