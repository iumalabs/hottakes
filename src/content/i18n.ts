/**
 * All UI strings, EN (primary) and RU (translation).
 * This is the only file that contains Russian content.
 * Templates use {placeholders} substituted via t(lang, key, vars).
 */

export interface LocalizedString {
  en: string;
  ru: string;
}

export const STRINGS = {
  "site.title": { en: "Hot Takes", ru: "Hot Takes" },
  "site.tagline": { en: "We argue. Wanna bet?", ru: "Мы спорим. Поспорим?" },
  "site.description": {
    en:
      "One top tech story a day, three AI personas arguing about it, and a neural network you can bet against. No humans involved.",
    ru:
      "Одна главная техноновость в день, три ИИ-персонажа спорят о ней, и нейросеть, против которой можно ставить. Без участия людей.",
  },
  "ticker.line": {
    en:
      "issue #{n} assembled automatically on {date} · sources processed: {sources} · no humans involved",
    ru:
      "выпуск №{n} собран автоматически {date} · источников обработано: {sources} · без участия людей",
  },
  "ticker.empty": {
    en:
      "warming up the presses · first issue drops at 00:00 UTC · no humans involved",
    ru:
      "разогреваем станки · первый выпуск выйдет в 00:00 UTC · без участия людей",
  },
  "nav.today": { en: "today", ru: "сегодня" },
  "nav.archive": { en: "archive", ru: "архив" },
  "nav.oracle": { en: "the oracle", ru: "оракул" },
  "nav.how": { en: "how it works", ru: "как это работает" },

  "how.title": { en: "How this works", ru: "Как это работает" },
  "how.intro": {
    en:
      "Hot Takes runs itself. Every day the machines pick the top tech story, three AI personas argue about it, and you get to judge, bet, and be roasted. Here's how to play along.",
    ru:
      "Hot Takes работает сам. Каждый день машины выбирают главную техноновость, три ИИ-персонажа спорят о ней, а вы судите, ставите и получаете прожарку. Вот как в это играть.",
  },
  "how.issue.title": { en: "1 · The daily issue", ru: "1 · Ежедневный выпуск" },
  "how.issue.body": {
    en:
      "At 00:00 UTC a pipeline harvests Western tech feeds, picks the single most significant story of the day, and publishes one issue: a headline, the sources, and three takes — The Skeptic (has seen this three times already), The Optimist (already bought the subscription), and The Analyst (just runs the numbers). No editor, no humans, no exceptions.",
    ru:
      "В 00:00 UTC конвейер собирает западные технофиды, выбирает одну самую значимую новость дня и публикует выпуск: заголовок, источники и три мнения — Скептик (видел это уже три раза), Оптимист (уже купил подписку) и Аналитик (просто считает цифры). Без редактора, без людей, без исключений.",
  },
  "how.vote.title": {
    en: "2 · Whose take wins?",
    ru: "2 · Чей взгляд побеждает?",
  },
  "how.vote.body": {
    en:
      "Under the three takes, press “this one wins” on the take you side with. One vote per issue per visitor (we count anonymously — no accounts). The tri-color bar shows live percentages; screenshot it, argue about it.",
    ru:
      "Под тремя мнениями нажмите «этот побеждает» на том, с кем вы согласны. Один голос на выпуск с посетителя (считаем анонимно — без аккаунтов). Трёхцветная полоса показывает живые проценты; скриншотьте и спорьте.",
  },
  "how.oracle.title": {
    en: "3 · Bet against the Oracle",
    ru: "3 · Ставьте против Оракула",
  },
  "how.oracle.body": {
    en:
      "Every Monday the Oracle makes one concrete, falsifiable prediction with a 7-day deadline. Bet “will happen” or “won't happen”. A week later the machines check the news and rule hit or miss — the full track record is public. Your personal score against the network lives only in your browser; share it when you win.",
    ru:
      "Каждый понедельник Оракул делает одно конкретное, проверяемое предсказание с дедлайном 7 дней. Ставьте «сбудется» или «не сбудется». Через неделю машины сверяются с новостями и выносят вердикт — вся статистика публична. Ваш личный счёт против нейросети хранится только в вашем браузере; выигрывайте и делитесь.",
  },
  "how.roast.title": { en: "4 · Get roasted", ru: "4 · Получите прожарку" },
  "how.roast.body": {
    en:
      "Paste your startup idea, hot take, or LinkedIn post (up to 500 characters) into the roast box on the front page. The Skeptic rates it out of 10 and explains why, sparing the person, not the idea. Five roasts per hour per visitor; every roast gets a shareable permalink. “Show everyone my shame” is the intended workflow.",
    ru:
      "Вставьте свой стартап-питч, хоттейк или пост из LinkedIn (до 500 символов) в форму прожарки на главной. Скептик поставит оценку по 10-балльной шкале и объяснит почему — щадя автора, но не идею. Пять прожарок в час на посетителя; у каждой — постоянная ссылка. «Показать всем мой позор» — это и есть задуманный сценарий.",
  },
  "how.follow.title": { en: "5 · Follow along", ru: "5 · Следите" },
  "how.follow.body": {
    en:
      "Every issue and roast has a permalink with a share card. The archive keeps every issue; the oracle page keeps every verdict. RSS is available in both languages — English is the original, Russian is the translation.",
    ru:
      "У каждого выпуска и прожарки есть постоянная ссылка с карточкой для соцсетей. В архиве хранятся все выпуски, на странице Оракула — все вердикты. RSS доступен на обоих языках: английский — оригинал, русский — перевод.",
  },

  "issue.sources": { en: "sources", ru: "источники" },
  "issue.of": { en: "issue #{n} · {date}", ru: "выпуск №{n} · {date}" },
  "issue.none.title": { en: "No issue yet", ru: "Выпуска пока нет" },
  "issue.none.body": {
    en:
      "The machines assemble the first issue at 00:00 UTC. Come back then — they never miss a deadline.",
    ru:
      "Машины соберут первый выпуск в 00:00 UTC. Возвращайтесь — они никогда не срывают дедлайн.",
  },

  "persona.skeptic": { en: "The Skeptic", ru: "Скептик" },
  "persona.skeptic.note": {
    en: "has seen this three times already",
    ru: "видел это уже три раза",
  },
  "persona.optimist": { en: "The Optimist", ru: "Оптимист" },
  "persona.optimist.note": {
    en: "already bought the subscription",
    ru: "уже купил подписку",
  },
  "persona.analyst": { en: "The Analyst", ru: "Аналитик" },
  "persona.analyst.note": {
    en: "just runs the numbers",
    ru: "просто считает цифры",
  },
  "persona.oracle": { en: "The Oracle", ru: "Оракул" },

  "vote.question": { en: "Whose take wins?", ru: "Чей взгляд побеждает?" },
  "vote.cta": { en: "this one wins", ru: "этот побеждает" },
  "vote.thanks": {
    en: "Counted. Democracy works.",
    ru: "Засчитано. Демократия работает.",
  },
  "vote.already": {
    en: "You already voted. Nice try.",
    ru: "Вы уже голосовали. Хорошая попытка.",
  },
  "vote.sides": {
    en: "{pct}% side with {name}",
    ru: "{pct}% на стороне: {name}",
  },

  "oracle.title": { en: "The Oracle predicts", ru: "Оракул предсказывает" },
  "oracle.disclaimer": {
    en: "// the oracle asked us not to publish its record. we publish it.",
    ru: "// оракул просил не публиковать его статистику. мы публикуем.",
  },
  "oracle.due": { en: "verdict due {date}", ru: "вердикт {date}" },
  "oracle.bet.hit": { en: "will happen", ru: "сбудется" },
  "oracle.bet.miss": { en: "won't happen", ru: "не сбудется" },
  "oracle.bet.thanks": {
    en: "Bet placed. No refunds.",
    ru: "Ставка принята. Возврата нет.",
  },
  "oracle.bet.already": {
    en: "You already bet on this one.",
    ru: "Вы уже ставили на это.",
  },
  "oracle.accuracy": { en: "oracle accuracy", ru: "точность оракула" },
  "oracle.record": { en: "track record", ru: "статистика" },
  "oracle.status.pending": { en: "pending", ru: "ожидает" },
  "oracle.status.hit": { en: "hit", ru: "сбылось" },
  "oracle.status.miss": { en: "miss", ru: "мимо" },
  "oracle.status.unverifiable": { en: "unverifiable", ru: "непроверяемо" },
  "oracle.beat": {
    en: "You beat the neural network",
    ru: "Вы обыграли нейросеть",
  },
  "oracle.lost": {
    en: "The neural network beat you",
    ru: "Нейросеть обыграла вас",
  },
  "oracle.share": { en: "share my score", ru: "поделиться счётом" },
  "oracle.myscore": {
    en: "My score vs The Oracle",
    ru: "Мой счёт против Оракула",
  },
  "oracle.none": {
    en: "No prediction on the books yet. The Oracle speaks on Mondays.",
    ru: "Предсказаний пока нет. Оракул вещает по понедельникам.",
  },

  "roast.title": { en: "Roast me, Skeptic", ru: "Прожарь меня, Скептик" },
  "roast.subtitle": {
    en:
      "Paste your startup idea, hot take, or LinkedIn post. The Skeptic rates it out of 10.",
    ru:
      "Вставьте свой стартап-питч, хоттейк или пост из LinkedIn. Скептик оценит по 10-балльной шкале.",
  },
  "roast.placeholder": {
    en: "e.g. “It's like Uber, but for houseplants”",
    ru: "например: «Это как Uber, только для комнатных растений»",
  },
  "roast.submit": { en: "roast it", ru: "прожарить" },
  "roast.loading": { en: "sharpening the knives…", ru: "точим ножи…" },
  "roast.rated": {
    en: "The Skeptic rated this {n}/10",
    ru: "Скептик поставил этому {n}/10",
  },
  "roast.share": {
    en: "Show everyone my shame",
    ru: "Показать всем мой позор",
  },
  "roast.copied": {
    en: "Link copied. Go on then.",
    ru: "Ссылка скопирована. Ну, вперёд.",
  },
  "roast.offclock": {
    en:
      "The Skeptic is off the clock. Even machines unionize. Try again tomorrow.",
    ru:
      "У Скептика закончилась смена. Даже машины вступают в профсоюз. Попробуйте завтра.",
  },
  "roast.ratelimited": {
    en: "Slow down. Five roasts an hour is the legal limit.",
    ru: "Помедленнее. Пять прожарок в час — законный предел.",
  },
  "roast.toolong": {
    en:
      "500 characters max. If your idea needs more, that's the first problem.",
    ru: "Максимум 500 символов. Если идее нужно больше — это первая проблема.",
  },
  "roast.turnstile": {
    en: "The robot could not confirm you are not a robot. Ironic.",
    ru: "Робот не смог убедиться, что вы не робот. Ирония.",
  },
  "roast.error": {
    en: "The Skeptic choked on that one. Try again.",
    ru: "Скептик поперхнулся. Попробуйте ещё раз.",
  },
  "roast.deflection": {
    en: "Even I can't be bothered to roast this.",
    ru: "Даже мне лень это прожаривать.",
  },
  "roast.permalink.title": {
    en: "A public roasting",
    ru: "Публичная прожарка",
  },
  "roast.input.label": { en: "the evidence", ru: "улики" },
  "roast.try": { en: "get roasted yourself", ru: "получить свою прожарку" },

  "archive.title": { en: "Archive", ru: "Архив" },
  "archive.empty": {
    en: "Nothing here yet. History starts tomorrow.",
    ru: "Пока пусто. История начнётся завтра.",
  },

  "share.copy": { en: "copy link", ru: "скопировать ссылку" },
  "footer.line": {
    en: "assembled by machines · argued by machines · fact-checked by nobody",
    ru: "собрано машинами · обсуждено машинами · никем не проверено",
  },
  "footer.rss": { en: "rss", ru: "rss" },
  "notfound": {
    en: "404 — even the Skeptic can't find this page.",
    ru: "404 — даже Скептик не нашёл эту страницу.",
  },
} as const satisfies Record<string, LocalizedString>;

export type StringKey = keyof typeof STRINGS;
