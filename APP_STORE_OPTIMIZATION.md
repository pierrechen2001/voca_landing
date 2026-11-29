# VOCA App Store 頁面優化方案

目標頁面：https://apps.apple.com/us/app/voca-daily-word/id6766444034
所有欄位都在 **App Store Connect** 修改（字數已實測，符合 Apple 上限）。

---

## 0. 現況診斷（依影響排序）

| # | 問題 | 影響 | 修法 |
|---|------|------|------|
| 1 | 類別是 **Utilities（工具程式）** | 學英文的人根本不會在這類找；排行榜、推薦全部錯位，「You Might Also Like」出現渡輪、記帳 App | 主類別改 **Education**，次類別 **Reference** |
| 2 | **美國商店的描述是中文** | 美國使用者看不懂，轉換率幾乎歸零 | en-US 用下方英文描述；中文移到 zh-TW / zh-CN 在地化 |
| 3 | **沒有副標題（Subtitle）** | 浪費 30 字的搜尋權重與第一印象 | 見下方 |
| 4 | 名稱 `VOCA - Daily Word` 沒有核心關鍵字 | 搜不到 "vocabulary"、"English" | 改為 `VOCA: Daily English Vocabulary` |
| 5 | 語言只顯示 **English**，但 App/官網號稱支援 10 種介面語言 | 各國使用者以為不支援母語 | Xcode 專案加入各語系 `.lproj`（或 String Catalog 的語系），Info.plist 設 `CFBundleLocalizations` |
| 6 | 內購名稱是 `VOCA PRO (終生)`、`(年)`、`(月)` | 美國使用者看到亂碼般的中文 | 每個 IAP 加 en-US 顯示名稱（見第 5 節） |
| 7 | **沒有評分** | 沒有社會證明，搜尋排名也吃虧 | App 內加 `requestReview`（見第 7 節） |
| 8 | 檔案 **127.7 MB** | 單字 App 這大小偏大，行動網路下載 >200MB 才會擋，但大檔降低轉換 | 檢查音檔/圖片是否可壓縮、改用 On-Demand Resources |
| 9 | 開發者名稱 `Bohua Chen` 與版權 `© 2026 Guan-Yu Chen` 不一致 | 降低信任感 | 統一（個人帳號的開發者名稱無法改，可改版權欄位） |
| 10 | 無 Accessibility 標示 | 新版商店會顯示「未標示」 | 確認 VoiceOver / Dynamic Type / 深色模式後在 Connect 勾選 |
| 11 | 「Designed for iPhone. Not verified for macOS」 | 小問題 | 若沒測過 Mac，可在 Connect 取消 Mac 上架 |

---

## 1. en-US（美國，主力市場）

**App Name**（30）
```
VOCA: Daily English Vocabulary
```

**Subtitle**（30）
```
Learn a Word a Day with Widget
```

**Keywords**（99/100，逗號不加空格，不要重複名稱/副標題已有的字）
```
vocab,ngsl,esl,toefl,ielts,toeic,flashcard,builder,study,speak,phrase,sat,gre,lockscreen,dictionary
```

**Promotional Text**（可隨時改、不需送審，170 字內）
```
New: Home Screen widgets — see today's word every time you unlock your phone. Master the 2,000 words that cover 92% of everyday English, one minute a day.
```

**Description**
```
Learn the 2,000 English words that matter most — one word a day, in about a minute.

VOCA is built on the NGSL (New General Service List), a research-based list of the most frequent words in real English. Learn them and you'll understand about 92% of everyday conversation. No rare words, no endless flashcard decks — just the vocabulary you'll actually use.

ONE WORD A DAY
• A new core word every day with meaning, part of speech and pronunciation
• Real-life example sentences and short dialogues
• Basic and Advanced modes: simple examples or richer context — switch anytime

LEARN WITHOUT OPENING THE APP
• Home Screen widgets show today's word and example sentence
• Glance at your phone, pick up a word — learning becomes passive and effortless

BUILD A HABIT THAT STICKS
• Smart daily reminders at the time that fits your routine
• Streaks and progress tracking from beginner to advanced vocabulary

MADE FOR LEARNERS EVERYWHERE
• Interface in English, 繁體中文, 简体中文, 日本語, 한국어, ไทย, Tiếng Việt, Bahasa Indonesia, Español and Português
• Great for ESL learners and TOEIC, TOEFL and IELTS prep

PRIVATE BY DESIGN
• No ads
• No data collected — your learning stays on your device

VOCA PRO
Unlock everything with a monthly or yearly subscription, or a one-time lifetime purchase. Subscriptions renew automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel anytime in Settings > Apple ID > Subscriptions.

Terms of Use: https://voca.superb-tutor.com/terms.html
Privacy Policy: https://voca.superb-tutor.com/privacy.html
```

---

## 2. zh-TW（台灣）

**App Name**
```
VOCA：每日英文單字
```
**Subtitle**
```
每天一字・2000 核心單字小工具
```
**Keywords**
```
背單字,單字卡,多益,托福,雅思,學測,會考,字彙,詞彙,例句,發音,桌面,英語,口說,NGSL,toeic
```
（還剩約 45 字，可補：`國中,高中,7000單字,英檢,全民英檢`，依 Connect 實際計數）

**Promotional Text**
```
全新 iOS 桌面小工具上線！每次拿起手機就學一個字。只學最常用的 2000 個 NGSL 核心單字，看懂 92% 日常英文。
```

**Description**：沿用目前中文版即可，建議開頭第一句改成痛點導向：
```
背了幾千個單字，開口還是不會用？VOCA 只教你最常用的 2000 個核心單字——學會它們，就能看懂約 92% 的日常英文。
```
並補上「桌面小工具」「基礎/進階模式」「無廣告、不蒐集資料」三點（現有描述沒提）。

zh-CN 同理，用簡體並把關鍵字換成大陸用語：`背单词,四级,六级,考研,雅思,托福,词汇,单词卡,例句,发音,小组件`。

---

## 3. 其他在地化（官網已有翻譯，商店卻沒有）

官網 `scripts/locales/` 已有 ja、ko、th、vi、id、es、pt。至少把 **名稱 + 副標題 + 關鍵字 + 促銷文字** 上到這些語系；ASO 權重主要在這四欄，描述可以之後再補。日本、韓國、越南、印尼的英文學習類別競爭比美國低很多，是最便宜的成長來源。

---

## 4. 截圖（最影響轉換的元素）

前 3 張決定 90% 的人要不要下載。建議 6 張，每張上方一句大字標題：

1. **主畫面單字卡** — "One word a day. 2,000 words that matter."
2. **桌面小工具** — "Learn every time you unlock your phone"
3. **92% 覆蓋率圖表** — "Understand 92% of everyday English"
4. **基礎 / 進階模式對比** — "Simple or advanced — your choice"
5. **連續天數 / 進度** — "Build a daily habit with streaks"
6. **提醒通知** — "Reminders at the right moment"

各語系截圖用該語系介面；另外加一段 15–30 秒 App Preview 影片（示範加小工具的過程）。

---

## 5. 內購顯示名稱（每個 IAP 都要加 en-US）

| 現在 | en-US 顯示名稱 | 描述 |
|---|---|---|
| VOCA PRO (月) | VOCA Pro Monthly | Full access, billed monthly |
| VOCA PRO (年) | VOCA Pro Yearly | Full access — save 16% |
| VOCA PRO (終生) | VOCA Pro Lifetime | One-time purchase, yours forever |

定價建議：年訂閱 $9.99 只比月訂閱省 16%，誘因偏弱。常見做法是月 $1.99 / 年 $9.99（省 58%），把使用者推向年訂閱；或在年訂閱加 7 天免費試用（官網目前寫「Subscription only」，加試用後轉換通常明顯提升）。

---

## 6. In-App Events / Product Page

- 用 **In-App Events**（例如「30 天單字挑戰」）在搜尋結果多佔一格版面，不需送審新版。
- 用 **Custom Product Pages** 做「多益版」「雅思版」頁面，對應不同廣告關鍵字。

---

## 7. App 內要做的事（需要改 App 程式碼）

```swift
import StoreKit

// 在正面時刻請求評分，例如連續 3 天 / 7 天打卡完成時
@Environment(\.requestReview) private var requestReview
...
if streak == 3 || streak == 7 { requestReview() }
```
- 不要在開 App 時或付費牆前跳。
- 每年系統最多顯示 3 次。

---

## 8. 官網 SEO / GEO（已完成）

**網站結構改了：** 首頁與使用條款改成「每個語言一個靜態網址」，Google 和 AI 爬蟲不執行 JS 也能讀到各語言內容。

- 根目錄 `/` = 英文（x-default），其他：`/zh-tw/`、`/zh-cn/`、`/ja/`、`/ko/`、`/id/`、`/vi/`、`/th/`、`/es/`、`/pt/`
- 第一次造訪根目錄時，依瀏覽器語言自動導向（爬蟲不導向）；手動選過語言後記住偏好
- **以後改內容：** 編輯 `src/index.html`、`src/terms.html` 或 `scripts/` 裡的翻譯，然後執行：
  ```bash
  node scripts/build-index-i18n.mjs && node scripts/build-terms-i18n.mjs && node scripts/build-pages.mjs
  ```
  根目錄與語系資料夾內的 `index.html` / `terms.html` 是產生出來的，不要直接改。

**每頁都有：** canonical、hreflang（含 x-default）、Open Graph / Twitter Card、favicon / apple-touch-icon、Smart App Banner、robots meta。
**首頁另有：** Google Search Console 驗證碼、JSON-LD（Organization、WebSite、MobileApplication 含價格、FAQPage）。
**新增檔案：** `sitemap.xml`（含 hreflang）、`robots.txt`（明確允許 GPTBot、ClaudeBot、PerplexityBot 等 AI 爬蟲）、`llms.txt`（給 AI 的產品摘要）。
**其他：** 新增英文版（首頁 + 使用條款）；logo 從 773 KB 換成 96 px 小圖；五個下載按鈕連到 App Store；加 `<main>` landmark。

**上線後要做：**
1. 部署後到 Google Search Console 驗證，並提交 `https://voca.superb-tutor.com/sitemap.xml`
2. 用 Rich Results Test 檢查首頁 JSON-LD
3. 支援頁和隱私權政策目前只有中文；美國 App Store 連到這兩頁，建議補英文版
4. ⚠️ 使用條款寫「Supabase：匿名使用統計」，但 App Store 隱私標籤是「Data Not Collected」。匿名分析資料依 Apple 規定仍可能需要申報（Analytics → Not Linked to You），請確認兩邊一致
