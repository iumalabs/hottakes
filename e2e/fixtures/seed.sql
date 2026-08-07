-- Deterministic extra fixtures for the e2e suite, layered on top of
-- scripts/seed.sql (which owns id=1 for issues/predictions and
-- id='demo00000001' for roasts). Every id/date here is owned by e2e and must
-- never collide with the base seed.

INSERT OR REPLACE INTO issues (
  id, issue_no, date, headline_en, headline_ru, sources_json,
  skeptic_en, skeptic_ru, optimist_en, optimist_ru, analyst_en, analyst_ru,
  raw_cluster_json, created_at
) VALUES (
  2, 2, date('now', '-1 day'),
  'E2E Fixture: Yesterday''s Issue For Archive Coverage',
  'E2E-фикстура: вчерашний выпуск для проверки архива',
  '[{"source":"E2E Source","title":"Fixture item","url":"https://example.com/e2e"}]',
  'Skeptic take (en) for the e2e archive/permalink fixture issue.',
  'Скептик (ru): фикстура для архива и постоянной ссылки.',
  'Optimist take (en) for the e2e archive/permalink fixture issue.',
  'Оптимист (ru): фикстура для архива и постоянной ссылки.',
  'Analyst take (en) for the e2e archive/permalink fixture issue.',
  'Аналитик (ru): фикстура для архива и постоянной ссылки.',
  '{"story_title":"e2e fixture","item_indices":[0]}',
  datetime('now', '-1 day')
);

-- Resolved predictions: one hit, one miss, one unverifiable — covers every
-- oracle.status.* badge and the client-side personal-score grid.
INSERT OR REPLACE INTO predictions (
  id, issue_id, text_en, text_ru, made_at, due_date, status, verdict_en, verdict_ru, checked_at
) VALUES
  (2, 2,
   'E2E fixture prediction that resolved as a HIT.',
   'E2E-фикстура прогноза, который сбылся (HIT).',
   date('now', '-8 days'), date('now', '-1 day'), 'hit',
   'It happened, verified against harvested sources.',
   'Это произошло, подтверждено источниками.',
   datetime('now', '-1 day')),
  (3, 2,
   'E2E fixture prediction that resolved as a MISS.',
   'E2E-фикстура прогноза, который не сбылся (MISS).',
   date('now', '-9 days'), date('now', '-2 day'), 'miss',
   'It did not happen within the window.',
   'Этого не произошло в отведённый срок.',
   datetime('now', '-2 day')),
  (4, 2,
   'E2E fixture prediction that resolved as UNVERIFIABLE.',
   'E2E-фикстура прогноза, который не поддаётся проверке (UNVERIFIABLE).',
   date('now', '-10 days'), date('now', '-3 day'), 'unverifiable',
   'Insufficient evidence in the harvested sources to call it.',
   'Источников недостаточно, чтобы вынести вердикт.',
   datetime('now', '-3 day'));

-- A hidden roast: must 404 on its public permalink and never appear in the sitemap.
INSERT OR REPLACE INTO roasts (id, lang, input_text, roast_text, score, created_at, visible)
VALUES (
  'e2ehidden001', 'en',
  'E2E fixture: this roast must stay hidden.',
  'Hidden roast body — should never be reachable via /roast/e2ehidden001.',
  1, datetime('now'), 0
);

-- A visible roast whose stored text contains HTML/script-like content — both
-- the input quote and the verdict body must render as escaped text, never as
-- live markup (README: "all user text HTML-escaped server-side").
INSERT OR REPLACE INTO roasts (id, lang, input_text, roast_text, score, created_at, visible)
VALUES (
  'e2exsscheck1', 'en',
  'It''s Uber for <img src=x onerror=alert(1)> plants & "quotes".',
  'Nice try, <script>alert(document.cookie)</script> but this is just text & should render literally.',
  4, datetime('now'), 1
);

INSERT OR REPLACE INTO votes (issue_id, persona, count) VALUES
  (2, 'skeptic', 5), (2, 'optimist', 3), (2, 'analyst', 2);
INSERT OR REPLACE INTO bets (prediction_id, choice, count) VALUES
  (2, 'hit', 4), (2, 'miss', 1);
