# 사이의 기록

테크 진로의 막막함을 익명으로 나누는 질문 중심 웹앱입니다. 읽기는 공개, 작성은 초대 코드로 제한됩니다. 새 고민은 운영자 승인 후 공개됩니다.

## 실행

Node.js 22 이상과 PostgreSQL이 필요합니다.

1. `npm install`
2. `.env.example`을 `.env.local`로 복사하고 아래 환경 변수를 설정합니다.
3. 같은 `DATABASE_URL`을 셸 환경 변수로 설정한 뒤 `npm run db:migrate`를 실행합니다. 마이그레이션은 질문 6개를 함께 넣습니다.
4. `npm run dev`로 로컬 서버를 시작합니다.
5. `/admin`에 로그인해 초대 코드를 만들고, 자료를 질문별로 연결합니다.

| 변수 | 용도 |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 연결 문자열. 배포 환경에서는 TLS 연결을 사용하세요. |
| `ADMIN_PASSWORD_HASH` | 운영자 비밀번호의 SHA-256 hex 해시 |
| `ADMIN_SESSION_SECRET` | 충분히 긴 무작위 세션 서명 키 |
| `RATE_LIMIT_SECRET` | 작성 시도 제한에 사용할 별도의 무작위 HMAC 키 |

운영자 비밀번호 해시는 `node -e "process.stdout.write(require('node:crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" "원하는-비밀번호"`로 만들 수 있습니다. 실제 비밀번호를 셸 기록에 남기고 싶지 않다면 로컬의 비밀 관리 도구로 생성하세요. 세션 키와 속도 제한 키는 각각 `node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64url'))"`로 만들 수 있습니다. 이 값들은 저장소에 커밋하지 마세요.

## 배포

Vercel에 이 디렉터리를 Next.js 프로젝트로 연결하고 위 환경 변수를 설정합니다. 먼저 운영용 PostgreSQL에 `npm run db:migrate`를 실행합니다. 데이터베이스 계정은 앱에 필요한 권한만 부여하고, 연결 문자열을 브라우저에 노출하지 마세요. `npm run build`가 배포 전 검증 명령입니다.

파일럿 기간에는 메타데이터와 응답 헤더에 `noindex`가 설정됩니다. 승인된 글은 링크를 아는 누구나 읽을 수 있으므로, 작성 전에 개인정보를 적지 말라는 안내가 표시됩니다. 운영자는 승인 대기와 신고를 매일 확인해야 합니다.

요청 속도 제한은 Vercel에서 검증된 전달 IP를 HMAC 처리해 적용합니다. 다른 런타임에서는 모든 방문자가 하나의 공용 제한 버킷을 공유하므로, 운영 배포는 Vercel을 기준으로 합니다. 원본 IP는 데이터베이스에 저장하지 않습니다.

## 확인

- `npm test` — 단위·통합 테스트
- `npm run test:coverage` — 커버리지 기준 확인
- `npm run typecheck` — 타입 검사
- `npm run build` — 프로덕션 빌드
- `npm run test:e2e` — Chrome 브라우저 흐름 테스트. 테스트가 개발 서버를 시작하고 API 응답을 가로채므로 데이터베이스는 필요하지 않습니다. 로컬 Chrome 설치와 루프백 접속이 필요합니다.

실시간 채팅, 추천 알고리즘, 자동 콘텐츠 수집은 포함하지 않습니다. 외부 자료는 운영자가 원문 링크와 짧은 맥락을 등록합니다.
