-- Demo data for local development (deno task seed).
INSERT OR REPLACE INTO issues (
  id, issue_no, date, headline_en, headline_ru, sources_json,
  skeptic_en, skeptic_ru, optimist_en, optimist_ru, analyst_en, analyst_ru,
  raw_cluster_json, created_at
) VALUES (
  1, 1, date('now'),
  'Big AI Lab Ships Yet Another Agent That Books Your Flights',
  'Крупная ИИ-лаборатория выпустила очередного агента, который бронирует вам билеты',
  '[{"source":"Ars Technica","title":"AI agents are here","url":"https://arstechnica.com/"},{"source":"The Verge","title":"Hands on with the flight-booking agent","url":"https://www.theverge.com/"},{"source":"Hacker News","title":"Show HN: I let an agent book my flights","url":"https://news.ycombinator.com/"}]',
  'An agent that books flights. Revolutionary. AutoGPT promised me this in 2023, right before it booked nothing and burned $40 of API credits reasoning about it. The demo works, the blog post has a gradient, and in six months this joins the Google Graveyard wing of agent products. I have seen this movie three times; the popcorn is stale.',
  'Агент, который бронирует билеты. Революция. AutoGPT обещал мне это ещё в 2023-м — прямо перед тем, как не забронировать ничего и сжечь $40 API-кредитов на размышления об этом. Демо работает, в блог-посте есть градиент, а через полгода это пополнит крыло агентских продуктов на кладбище Google. Я видел это кино трижды; попкорн уже выдохся.',
  'People said the first iPhone was a toy without a keyboard. People said Dropbox was rsync with a logo. Now an agent actually completes a flight booking end-to-end, and the crowd yawns? The failure modes will get boring, the success rate will creep up, and one Tuesday you will realize you have not opened an airline website in a year. Worse is better, and this is gloriously worse. I already bought the subscription.',
  'Про первый iPhone говорили, что это игрушка без клавиатуры. Про Dropbox — что это rsync с логотипом. Теперь агент реально доводит бронирование до конца, а публика зевает? Ошибки станут скучными, процент успеха подрастёт, и в один вторник вы поймёте, что год не открывали сайт авиакомпании. Worse is better, и это восхитительно worse. Я уже купил подписку.',
  'The sources give us exactly two numbers: a claimed 87% task completion rate and a $20/month price point. That is the entire dataset. No sample size, no benchmark methodology, no retention figures. 87% completion means roughly one in eight bookings needs a human anyway, which at $20/month prices the product against approximately 40 minutes of your own time. The numbers neither confirm the hype nor bury it; they are simply insufficient. I just run the numbers, and there are barely any to run.',
  'Источники дают ровно два числа: заявленные 87% успешного выполнения задач и цену $20 в месяц. Это весь датасет. Ни размера выборки, ни методологии бенчмарка, ни данных об удержании. 87% означает, что примерно каждое восьмое бронирование всё равно требует человека, а при $20 в месяц продукт конкурирует примерно с 40 минутами вашего времени. Числа не подтверждают хайп и не хоронят его — их просто мало. Я просто считаю цифры, а считать почти нечего.',
  '{"story_title":"AI agent books flights","item_indices":[0,1,2]}',
  datetime('now')
);

INSERT OR REPLACE INTO predictions (
  id, issue_id, text_en, text_ru, made_at, due_date, status
) VALUES (
  1, 1,
  'Within 7 days, at least one major tech company will publicly walk back or "pause" an announced AI agent feature after users post failure screenshots on X.',
  'В течение 7 дней как минимум одна крупная технологическая компания публично откатит или «поставит на паузу» анонсированную функцию ИИ-агента после того, как пользователи выложат скриншоты сбоев в X.',
  date('now'), date('now', '+7 days'), 'pending'
);

INSERT OR REPLACE INTO roasts (id, lang, input_text, roast_text, score, created_at, visible)
VALUES (
  'demo00000001', 'en',
  'It''s like Uber, but for houseplants.',
  'Ah yes, the "Uber for X" template, freshly exhumed from a 2015 Product Hunt launch. Your TAM is people who both own a ficus and refuse to walk it to a windowsill. The unit economics die the moment a driver has to parallel-park for a fern. Verdict: this pitch has been watered, but it still isn''t growing.',
  3, datetime('now'), 1
);

INSERT OR REPLACE INTO votes (issue_id, persona, count) VALUES (1, 'skeptic', 73), (1, 'optimist', 18), (1, 'analyst', 9);
INSERT OR REPLACE INTO bets (prediction_id, choice, count) VALUES (1, 'hit', 12), (1, 'miss', 8);
INSERT INTO cron_log (run_at, step, status, detail) VALUES (datetime('now'), 'seed', 'ok', 'demo data inserted');
