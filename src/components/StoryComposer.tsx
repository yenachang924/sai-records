'use client'

import { FormEvent, useState } from 'react'

type Props = { questionId: string; question: string }

export function StoryComposer({ questionId, question }: Props) {
  const [body, setBody] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [manageUrl, setManageUrl] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      const response = await fetch('/api/stories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId, body, inviteCode }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || '고민을 보내지 못했어요. 다시 시도해 주세요.')
      setManageUrl(`${window.location.origin}/story/${result.id}/manage?token=${encodeURIComponent(result.manageToken)}`)
      setBody('')
      setInviteCode('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '연결을 확인하고 다시 시도해 주세요.')
    } finally {
      setPending(false)
    }
  }

  if (manageUrl) return (
    <section className="confirmation" aria-live="polite">
      <span className="eyebrow">이야기를 맡겼어요</span>
      <h2>운영자가 읽은 뒤 공개됩니다.</h2>
      <p>아래 비밀 링크를 지금 저장해 주세요. 답글 확인, 대화 참여, 글 삭제에 필요하며 잃어버리면 복구할 수 없습니다.</p>
      <a className="button button-primary" href={manageUrl}>내 이야기 관리 링크 열기</a>
      <button className="text-button" type="button" onClick={() => navigator.clipboard?.writeText(manageUrl)}>링크 복사하기</button>
    </section>
  )

  return (
    <form className="composer" onSubmit={submit}>
      <span className="eyebrow">한 가지 질문에서 시작해요</span>
      <h2>{question}</h2>
      <p className="privacy-note">승인된 이야기는 누구나 읽을 수 있습니다. 이름·연락처·학교·회사처럼 나를 알아볼 수 있는 정보는 적지 말아 주세요.</p>
      <label htmlFor="story-body">나의 이야기</label>
      <textarea id="story-body" value={body} onChange={event => setBody(event.target.value)} required rows={8} placeholder="정리되지 않은 마음이어도 괜찮아요. 지금 느끼는 것부터 적어 주세요." />
      <label htmlFor="story-invite">초대 코드</label>
      <input id="story-invite" value={inviteCode} onChange={event => setInviteCode(event.target.value)} required autoComplete="off" placeholder="초대받은 코드를 입력해 주세요" />
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-primary" type="submit" disabled={pending}>{pending ? '보내는 중…' : '고민 보내기'}</button>
      <p className="fine-print">이 공간은 전문 상담 서비스가 아닙니다. 서로의 경험을 조심스럽게 나누는 곳입니다.</p>
    </form>
  )
}
