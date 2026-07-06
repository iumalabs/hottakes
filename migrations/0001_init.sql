-- Hot Takes initial schema
CREATE TABLE issues (
  id INTEGER PRIMARY KEY,
  issue_no INTEGER UNIQUE,
  date TEXT UNIQUE,
  headline_en TEXT,
  headline_ru TEXT,
  sources_json TEXT,
  skeptic_en TEXT,
  skeptic_ru TEXT,
  optimist_en TEXT,
  optimist_ru TEXT,
  analyst_en TEXT,
  analyst_ru TEXT,
  raw_cluster_json TEXT,
  created_at TEXT
);

CREATE TABLE predictions (
  id INTEGER PRIMARY KEY,
  issue_id INTEGER,
  text_en TEXT,
  text_ru TEXT,
  made_at TEXT,
  due_date TEXT,
  status TEXT CHECK(status IN ('pending','hit','miss','unverifiable')),
  verdict_en TEXT,
  verdict_ru TEXT,
  checked_at TEXT
);

CREATE TABLE roasts (
  id TEXT PRIMARY KEY,
  lang TEXT,
  input_text TEXT,
  roast_text TEXT,
  score INTEGER,
  created_at TEXT,
  visible INTEGER DEFAULT 1
);

CREATE TABLE votes (
  issue_id INTEGER,
  persona TEXT,
  count INTEGER,
  PRIMARY KEY (issue_id, persona)
);

CREATE TABLE bets (
  prediction_id INTEGER,
  choice TEXT CHECK(choice IN ('hit','miss')),
  count INTEGER,
  PRIMARY KEY (prediction_id, choice)
);

-- Rolling 14-day window of harvested feed items (evidence base for verification).
CREATE TABLE harvest (
  id INTEGER PRIMARY KEY,
  date TEXT,
  source TEXT,
  title TEXT,
  url TEXT,
  summary TEXT
);
CREATE INDEX idx_harvest_date ON harvest(date);

CREATE TABLE cron_log (
  id INTEGER PRIMARY KEY,
  run_at TEXT,
  step TEXT,
  status TEXT,
  detail TEXT
);
