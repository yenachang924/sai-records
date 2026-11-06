// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ManageStory } from './ManageStory'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('shows approval status only through the private management link', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ story: { id: 's1', questionId: 'q1', body: '내 고민', status: 'pending', createdAt: '2026-11-05T00:00:00Z', replies: [] } }) }))
  render(<ManageStory id="s1" token="secret" />)
  await waitFor(() => expect(screen.getByText(/승인을 기다리고 있어요/)).toBeTruthy())
  expect(screen.getByText('내 고민')).toBeTruthy()
  expect(screen.getByRole('button', { name: '이야기 삭제' })).toBeTruthy()
})
