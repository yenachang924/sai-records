import { randomUUID } from 'node:crypto';
import { feedbackInput, replyInput, reportInput, resourceInput, storyInput } from './input';
import { createSecret, hashSecret, secretsMatch } from './security';

type QueryResult = { rows: Record<string, unknown>[]; rowCount?: number | null };
export type Query = (sql: string, values?: unknown[]) => Promise<QueryResult>;

export class AppError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

type StoryDraft = { questionId: string; body: string; inviteCode: string };
type ReplyDraft = { body: string; inviteCode: string; parentId?: string; manageToken?: string };
type ReportDraft = { targetType: 'story' | 'reply'; targetId: string; reason: 'spam' | 'harassment' | 'personal_info' | 'other' };

const one = (result: QueryResult) => result.rows[0] ?? null;
const date = (value: unknown) => value instanceof Date ? value.toISOString() : String(value);
const asString = (value: unknown) => String(value);

function mapReply(row: Record<string, unknown>) {
  return { id: asString(row.id), parentId: row.parent_id ? asString(row.parent_id) : null, body: asString(row.body), isAuthor: Boolean(row.is_author), createdAt: date(row.created_at) };
}

export function createRepository(query: Query) {
  async function requireInvite(code: string) {
    const found = one(await query('SELECT active FROM invites WHERE code_hash = $1', [hashSecret(code)]));
    if (!found?.active) throw new AppError('유효한 초대 코드가 필요합니다.', 403);
  }

  async function limitWrite(code: string) {
    const hour = Math.floor(Date.now() / 3_600_000);
    const key = hashSecret(`write:${code}:${hour}`);
    await query('DELETE FROM rate_limits WHERE expires_at <= $1', [new Date()]);
    const result = one(await query(
      'INSERT INTO rate_limits (key_hash, hits, expires_at) VALUES ($1, 1, $2) ON CONFLICT (key_hash) DO UPDATE SET hits = rate_limits.hits + 1 RETURNING hits',
      [key, new Date((hour + 1) * 3_600_000)],
    ));
    if (Number(result?.hits) > 12) throw new AppError('잠시 후 다시 작성해 주세요.', 429);
  }

  async function consumeRateLimit(keyHash: string, limit: number, windowMs: number, now = Date.now()) {
    await query('DELETE FROM rate_limits WHERE expires_at <= $1', [new Date(now)]);
    const result = one(await query(
      'INSERT INTO rate_limits (key_hash, hits, expires_at) VALUES ($1, 1, $2) ON CONFLICT (key_hash) DO UPDATE SET hits = rate_limits.hits + 1 RETURNING hits',
      [keyHash, new Date(now + windowMs)],
    ));
    if (Number(result?.hits) > limit) throw new AppError('요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.', 429);
  }

  async function listQuestions() {
    const result = await query('SELECT id, text, theme FROM questions ORDER BY position');
    return result.rows.map((row) => ({ id: asString(row.id), text: asString(row.text), theme: asString(row.theme) }));
  }

  async function listStories(questionId?: string) {
    const filter = questionId ? ' AND s.question_id = $1' : '';
    const result = await query(
      `SELECT s.id, s.question_id, q.text AS question_text, s.body, s.created_at
       FROM stories s JOIN questions q ON q.id = s.question_id
       WHERE s.status = 'published'${filter}
       ORDER BY s.published_at DESC, s.created_at DESC LIMIT 50`,
      questionId ? [questionId] : [],
    );
    return Promise.all(result.rows.map(async (row) => {
      const count = one(await query("SELECT count(*) AS count FROM replies WHERE story_id = $1 AND status = 'visible'", [row.id]));
      return { id: asString(row.id), questionId: asString(row.question_id), questionText: asString(row.question_text), body: asString(row.body), createdAt: date(row.created_at), replyCount: Number(count?.count ?? 0) };
    }));
  }

  async function getStory(id: string) {
    const story = one(await query(
      `SELECT s.id, s.question_id, q.text AS question_text, s.body, s.created_at
       FROM stories s JOIN questions q ON q.id = s.question_id WHERE s.id = $1 AND s.status = 'published'`, [id],
    ));
    if (!story) return null;
    const [replies, resources, related] = await Promise.all([
      query("SELECT id, parent_id, body, is_author, created_at FROM replies WHERE story_id = $1 AND status = 'visible' ORDER BY created_at", [id]),
      query('SELECT id, title, url, context FROM resources WHERE question_id = $1 ORDER BY position, created_at LIMIT 3', [story.question_id]),
      query("SELECT id, body, created_at FROM stories WHERE question_id = $1 AND id <> $2 AND status = 'published' ORDER BY published_at DESC LIMIT 3", [story.question_id, id]),
    ]);
    return {
      id: asString(story.id), questionId: asString(story.question_id), questionText: asString(story.question_text), body: asString(story.body), createdAt: date(story.created_at),
      replies: replies.rows.map(mapReply),
      resources: resources.rows.map((row) => ({ id: asString(row.id), title: asString(row.title), url: asString(row.url), context: asString(row.context) })),
      related: related.rows.map((row) => ({ id: asString(row.id), body: asString(row.body), createdAt: date(row.created_at) })),
    };
  }

  async function getManagedStory(id: string, token: string) {
    const story = one(await query('SELECT id, question_id, body, status, manage_token_hash, created_at FROM stories WHERE id = $1', [id]));
    if (!story || !secretsMatch(token, asString(story.manage_token_hash))) return null;
    const replies = await query("SELECT id, parent_id, body, is_author, created_at FROM replies WHERE story_id = $1 AND status = 'visible' ORDER BY created_at", [id]);
    return { id: asString(story.id), questionId: asString(story.question_id), body: asString(story.body), status: asString(story.status), createdAt: date(story.created_at), replies: replies.rows.map(mapReply) };
  }

  async function createInvite(code: string) {
    if (code.length < 8 || code.length > 128) throw new AppError('초대 코드는 8자 이상이어야 합니다.');
    await query('INSERT INTO invites (code_hash) VALUES ($1) ON CONFLICT (code_hash) DO NOTHING', [hashSecret(code)]);
  }

  async function submitStory(raw: StoryDraft) {
    const input = storyInput.parse(raw);
    await requireInvite(input.inviteCode);
    await limitWrite(input.inviteCode);
    const question = one(await query('SELECT id FROM questions WHERE id = $1', [input.questionId]));
    if (!question) throw new AppError('질문을 찾을 수 없습니다.', 404);
    const id = randomUUID();
    const manageToken = createSecret();
    await query('INSERT INTO stories (id, question_id, body, manage_token_hash) VALUES ($1, $2, $3, $4)', [id, input.questionId, input.body, hashSecret(manageToken)]);
    return { id, manageToken, status: 'pending' as const };
  }

  async function deleteStory(id: string, token: string) {
    const story = one(await query('SELECT manage_token_hash FROM stories WHERE id = $1', [id]));
    if (!story || !secretsMatch(token, asString(story.manage_token_hash))) throw new AppError('관리 링크가 올바르지 않습니다.', 403);
    await query("DELETE FROM reports WHERE (target_type = 'story' AND target_id = $1) OR (target_type = 'reply' AND target_id IN (SELECT id FROM replies WHERE story_id = $1))", [id]);
    await query('DELETE FROM stories WHERE id = $1', [id]);
  }

  async function submitReply(storyId: string, raw: ReplyDraft) {
    const input = replyInput.parse(raw);
    await requireInvite(input.inviteCode);
    await limitWrite(input.inviteCode);
    const story = one(await query('SELECT status, manage_token_hash FROM stories WHERE id = $1', [storyId]));
    if (story?.status !== 'published') throw new AppError('공개된 고민을 찾을 수 없습니다.', 404);
    if (input.parentId) {
      const parent = one(await query('SELECT story_id, parent_id, status FROM replies WHERE id = $1', [input.parentId]));
      if (!parent || parent.story_id !== storyId || parent.parent_id || parent.status !== 'visible') throw new AppError('대댓글은 한 단계까지만 작성할 수 있습니다.');
    }
    const isAuthor = input.manageToken ? secretsMatch(input.manageToken, asString(story.manage_token_hash)) : false;
    if (input.manageToken && !isAuthor) throw new AppError('관리 링크가 올바르지 않습니다.', 403);
    const id = randomUUID();
    await query('INSERT INTO replies (id, story_id, parent_id, body, is_author) VALUES ($1, $2, $3, $4, $5)', [id, storyId, input.parentId ?? null, input.body, isAuthor]);
    return { id };
  }

  async function createReport(raw: ReportDraft, storyId: string) {
    const input = reportInput.parse(raw);
    const target = input.targetType === 'story'
      ? input.targetId === storyId ? one(await query("SELECT id FROM stories WHERE id = $1 AND status = 'published'", [storyId])) : null
      : one(await query("SELECT r.id FROM replies r JOIN stories s ON s.id = r.story_id WHERE r.id = $1 AND r.story_id = $2 AND r.status = 'visible' AND s.status = 'published'", [input.targetId, storyId]));
    if (!target) throw new AppError('신고 대상을 찾을 수 없습니다.', 404);
    const id = randomUUID();
    await query('INSERT INTO reports (id, target_type, target_id, reason) VALUES ($1, $2, $3, $4)', [id, input.targetType, input.targetId, input.reason]);
    return { id };
  }

  async function createFeedback(raw: { score: number }) {
    const input = feedbackInput.parse(raw);
    await query('INSERT INTO feedback (id, score) VALUES ($1, $2)', [randomUUID(), input.score]);
  }

  async function getAdminQueue() {
    const [stories, reports] = await Promise.all([
      query("SELECT s.id, s.question_id, q.text AS question_text, s.body, s.status, s.created_at FROM stories s JOIN questions q ON q.id = s.question_id WHERE s.status = 'pending' ORDER BY s.created_at"),
      query("SELECT id, target_type, target_id, reason, created_at FROM reports WHERE status = 'open' ORDER BY created_at"),
    ]);
    const reportItems = await Promise.all(reports.rows.map(async (row) => {
      const target = row.target_type === 'story'
        ? one(await query('SELECT id AS story_id, body FROM stories WHERE id = $1', [row.target_id]))
        : one(await query('SELECT story_id, body FROM replies WHERE id = $1', [row.target_id]));
      return { id: asString(row.id), targetType: asString(row.target_type), targetId: asString(row.target_id), reason: asString(row.reason), createdAt: date(row.created_at), storyId: target ? asString(target.story_id) : null, content: target ? asString(target.body) : null };
    }));
    return {
      stories: stories.rows.map((row) => ({ id: asString(row.id), questionId: asString(row.question_id), questionText: asString(row.question_text), body: asString(row.body), status: asString(row.status), createdAt: date(row.created_at) })),
      reports: reportItems,
    };
  }

  async function moderateStory(id: string, action: 'publish' | 'hide') {
    const status = action === 'publish' ? 'published' : 'hidden';
    const result = await query('UPDATE stories SET status = $2, published_at = CASE WHEN $2 = $3 THEN now() ELSE published_at END WHERE id = $1 RETURNING id', [id, status, 'published']);
    if (!one(result)) throw new AppError('고민을 찾을 수 없습니다.', 404);
  }

  async function moderateReply(id: string, action: 'hide') {
    if (action !== 'hide') throw new AppError('잘못된 작업입니다.');
    const result = await query("UPDATE replies SET status = 'hidden' WHERE id = $1 OR parent_id = $1 RETURNING id", [id]);
    if (!one(result)) throw new AppError('답글을 찾을 수 없습니다.', 404);
  }

  async function addResource(raw: { questionId: string; title: string; url: string; context: string }) {
    const input = resourceInput.parse(raw);
    const count = one(await query('SELECT count(*) AS count FROM resources WHERE question_id = $1', [input.questionId]));
    if (Number(count?.count) >= 3) throw new AppError('질문마다 자료는 최대 3개까지 연결할 수 있습니다.');
    const id = randomUUID();
    await query('INSERT INTO resources (id, question_id, title, url, context, position) VALUES ($1, $2, $3, $4, $5, $6)', [id, input.questionId, input.title, input.url, input.context, Number(count?.count ?? 0)]);
    return { id };
  }

  async function resolveReport(id: string) {
    const result = await query("UPDATE reports SET status = 'resolved' WHERE id = $1 RETURNING id", [id]);
    if (!one(result)) throw new AppError('신고를 찾을 수 없습니다.', 404);
  }

  return { listQuestions, listStories, getStory, getManagedStory, createInvite, submitStory, deleteStory, submitReply, createReport, createFeedback, getAdminQueue, moderateStory, moderateReply, addResource, resolveReport, consumeRateLimit };
}
