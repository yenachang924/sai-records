'use client'

import { FormEvent, useCallback, useEffect, useState } from 'react'
import './admin.css'

type QueueStory = { id: string; questionId: string; questionText: string; body: string; status: string; createdAt: string }
type Report = { id: string; targetType: 'story' | 'reply'; targetId: string; storyId: string | null; content: string | null; reason: string; createdAt: string }
type Question = { id: string; text: string; theme: string }

class RequestFailure extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

async function jsonRequest(path: string, options?: RequestInit) {
  const response = await fetch(path, options)
  const result = await response.json()
  if (!response.ok) throw new RequestFailure(result.error || '요청을 처리하지 못했어요.', response.status)
  return result
}

function postJson(path: string, body: unknown) {
  return jsonRequest(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
}

export function AdminDashboard() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null)
  const [password, setPassword] = useState('')
  const [stories, setStories] = useState<QueueStory[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [resource, setResource] = useState({ questionId: '', title: '', url: '', context: '' })
  const [newInvite, setNewInvite] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    try {
      const queue = await jsonRequest('/api/admin/queue')
      setStories(queue.stories)
      setReports(queue.reports)
      setAuthenticated(true)
      const questionData = await jsonRequest('/api/questions')
      setQuestions(questionData.questions)
      setResource(current => ({ ...current, questionId: current.questionId || questionData.questions[0]?.id || '' }))
    } catch (cause) {
      if (cause instanceof RequestFailure && cause.status === 401) { setAuthenticated(false); setError('') }
      else setError(cause instanceof Error ? cause.message : '운영 화면을 불러오지 못했어요.')
    }
  }, [])

  useEffect(() => { void load() }, [load])

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('login')
    setError('')
    try { await postJson('/api/admin/login', { password }); setPassword(''); await load() }
    catch (cause) { setError(cause instanceof Error ? cause.message : '로그인할 수 없어요.') }
    finally { setBusy('') }
  }

  async function act(path: string, body: unknown, label: string) {
    setBusy(path)
    setError('')
    setNotice('')
    try { await postJson(path, body); setNotice(label); await load() }
    catch (cause) { setError(cause instanceof Error ? cause.message : '요청을 처리하지 못했어요.') }
    finally { setBusy('') }
  }

  async function addResource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('resource')
    setError('')
    try {
      await postJson('/api/admin/resources', resource)
      setNotice('읽을 거리를 연결했어요.')
      setResource(current => ({ questionId: current.questionId, title: '', url: '', context: '' }))
    } catch (cause) { setError(cause instanceof Error ? cause.message : '자료를 저장하지 못했어요.') }
    finally { setBusy('') }
  }

  async function createInvite() {
    setBusy('invite')
    setError('')
    try { const result = await postJson('/api/admin/invites', {}); setNewInvite(result.code); setNotice('새 초대 코드를 만들었어요. 지금 복사해 전달해 주세요.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : '초대 코드를 만들지 못했어요.') }
    finally { setBusy('') }
  }

  async function logout() {
    try { await postJson('/api/admin/logout', {}); setAuthenticated(false); setNewInvite(''); setStories([]); setReports([]) }
    catch (cause) { setError(cause instanceof Error ? cause.message : '로그아웃하지 못했어요.') }
  }

  if (authenticated === null && !error) return <main className="admin-dashboard admin-loading">운영 화면을 불러오는 중이에요…</main>
  if (!authenticated) return <main className="admin-dashboard admin-login"><a href="/" className="admin-back">← 사이트로 돌아가기</a><form onSubmit={login} className="admin-login-card"><span className="admin-kicker">운영자 공간</span><h1>이야기를 지키는 자리</h1><p>승인 대기 중인 글과 신고를 확인합니다.</p><label htmlFor="admin-password">운영자 비밀번호</label><input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required />{error && <p role="alert" className="admin-error">{error}</p>}<button type="submit" disabled={busy === 'login'}>{busy === 'login' ? '확인 중…' : '들어가기'}</button></form></main>

  return <main className="admin-dashboard"><header className="admin-header"><div><span className="admin-kicker">운영자 공간</span><h1>이야기를 돌보는 일</h1><p>승인과 신고를 매일 확인해 주세요.</p></div><button type="button" className="admin-quiet" onClick={logout}>나가기</button></header>
    {error && <p role="alert" className="admin-error">{error}</p>}{notice && <p role="status" className="admin-notice">{notice}</p>}
    <div className="admin-grid"><section className="admin-panel"><div className="admin-panel-heading"><h2>승인 대기 <span>{stories.filter(story => story.status === 'pending').length}</span></h2><button className="admin-quiet" type="button" onClick={() => void load()}>새로고침</button></div>
      {stories.filter(story => story.status === 'pending').map(story => <article className="admin-item" key={story.id}><span className="admin-kicker">{story.questionText}</span><p>{story.body}</p><small>{new Date(story.createdAt).toLocaleString('ko-KR')}</small><div className="admin-actions"><button disabled={!!busy} type="button" onClick={() => void act(`/api/admin/stories/${story.id}`, { action: 'publish' }, '이야기를 공개했어요.')}>공개하기</button><button disabled={!!busy} type="button" className="admin-danger" onClick={() => void act(`/api/admin/stories/${story.id}`, { action: 'hide' }, '이야기를 숨겼어요.')}>숨기기</button></div></article>)}
      {stories.every(story => story.status !== 'pending') && <p className="admin-empty">기다리는 이야기가 없어요.</p>}
    </section><section className="admin-panel"><div className="admin-panel-heading"><h2>신고 <span>{reports.length}</span></h2></div>
      {reports.map(report => <article className="admin-item" key={report.id}><span className="admin-kicker">{report.targetType === 'story' ? '이야기' : '답글'} 신고 · {report.reason}</span><p>{report.content || '원문이 삭제되었거나 확인할 수 없습니다.'}</p>{report.storyId && <a className="admin-story-link" href={`/story/${report.storyId}`} target="_blank" rel="noopener noreferrer">원문 보기</a>}<div className="admin-actions"><button className="admin-danger" disabled={!!busy} type="button" onClick={() => void act(`/api/admin/${report.targetType === 'story' ? 'stories' : 'replies'}/${report.targetId}`, { action: 'hide' }, '신고 대상을 숨겼어요.')}>대상 숨기기</button><button disabled={!!busy} type="button" onClick={() => void act(`/api/admin/reports/${report.id}`, {}, '신고를 처리했어요.')}>처리 완료</button></div></article>)}
      {reports.length === 0 && <p className="admin-empty">확인할 신고가 없어요.</p>}
    </section></div>
    <div className="admin-grid admin-tools"><section className="admin-panel"><h2>읽을 거리 연결</h2><p className="admin-help">질문에 다른 관점의 글이나 영상을 2–3개 연결하세요. 제목과 짧은 맥락만 표시합니다.</p><form onSubmit={addResource} className="admin-form"><label htmlFor="resource-question">연결할 질문</label><select id="resource-question" value={resource.questionId} required onChange={event => setResource(current => ({ ...current, questionId: event.target.value }))}>{questions.map(question => <option key={question.id} value={question.id}>{question.theme} · {question.text}</option>)}</select><label htmlFor="resource-title">자료 제목</label><input id="resource-title" value={resource.title} required onChange={event => setResource(current => ({ ...current, title: event.target.value }))} /><label htmlFor="resource-url">자료 URL</label><input id="resource-url" type="url" value={resource.url} required onChange={event => setResource(current => ({ ...current, url: event.target.value }))} /><label htmlFor="resource-context">자료 맥락</label><textarea id="resource-context" rows={3} value={resource.context} required onChange={event => setResource(current => ({ ...current, context: event.target.value }))} /><button type="submit" disabled={busy === 'resource'}>{busy === 'resource' ? '연결 중…' : '자료 연결하기'}</button></form></section>
    <section className="admin-panel"><h2>초대 코드</h2><p className="admin-help">새 코드는 한 번만 표시됩니다. 작성하려는 사람에게 안전하게 전달하세요.</p><button type="button" disabled={busy === 'invite'} onClick={() => void createInvite()}>{busy === 'invite' ? '만드는 중…' : '새 코드 만들기'}</button>{newInvite && <div className="admin-code"><strong>방금 만든 코드</strong><code>{newInvite}</code><button type="button" className="admin-quiet" onClick={() => void navigator.clipboard?.writeText(newInvite)}>코드 복사</button></div>}</section></div>
  </main>
}
