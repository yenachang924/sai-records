'use client'

import { FormEvent, useCallback, useEffect, useState } from 'react'

type Reply = { id: string; parentId: string | null; body: string; isAuthor: boolean; createdAt: string }
type Story = { id: string; questionId: string; questionText: string; body: string; createdAt: string; replies: Reply[]; resources: { id: string; title: string; url: string; context: string }[]; related: { id: string; body: string; createdAt: string }[] }

function ReportControl({ storyId, targetType, targetId }: { storyId: string; targetType: 'story' | 'reply'; targetId: string }) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  async function report(reason: string) {
    try {
      const response = await fetch(`/api/stories/${storyId}/reports`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ targetType, targetId, reason }) })
      if (!response.ok) throw new Error('신고를 보내지 못했어요.')
      setMessage('신고를 받았습니다. 운영자가 확인할게요.')
      setOpen(false)
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : '다시 시도해 주세요.') }
  }
  return <div className="report-control">
    <button className="quiet-button" type="button" onClick={() => setOpen(!open)}>신고</button>
    {open && <div className="report-options"><span>신고 이유</span>{([['personal_info', '개인정보 노출'], ['harassment', '공격적인 표현'], ['spam', '스팸·홍보'], ['other', '기타']] as const).map(([value, label]) => <button key={value} type="button" onClick={() => report(value)}>{label}</button>)}</div>}
    {message && <span className="small-message" role="status">{message}</span>}
  </div>
}

function ReplyForm({ storyId, parentId, manageToken, onSent }: { storyId: string; parentId?: string; manageToken?: string; onSent: () => void }) {
  const [body, setBody] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      const response = await fetch(`/api/stories/${storyId}/replies`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body, inviteCode, parentId, manageToken }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || '답글을 남기지 못했어요.')
      setBody('')
      onSent()
    } catch (cause) { setError(cause instanceof Error ? cause.message : '다시 시도해 주세요.') }
    finally { setPending(false) }
  }
  return <form className="reply-form" onSubmit={submit}>
    <label htmlFor={`reply-${parentId || 'root'}`}>나의 경험</label>
    <textarea id={`reply-${parentId || 'root'}`} rows={4} required value={body} onChange={event => setBody(event.target.value)} placeholder="조언보다 내가 겪은 일을 들려주세요." />
    <label htmlFor={`invite-${parentId || 'root'}`}>초대 코드</label>
    <input id={`invite-${parentId || 'root'}`} required value={inviteCode} onChange={event => setInviteCode(event.target.value)} autoComplete="off" />
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="button button-primary" disabled={pending} type="submit">{pending ? '남기는 중…' : '경험 남기기'}</button>
  </form>
}

function FeedbackPrompt() {
  const [result, setResult] = useState('')
  async function send(score: number) {
    try {
      const response = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ score }) })
      if (!response.ok) throw new Error('응답을 저장하지 못했어요.')
      setResult('응답해 주셔서 고마워요.')
    } catch { setResult('잠시 후 다시 시도해 주세요.') }
  }
  return <section className="feedback-panel"><span className="eyebrow">잠깐의 질문</span><h2>비슷한 고민을 하는 사람이<br />나뿐만이 아니라고 느꼈나요?</h2>
    {result ? <p role="status">{result}</p> : <div className="score-row" role="group" aria-label="공감 정도">{[1, 2, 3, 4, 5].map(score => <button key={score} type="button" onClick={() => send(score)} aria-label={`${score}점`}>{score}</button>)}</div>}
    <p className="fine-print">응답은 이 글이나 작성자와 연결하지 않습니다. 1은 전혀 아니에요, 5는 많이 그랬어요.</p>
  </section>
}

export function StoryDetail({ id, manageToken }: { id: string; manageToken?: string }) {
  const [story, setStory] = useState<Story | null>(null)
  const [error, setError] = useState('')
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/stories/${id}`)
      if (!response.ok) throw new Error('이 이야기를 찾을 수 없어요.')
      const result = await response.json()
      setStory(result.story)
      setError('')
    } catch (cause) { setError(cause instanceof Error ? cause.message : '다시 시도해 주세요.') }
  }, [id])
  useEffect(() => { void load() }, [load])

  if (error) return <div className="page-message" role="alert">{error}</div>
  if (!story) return <div className="page-message">이야기를 펼치는 중이에요…</div>

  return <main className="detail-page">
    <a className="back-link" href="/">← 모든 이야기로</a>
    <article className="story-hero"><span className="eyebrow">익명의 이야기 · {new Date(story.createdAt).toLocaleDateString('ko-KR')}</span><h1>{story.questionText}</h1><p>{story.body}</p><ReportControl storyId={id} targetType="story" targetId={id} /></article>
    <div className="detail-columns"><div className="main-column">
      <section className="replies-section"><div className="section-heading"><div><span className="eyebrow">함께 남긴 말</span><h2>서로의 경험</h2></div><span>{story.replies.length}개의 답글</span></div>
        {story.replies.filter(reply => !reply.parentId).map(reply => <div className="reply-thread" key={reply.id}><div className="reply-card"><div className="reply-meta"><strong>{reply.isAuthor ? '이야기 작성자' : '익명의 동료'}</strong><span>{new Date(reply.createdAt).toLocaleDateString('ko-KR')}</span></div><p>{reply.body}</p><div className="reply-actions"><button className="quiet-button" type="button" onClick={() => setReplyTo(replyTo === reply.id ? null : reply.id)}>답하기</button><ReportControl storyId={id} targetType="reply" targetId={reply.id} /></div></div>
          {story.replies.filter(child => child.parentId === reply.id).map(child => <div className="reply-card reply-child" key={child.id}><div className="reply-meta"><strong>{child.isAuthor ? '이야기 작성자' : '익명의 동료'}</strong><span>{new Date(child.createdAt).toLocaleDateString('ko-KR')}</span></div><p>{child.body}</p><ReportControl storyId={id} targetType="reply" targetId={child.id} /></div>)}
          {replyTo === reply.id && <ReplyForm storyId={id} parentId={reply.id} manageToken={manageToken} onSent={() => { setReplyTo(null); void load() }} />}</div>)}
        {story.replies.length === 0 && <p className="muted">아직 답글이 없어요. 당신의 경험이 첫 이야기가 될 수 있어요.</p>}
        <button className="button button-outline" type="button" onClick={() => setShowForm(!showForm)}>{showForm ? '작성 닫기' : '이 경험에 답하기'}</button>
        {showForm && <ReplyForm storyId={id} manageToken={manageToken} onSent={() => { setShowForm(false); void load() }} />}
      </section>
      <FeedbackPrompt />
    </div><aside className="side-column"><div className="side-card"><span className="eyebrow">다른 시선</span><h2>함께 읽을 거리</h2><p>이 질문을 조금 다르게 바라보는 글과 영상입니다.</p>{story.resources.map(resource => <a className="resource-link" key={resource.id} href={resource.url} target="_blank" rel="noopener noreferrer"><strong>{resource.title} ↗</strong><span>{resource.context}</span></a>)}{story.resources.length === 0 && <p className="muted">자료를 고르는 중이에요.</p>}</div>
      <div className="side-card"><span className="eyebrow">같은 질문</span><h2>또 다른 마음</h2>{story.related.map(item => <a className="related-link" key={item.id} href={`/story/${item.id}`}>{item.body}</a>)}{story.related.length === 0 && <p className="muted">아직 다른 이야기가 없어요.</p>}</div></aside></div>
  </main>
}
