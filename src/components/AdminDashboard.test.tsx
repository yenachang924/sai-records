// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AdminDashboard } from './AdminDashboard'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('logs in and publishes a pending story from the moderation queue', async () => {
  let loggedIn = false
  const fetchMock = vi.fn(async (path: string, options?: RequestInit) => {
    if (path === '/api/admin/login') { loggedIn = true; return { ok: true, json: async () => ({ success: true }) } }
    if (path === '/api/admin/queue') return loggedIn
      ? { ok: true, json: async () => ({ stories: [{ id: 's1', questionId: 'q1', questionText: '어떤 마음인가요?', body: '나는 뒤처진 것 같아요.', status: 'pending', createdAt: '2026-11-05T00:00:00Z' }], reports: [] }) }
      : { ok: false, status: 401, json: async () => ({ error: '운영자 로그인이 필요합니다.' }) }
    if (path === '/api/admin/stories/s1' && options?.method === 'POST') return { ok: true, json: async () => ({ id: 's1' }) }
    return { ok: true, json: async () => ({ invites: [], questions: [] }) }
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<AdminDashboard />)
  await waitFor(() => expect(screen.getByLabelText('운영자 비밀번호')).toBeTruthy())
  expect(screen.queryByRole('alert')).toBeNull()
  fireEvent.change(screen.getByLabelText('운영자 비밀번호'), { target: { value: 'secret' } })
  fireEvent.click(screen.getByRole('button', { name: '들어가기' }))
  await waitFor(() => expect(screen.getByText('나는 뒤처진 것 같아요.')).toBeTruthy())
  fireEvent.click(screen.getByRole('button', { name: '공개하기' }))
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/admin/stories/s1', expect.objectContaining({ method: 'POST', body: JSON.stringify({ action: 'publish' }) })))
})

it('shows a submission error without losing the resource form', async () => {
  const fetchMock = vi.fn(async (path: string) => {
    if (path === '/api/admin/queue') return { ok: true, json: async () => ({ stories: [], reports: [] }) }
    if (path === '/api/questions') return { ok: true, json: async () => ({ questions: [{ id: 'q1', text: '어떤 마음인가요?', theme: '비교' }] }) }
    if (path === '/api/admin/invites') return { ok: true, json: async () => ({ invites: [] }) }
    return { ok: false, json: async () => ({ error: '저장할 수 없어요.' }) }
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<AdminDashboard />)
  await waitFor(() => expect(screen.getByLabelText('자료 제목')).toBeTruthy())
  fireEvent.change(screen.getByLabelText('자료 제목'), { target: { value: '다른 관점의 글' } })
  fireEvent.change(screen.getByLabelText('자료 URL'), { target: { value: 'https://example.com' } })
  fireEvent.change(screen.getByLabelText('자료 맥락'), { target: { value: '속도를 다르게 보는 글' } })
  fireEvent.click(screen.getByRole('button', { name: '자료 연결하기' }))
  await waitFor(() => expect(screen.getByText('저장할 수 없어요.')).toBeTruthy())
  expect((screen.getByLabelText('자료 제목') as HTMLInputElement).value).toBe('다른 관점의 글')
})

it('shows reported content and links to its story', async () => {
  vi.stubGlobal('fetch', vi.fn(async (path: string) => path === '/api/admin/queue'
    ? { ok: true, json: async () => ({ stories: [], reports: [{ id: 'rpt1', targetType: 'reply', targetId: 'r1', storyId: 's1', content: '상대를 비난하는 답글', reason: '공격적인 표현', createdAt: '2026-11-05T00:00:00Z' }] }) }
    : { ok: true, json: async () => ({ questions: [] }) }))
  render(<AdminDashboard />)
  await waitFor(() => expect(screen.getByText('상대를 비난하는 답글')).toBeTruthy())
  expect(screen.getByRole('link', { name: '원문 보기' }).getAttribute('href')).toBe('/story/s1')
})
