// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { StoryDetail } from './StoryDetail'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('renders experience replies and curated perspectives for a published story', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ story: {
    id: 's1', questionId: 'q1', questionText: '내가 뒤처지고 있나요?', body: '매일 불안해요.', createdAt: '2026-11-05T00:00:00Z',
    replies: [{ id: 'r1', parentId: null, body: '저도 같은 시간을 지났어요.', isAuthor: false, createdAt: '2026-11-05T00:00:00Z' }],
    resources: [{ id: 'u1', title: '다른 관점', url: 'https://example.com', context: '속도를 다르게 보는 글' }], related: [],
  } }) }))
  render(<StoryDetail id="s1" />)
  await waitFor(() => expect(screen.getByText('매일 불안해요.')).toBeTruthy())
  expect(screen.getByText('저도 같은 시간을 지났어요.')).toBeTruthy()
  expect(screen.getByRole('link', { name: /다른 관점/ })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /이 경험에 답하기/ }))
  expect(screen.getByLabelText('나의 경험')).toBeTruthy()
})
