// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { StoryComposer } from './StoryComposer'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('explains public visibility and preserves text when submission fails', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: '다시 시도해 주세요.' }) }))
  render(<StoryComposer questionId="q1" question="요즘 무엇이 가장 막막한가요?" />)
  expect(screen.getByText(/누구나 읽을 수 있습니다/)).toBeTruthy()
  fireEvent.change(screen.getByLabelText('나의 이야기'), { target: { value: '기술 변화가 너무 빨라서 막막해요.' } })
  fireEvent.change(screen.getByLabelText('초대 코드'), { target: { value: 'INVITE' } })
  fireEvent.click(screen.getByRole('button', { name: '고민 보내기' }))
  await waitFor(() => expect(screen.getByText('다시 시도해 주세요.')).toBeTruthy())
  expect((screen.getByLabelText('나의 이야기') as HTMLTextAreaElement).value).toBe('기술 변화가 너무 빨라서 막막해요.')
})
