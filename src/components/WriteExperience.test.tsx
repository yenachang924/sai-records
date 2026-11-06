// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { WriteExperience } from './WriteExperience'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('preselects the prompt chosen from the home page', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ questions: [{ id: 'q1', text: '첫 질문', theme: 'AI' }, { id: 'q2', text: '두 번째 질문', theme: '진로' }] }) }))
  render(<WriteExperience questionId="q2" />)
  await waitFor(() => expect(screen.getByRole('heading', { name: '두 번째 질문' })).toBeTruthy())
})
