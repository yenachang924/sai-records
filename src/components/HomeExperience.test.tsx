// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { HomeExperience } from './HomeExperience'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('shows prompts and published stories without popularity ranking', async () => {
  vi.stubGlobal('fetch', vi.fn((path: string) => Promise.resolve({
    ok: true,
    json: async () => path === '/api/questions'
      ? { questions: [{ id: 'q1', text: '요즘 무엇이 가장 막막한가요?', theme: 'AI와 변화' }] }
      : { stories: [{ id: 's1', questionId: 'q1', questionText: '요즘 무엇이 가장 막막한가요?', body: '나는 아직 방향을 모르겠어요.', createdAt: '2026-11-05T00:00:00Z', replyCount: 2 }] },
  })))
  render(<HomeExperience />)
  await waitFor(() => expect(screen.getByText('요즘 무엇이 가장 막막한가요?')).toBeTruthy())
  expect(screen.getByText('나는 아직 방향을 모르겠어요.')).toBeTruthy()
  expect(screen.queryByText(/인기 순위/)).toBeNull()
})

it('loads stories for the selected question instead of filtering only the newest page', async () => {
  const fetchMock = vi.fn((path: string) => Promise.resolve({ ok: true, json: async () => {
    if (path === '/api/questions') return { questions: [{ id: 'q1', text: '무엇이 막막한가요?', theme: '진로' }] }
    if (path.includes('questionId=')) return { stories: [{ id: 'older', questionId: 'q1', questionText: '무엇이 막막한가요?', body: '예전에도 같은 고민을 했어요.', createdAt: '2026-10-01T00:00:00Z', replyCount: 1 }] }
    return { stories: [] }
  } }))
  vi.stubGlobal('fetch', fetchMock)
  render(<HomeExperience />)
  await waitFor(() => expect(screen.getByRole('button', { name: '진로' })).toBeTruthy())
  fireEvent.click(screen.getByRole('button', { name: '진로' }))
  await waitFor(() => expect(screen.getByText('예전에도 같은 고민을 했어요.')).toBeTruthy())
  expect(fetchMock).toHaveBeenCalledWith('/api/stories?questionId=q1')
})
