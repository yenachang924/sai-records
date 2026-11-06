import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '사이의 기록 — 기술과 마음 사이',
  description: '빠르게 변하는 테크의 세계에서, 혼자 품고 있던 고민을 함께 나누는 곳.',
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body>
    <header className="site-header"><a className="brand" href="/" aria-label="사이의 기록 첫 화면"><span className="brand-mark">✳</span><span>사이의 기록</span></a><nav aria-label="주요 메뉴"><a href="/#stories-title">이야기 읽기</a><a href="/write">내 이야기 쓰기</a></nav></header>
    {children}
    <footer className="site-footer"><div><span className="brand-mark">✳</span><strong>사이의 기록</strong><p>기술과 마음 사이, 잠시 쉬어 가는 곳.</p></div><div><p>이곳은 전문 상담 서비스가 아닙니다.<br />서로의 경험을 존중하며 나눠 주세요.</p><a href="/admin">운영자</a></div></footer>
  </body></html>
}
