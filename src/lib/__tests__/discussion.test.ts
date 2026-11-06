import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { newDb } from 'pg-mem';
import { createRepository } from '../repository';

function setup() {
  const database = newDb();
  database.public.none(readFileSync(resolve(process.cwd(), 'db/001_init.sql'), 'utf8'));
  const { Pool } = database.adapters.createPg();
  const pool = new Pool();
  return createRepository((sql, values) => pool.query(sql, values));
}

describe('discussion flow', () => {
  it('keeps a story private until approval and then displays it with an experience reply', async () => {
    const repo = setup();
    await repo.createInvite('invitation-12345');
    const created = await repo.submitStory({ questionId: 'ai-future', body: 'AI가 빠르게 바뀌어서 저는 제가 배우는 게 의미 있는지 늘 불안합니다.', inviteCode: 'invitation-12345' });
    expect(created.status).toBe('pending');
    expect(await repo.listStories('ai-future')).toHaveLength(0);
    expect(await repo.getStory(created.id)).toBeNull();
    expect((await repo.getManagedStory(created.id, created.manageToken))?.status).toBe('pending');
    await repo.moderateStory(created.id, 'publish');
    expect(await repo.listStories('ai-future')).toHaveLength(1);
    await repo.addResource({ questionId: 'ai-future', title: 'AI 시대의 배움', url: 'https://example.com/learning', context: '기초를 배우는 의미를 다른 시각에서 이야기합니다.' });
    const reply = await repo.submitReply(created.id, { body: '저도 같은 시기에 비슷한 마음이었어요.', inviteCode: 'invitation-12345' });
    expect(reply.id).toBeTruthy();
    expect((await repo.getStory(created.id))?.replies).toHaveLength(1);
    expect((await repo.getStory(created.id))?.resources).toHaveLength(1);
  });

  it('rejects replies to a reply and hides a reported reply', async () => {
    const repo = setup();
    await repo.createInvite('invitation-12345');
    const story = await repo.submitStory({ questionId: 'compare', body: '다른 사람의 이력과 제 이력을 비교하면 자꾸 작아지는 기분이 듭니다.', inviteCode: 'invitation-12345' });
    await repo.moderateStory(story.id, 'publish');
    const root = await repo.submitReply(story.id, { body: '저도 그러다 제 속도를 찾기로 했어요.', inviteCode: 'invitation-12345' });
    const child = await repo.submitReply(story.id, { body: '그 이야기를 조금 더 듣고 싶어요.', inviteCode: 'invitation-12345', parentId: root.id });
    await expect(repo.submitReply(story.id, { body: '세 번째 단계는 막아야 해요.', inviteCode: 'invitation-12345', parentId: child.id })).rejects.toThrow();
    const report = await repo.createReport({ targetType: 'reply', targetId: root.id, reason: 'harassment' }, story.id);
    expect((await repo.getAdminQueue()).reports.map((item) => item.id)).toContain(report.id);
    expect((await repo.getAdminQueue()).reports[0]).toMatchObject({ storyId: story.id, content: '저도 그러다 제 속도를 찾기로 했어요.' });
    await repo.moderateReply(root.id, 'hide');
    expect((await repo.getStory(story.id))?.replies.some((item) => item.id === root.id)).toBe(false);
    expect((await repo.getStory(story.id))?.replies.some((item) => item.id === child.id)).toBe(false);
  });

  it('requires the management token to delete a story', async () => {
    const repo = setup();
    await repo.createInvite('invitation-12345');
    const story = await repo.submitStory({ questionId: 'direction', body: '진로를 정해야 한다는 압박 때문에 무엇이 하고 싶은지 더 모르겠습니다.', inviteCode: 'invitation-12345' });
    await repo.moderateStory(story.id, 'publish');
    await repo.createReport({ targetType: 'story', targetId: story.id, reason: 'other' }, story.id);
    await expect(repo.deleteStory(story.id, 'wrong')).rejects.toThrow();
    await repo.deleteStory(story.id, story.manageToken);
    expect(await repo.getManagedStory(story.id, story.manageToken)).toBeNull();
    expect((await repo.getAdminQueue()).reports).toHaveLength(0);
  });

  it('accepts reports only for visible content in the addressed story', async () => {
    const repo = setup();
    await repo.createInvite('invitation-12345');
    const first = await repo.submitStory({ questionId: 'compare', body: '남들과 비교하면 제가 매우 뒤처져 있다고 느껴집니다.', inviteCode: 'invitation-12345' });
    const second = await repo.submitStory({ questionId: 'learning', body: '무엇을 배워야 할지 몰라서 불안한 마음이 계속됩니다.', inviteCode: 'invitation-12345' });
    await repo.moderateStory(first.id, 'publish');
    await repo.moderateStory(second.id, 'publish');
    const reply = await repo.submitReply(second.id, { body: '그 불안은 저도 익숙하게 느껴요.', inviteCode: 'invitation-12345' });
    await expect(repo.createReport({ targetType: 'reply', targetId: reply.id, reason: 'other' }, first.id)).rejects.toThrow();
    await repo.moderateReply(reply.id, 'hide');
    await expect(repo.createReport({ targetType: 'reply', targetId: reply.id, reason: 'other' }, second.id)).rejects.toThrow();
    await expect(repo.createReport({ targetType: 'story', targetId: first.id, reason: 'other' }, second.id)).rejects.toThrow();
  });

  it('limits repeated writing with one invitation code', async () => {
    const repo = setup();
    await repo.createInvite('invitation-12345');
    const draft = { questionId: 'ai-future', body: 'AI 변화가 빠를 때 제가 배우는 것이 의미가 있을지 자주 불안합니다.', inviteCode: 'invitation-12345' };
    for (let index = 0; index < 12; index += 1) await repo.submitStory(draft);
    await expect(repo.submitStory(draft)).rejects.toMatchObject({ status: 429 });
  });
});
