'use client'

import { useEffect, useState } from 'react'
import { StoryDetail } from './StoryDetail'

type Managed = { id: string; questionId: string; body: string; status: 'pending' | 'published' | 'hidden'; createdAt: string; replies: unknown[] }

export function ManageStory({ id, token }: { id: string; token: string }) {
  const [story, setStory] = useState<Managed | null>(null)
  const [error, setError] = useState('')
  const [deleted, setDeleted] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!token) { setError('비밀 관리 링크가 필요합니다.'); return }
    let active = true
    fetch(`/api/stories/${id}/manage?token=${encodeURIComponent(token)}`)
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || '관리 링크를 확인할 수 없어요.')
        if (active) setStory(result.story)
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : '다시 시도해 주세요.') })
    return () => { active = false }
  }, [id, token])

  async function remove() {
    if (!window.confirm('이 이야기를 삭제할까요? 삭제하면 되돌릴 수 없습니다.')) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/stories/${id}/manage`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ manageToken: token }) })
      if (!response.ok) {
        const result = await response.json()
        throw new Error(result.error || '삭제하지 못했어요.')
      }
      setDeleted(true)
    } catch (cause) { setError(cause instanceof Error ? cause.message : '다시 시도해 주세요.') }
    finally { setBusy(false) }
  }

  if (deleted) return <main className="manage-page"><div className="confirmation"><span className="eyebrow">마지막 인사</span><h1>이야기를 삭제했어요.</h1><a className="button button-primary" href="/">첫 화면으로</a></div></main>
  if (error && !story) return <main className="manage-page"><div className="page-message" role="alert">{error}</div></main>
  if (!story) return <main className="manage-page"><div className="page-message">내 이야기를 찾는 중이에요…</div></main>

  return <main className="manage-page">
    <div className="manage-banner"><span className="eyebrow">나만의 비밀 링크</span><h1>내 이야기</h1><p>{story.status === 'pending' ? '승인을 기다리고 있어요. 공개되면 누구나 읽고 경험을 남길 수 있습니다.' : story.status === 'published' ? '이야기가 공개되었어요. 아래에서 답글을 확인하고 대화를 이어갈 수 있습니다.' : '현재 이 이야기는 공개되지 않습니다.'}</p>
      <div className="manage-actions">{story.status === 'published' && <a className="button button-outline" href={`/story/${id}`}>공개 글 보기 ↗</a>}<button className="text-button danger" type="button" disabled={busy} onClick={remove}>이야기 삭제</button></div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
    {story.status === 'published' ? <StoryDetail id={id} manageToken={token} /> : <article className="managed-body"><span className="eyebrow">내가 남긴 말</span><p>{story.body}</p></article>}
  </main>
}
