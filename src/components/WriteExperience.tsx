'use client'

import { useEffect, useState } from 'react'
import { StoryComposer } from './StoryComposer'

type Question = { id: string; text: string; theme: string }

export function WriteExperience({ questionId }: { questionId?: string }) {
  const [questions, setQuestions] = useState<Question[]>([])
  const [selected, setSelected] = useState(questionId || '')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    fetch('/api/questions').then(async response => {
      if (!response.ok) throw new Error('질문을 불러오지 못했어요.')
      return response.json()
    }).then(result => {
      if (!active) return
      setQuestions(result.questions)
      if (!questionId || !result.questions.some((item: Question) => item.id === questionId)) setSelected(result.questions[0]?.id || '')
    }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : '다시 시도해 주세요.') })
    return () => { active = false }
  }, [questionId])
  const chosen = questions.find(question => question.id === selected)
  return <main className="write-page">
    <a className="back-link" href="/">← 첫 화면으로</a>
    <div className="write-header"><span className="eyebrow">내 마음을 쓰는 시간</span><h1>어디서부터<br /><em>말해 볼까요?</em></h1><p>완벽하게 설명하지 않아도 괜찮아요. 지금 마음에 닿는 질문 하나를 골라 주세요.</p></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="write-layout"><aside className="prompt-picker" aria-label="질문 선택">{questions.map((question, index) => <button className={selected === question.id ? 'prompt-option selected' : 'prompt-option'} type="button" key={question.id} onClick={() => setSelected(question.id)}><span>{String(index + 1).padStart(2, '0')} · {question.theme}</span><strong>{question.text}</strong></button>)}</aside>
      <div>{chosen ? <StoryComposer key={chosen.id} questionId={chosen.id} question={chosen.text} /> : !error && <p className="muted">질문을 가져오는 중이에요…</p>}</div></div>
  </main>
}
