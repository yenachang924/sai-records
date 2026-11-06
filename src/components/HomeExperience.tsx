'use client'

import { useEffect, useState } from 'react'

type Question = { id: string; text: string; theme: string }
type Story = { id: string; questionId: string; questionText: string; body: string; createdAt: string; replyCount: number }

export function HomeExperience() {
  const [questions, setQuestions] = useState<Question[]>([])
  const [stories, setStories] = useState<Story[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [loadingQuestions, setLoadingQuestions] = useState(true)
  const [loadingStories, setLoadingStories] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/questions').then(async response => {
      if (!response.ok) throw new Error('질문을 불러오지 못했어요.')
      return response.json()
    }).then(questionData => {
      if (active) setQuestions(questionData.questions)
    }).catch(cause => {
      if (active) setError(cause instanceof Error ? cause.message : '잠시 후 다시 시도해 주세요.')
    }).finally(() => { if (active) setLoadingQuestions(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    const path = selected ? `/api/stories?questionId=${encodeURIComponent(selected)}` : '/api/stories'
    setLoadingStories(true)
    setStories([])
    fetch(path).then(async response => {
      if (!response.ok) throw new Error('이야기를 불러오지 못했어요.')
      return response.json()
    }).then(result => { if (active) { setStories(result.stories); setError('') } })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : '잠시 후 다시 시도해 주세요.') })
      .finally(() => { if (active) setLoadingStories(false) })
    return () => { active = false }
  }, [selected])

  return <>
    <section className="intro" aria-labelledby="intro-title">
      <div className="intro-kicker"><span className="tiny-star">✳</span> 기술과 마음 사이</div>
      <h1 id="intro-title">어쩌면 우리 모두<br /><em>조금씩 막막합니다.</em></h1>
      <p>빠르게 변하는 테크의 세계에서, 나만 제자리에 서 있는 것 같은 날. 여기에는 같은 질문을 품은 사람들이 있습니다.</p>
      <a className="button button-primary" href="/write">내 이야기 꺼내기 <span aria-hidden="true">↗</span></a>
      <div className="intro-aside">정답보다, 서로의 진짜 경험을.</div>
    </section>

    <section className="questions-section" aria-labelledby="questions-title">
      <div className="section-heading"><div><span className="eyebrow">마음을 여는 질문</span><h2 id="questions-title">어떤 생각이 머물러 있나요?</h2></div><p>답하고 싶은 질문에서 시작해도 좋아요.</p></div>
      {loadingQuestions && <p className="muted">질문을 펼치는 중이에요…</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="question-grid">
        {questions.map((question, index) => <a className="question-card" href={`/write?questionId=${encodeURIComponent(question.id)}`} key={question.id}>
          <span className="question-index">{String(index + 1).padStart(2, '0')} / {question.theme}</span>
          <strong>{question.text}</strong>
          <span className="question-arrow" aria-hidden="true">↗</span>
        </a>)}
      </div>
    </section>

    <section className="stories-section" aria-labelledby="stories-title">
      <div className="section-heading"><div><span className="eyebrow">서로의 이야기</span><h2 id="stories-title">비슷한 마음을 만나 보세요</h2></div><p>하나의 고민, 여러 사람의 경험.</p></div>
      <div className="filter-row" aria-label="이야기 질문별 보기">
        <button className={selected === null ? 'filter active' : 'filter'} onClick={() => setSelected(null)}>모든 이야기</button>
        {questions.map(question => <button className={selected === question.id ? 'filter active' : 'filter'} onClick={() => setSelected(question.id)} key={question.id}>{question.theme}</button>)}
      </div>
      <div className="story-list">
        {stories.map(story => <a className="story-card" href={`/story/${story.id}`} key={story.id}>
          <div className="story-card-top"><span className="eyebrow">익명의 이야기</span><span className="story-date">{new Date(story.createdAt).toLocaleDateString('ko-KR')}</span></div>
          <p>{story.body}</p>
          <div className="story-card-bottom"><span>경험 {story.replyCount}개</span><span aria-hidden="true">이야기 읽기 ↗</span></div>
        </a>)}
        {!loadingStories && !error && stories.length === 0 && <div className="empty-state"><span className="tiny-star">✳</span><p>아직 이 질문에 대한 이야기가 없어요.<br />첫 마음을 남겨 주세요.</p></div>}
      </div>
    </section>
  </>
}
