# VOCA blog — localization brief

Source (English, canonical): `scripts/blog/posts/<slug>/en.html` (6 articles) and `scripts/blog/i18n/en.json`.
Slugs: does-one-word-a-day-work, what-is-ngsl, little-english-every-day, easy-ways-to-learn-english, best-vocabulary-apps, home-screen-widget-learning.

For each target locale L write:
- `scripts/blog/posts/<slug>/L.html` for all 6 slugs
- `scripts/blog/i18n/L.json` — same shape as en.json (overwrite the placeholder that is there): translate every `ui` value and every `posts[slug]` field (tag, title, description, excerpt, keywords). Keep "{n}" in `min_read`.

## Goal
These are SEO/GEO articles for people in that country searching in their own language. Write like a skilled native content writer, not a literal translator: natural phrasing, native search terms in title / first paragraph / headings (e.g. zh-TW 背單字、英文單字、多益、學測; zh-CN 背单词、四六级、考研; ja 英単語 覚え方、TOEIC、英検; ko 영어 단어 외우기、토익; id/vi/th/es/pt their natural equivalents). Titles ≤ ~60 Latin chars or ~32 CJK chars; descriptions ≤ 155 Latin chars or ~80 CJK chars.

## Must keep exactly
- HTML structure: every tag, class (takeaways, faq-item, faq-q, faq-a, table-wrap, compare, is-voca, sources), attribute and href. Internal links like `href="blog/what-is-ngsl.html"` and `href="index.html"` stay byte-identical.
- All facts and numbers: 2,809 / about 2,800 words, 92%, 82%, 58%, 30%, 265 million, 10 encounters, 66 days, 317 experiments, 48 experiments, 26 studies, 33 studies, 8,000–9,000, 4,000–5,000, 95%/98%, prices and dates. Do not add new statistics, studies or claims about competitors.
- Sources lists: keep citations in their original English form (authors, titles, journals). You may translate the "Sources" heading only.
- Names: VOCA, NGSL, Anki, Quizlet, Duolingo, Memrise, Drops, Monkey Taps, App Store, iPhone, iOS.
- iPhone UI names (Add Widget, Done, Background App Refresh …) must be the official iOS labels in that language.

## Allowed localization
- You may replace an English-only example (e.g. "defenestration") with an equivalent that works for that audience, and mention local exams in at most one sentence or FAQ answer where natural (e.g. "useful for TOEIC preparation"), without adding new factual claims.
- Tone: warm and encouraging — small daily effort keeps adding up and you keep becoming a better you. Never promise guaranteed results.

## Check before finishing
For each file, confirm the sequence of tags/attributes equals the English source (e.g. compare `re.findall(r'<[^>]+>', s)` lists in python3). Report per locale: files written, tag check pass/fail, and anything uncertain.
