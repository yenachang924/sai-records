CREATE TABLE IF NOT EXISTS questions (
  id text PRIMARY KEY,
  text text NOT NULL,
  theme text NOT NULL,
  position integer NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS invites (
  code_hash text PRIMARY KEY,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stories (
  id uuid PRIMARY KEY,
  question_id text NOT NULL REFERENCES questions(id),
  body text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'hidden')),
  manage_token_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);

CREATE TABLE IF NOT EXISTS replies (
  id uuid PRIMARY KEY,
  story_id uuid NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES replies(id) ON DELETE CASCADE,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden')),
  is_author boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS resources (
  id uuid PRIMARY KEY,
  question_id text NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  title text NOT NULL,
  url text NOT NULL,
  context text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY,
  target_type text NOT NULL CHECK (target_type IN ('story', 'reply')),
  target_id uuid NOT NULL,
  reason text NOT NULL CHECK (reason IN ('spam', 'harassment', 'personal_info', 'other')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS feedback (
  id uuid PRIMARY KEY,
  score integer NOT NULL CHECK (score BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key_hash text PRIMARY KEY,
  hits integer NOT NULL,
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS stories_public_idx ON stories(status, published_at DESC);
CREATE INDEX IF NOT EXISTS replies_story_idx ON replies(story_id, created_at);
CREATE INDEX IF NOT EXISTS reports_open_idx ON reports(status, created_at);
CREATE INDEX IF NOT EXISTS rate_limits_expiry_idx ON rate_limits(expires_at);

INSERT INTO questions (id, text, theme, position) VALUES
  ('ai-future', 'AI가 빠르게 변할 때, 내가 배우는 게 의미 없다고 느낀 순간은?', 'AI와 변화', 1),
  ('compare', '다른 사람의 이력을 보고 가장 흔들린 순간은?', '비교', 2),
  ('direction', '요즘 어떤 길을 택해야 할지 막막한 이유는?', '진로', 3),
  ('learning', '공부는 하고 있지만 어디로 가는지 모르겠다고 느낀 적은?', '학습', 4),
  ('job-search', '취업 준비 중 남에게 쉽게 말하지 못한 마음은?', '취업', 5),
  ('rest', '잠시 멈추고 싶지만 멈추기 어렵다고 느끼는 이유는?', '번아웃', 6)
ON CONFLICT (id) DO NOTHING;
