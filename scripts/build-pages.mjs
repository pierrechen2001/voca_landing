/**
 * 產生各語系靜態頁面（SEO / GEO）：
 *   src/index.html, src/terms.html  →  /index.html, /terms.html (en, x-default)
 *                                       /zh-tw/index.html, /ja/terms.html …
 * 並輸出 sitemap.xml。
 *
 * 先跑 build-index-i18n.mjs 與 build-terms-i18n.mjs，再執行：
 *   node scripts/build-pages.mjs
 *
 * 之後請只編輯 src/ 內的模板，不要直接改根目錄或語系資料夾中的輸出檔。
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

const SITE = "https://voca.superb-tutor.com";
const APP_ID = "6766444034";
const APP_STORE_URL = `https://apps.apple.com/app/id${APP_ID}`;
const GOOGLE_SITE_VERIFICATION = "I_Hcgwx2ddbvZetJlUgo0sOhZ86r3qc8J4scuXRY-tE";
const CONTACT_EMAIL = "superb.taipei@gmail.com";
const TODAY = new Date().toISOString().slice(0, 10);

/** 第一個為根目錄語系（x-default） */
const LOCALES = [
  { code: "en", dir: "", og: "en_US" },
  { code: "zh-TW", dir: "zh-tw", og: "zh_TW" },
  { code: "zh-CN", dir: "zh-cn", og: "zh_CN" },
  { code: "ja", dir: "ja", og: "ja_JP" },
  { code: "ko", dir: "ko", og: "ko_KR" },
  { code: "id", dir: "id", og: "id_ID" },
  { code: "vi", dir: "vi", og: "vi_VN" },
  { code: "th", dir: "th", og: "th_TH" },
  { code: "es", dir: "es", og: "es_ES" },
  { code: "pt", dir: "pt", og: "pt_BR" },
];
const DEFAULT = LOCALES[0];

const PAGES = [
  { name: "index", file: "index.html", slug: "", data: ["i18n-data-index.js"] },
  { name: "terms", file: "terms.html", slug: "terms.html", data: ["i18n-data-index.js", "i18n-data-terms.js"] },
  // body + meta from scripts/pages/{name}/{locale}.html and scripts/pages/meta/{locale}.json
  { name: "support", file: "support.html", slug: "support.html", data: ["i18n-data-index.js", "i18n-data-terms.js"], body: true },
  { name: "privacy", file: "privacy.html", slug: "privacy.html", data: ["i18n-data-index.js", "i18n-data-terms.js"], body: true },
];
const PAGE_META = {
  index: ["weekly", 0.9], terms: ["yearly", 0.3], support: ["monthly", 0.6], privacy: ["yearly", 0.3],
  blog: ["weekly", 0.8], article: ["monthly", 0.7],
};
for (const p of PAGES) p.template = p.file;

/* ---------- blog ---------- */
const BLOG_DIR = path.join(__dirname, "blog");
const ARTICLES = JSON.parse(fs.readFileSync(path.join(BLOG_DIR, "articles.json"), "utf8"));
const BLOG_I18N = Object.fromEntries(
  LOCALES.map((l) => {
    const f = path.join(BLOG_DIR, "i18n", `${l.code}.json`);
    if (!fs.existsSync(f)) throw new Error(`Missing blog UI strings: ${f}`);
    return [l.code, JSON.parse(fs.readFileSync(f, "utf8"))];
  })
);
const postBodyFile = (slug, code) => path.join(BLOG_DIR, "posts", slug, `${code}.html`);
/** Locales in which an article exists (body file + title/description). */
const postLocales = (slug) =>
  LOCALES.filter((l) => fs.existsSync(postBodyFile(slug, l.code)) && BLOG_I18N[l.code].posts?.[slug]?.title);
const postsFor = (loc) => ARTICLES.filter((a) => postLocales(a.slug).includes(loc));

PAGES.push({
  name: "blog",
  template: "blog.html",
  file: "blog/index.html",
  slug: "blog/",
  data: ["i18n-data-index.js", "i18n-data-terms.js"],
});
for (const a of ARTICLES) {
  const locs = postLocales(a.slug);
  if (!locs.length) continue;
  PAGES.push({
    name: "article",
    template: "article.html",
    file: `blog/${a.slug}.html`,
    slug: `blog/${a.slug}.html`,
    data: ["i18n-data-index.js", "i18n-data-terms.js"],
    article: a,
    locales: locs,
  });
}
const localesOf = (page) => page.locales || LOCALES;
const depthOf = (page) => (page.slug.match(/\//g) || []).length;
const up = (n) => "../".repeat(n);

/* ---------- data ---------- */

function loadBundle(file) {
  let out = {};
  const sandbox = { window: { VOCA_LANDING_MERGE: (b) => (out = b) } };
  vm.runInNewContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox);
  return out;
}
const BUNDLES = Object.fromEntries(
  [...new Set(PAGES.flatMap((p) => p.data))].map((f) => [f, loadBundle(f)])
);
function dictFor(page, code) {
  const d = {};
  for (const f of page.data) Object.assign(d, BUNDLES[f][code] || {});
  Object.assign(d, BLOG_I18N[code].ui);
  if (page.article) {
    const post = BLOG_I18N[code].posts[page.article.slug];
    d.meta_article_title = `${post.title} — VOCA`;
    d.meta_article_desc = post.description;
    d.post = post;
    d.post_body_html = fs.readFileSync(postBodyFile(page.article.slug, code), "utf8").trim();
  }
  if (page.body) {
    const pagesDir = path.join(__dirname, "pages");
    const metaFile = path.join(pagesDir, "meta", `${code}.json`);
    const bodyFile = path.join(pagesDir, page.name, `${code}.html`);
    if (!fs.existsSync(metaFile) || !fs.existsSync(bodyFile)) {
      throw new Error(`Missing ${page.name} translation for ${code}: ${bodyFile} / ${metaFile}`);
    }
    Object.assign(d, JSON.parse(fs.readFileSync(metaFile, "utf8")));
    d.page_body_html = "\n" + fs.readFileSync(bodyFile, "utf8").trim() + "\n";
  }
  return d;
}

/* ---------- helpers ---------- */

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s) => esc(s).replace(/"/g, "&quot;");
const stripTags = (s) =>
  String(s).replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

const pathFor = (loc, page) => (loc.dir ? `${loc.dir}/` : "") + page.slug;
const urlFor = (loc, page) => `${SITE}/${pathFor(loc, page)}`;
function relFor(from, to, page) {
  const target = pathFor(to, page);
  return up(depthOf(page) + (from.dir ? 1 : 0)) + target || "./";
}

/** Replace innerHTML of the element that carries attr="key", depth-aware. */
function replaceInner(html, attr, key, inner) {
  const open = new RegExp(`<([a-z0-9]+)\\b[^>]*\\b${attr}="${key}"[^>]*>`, "i");
  const m = open.exec(html);
  if (!m) return html;
  const tag = m[1].toLowerCase();
  const start = m.index + m[0].length;
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
  re.lastIndex = start;
  let depth = 1;
  let t;
  while ((t = re.exec(html))) {
    depth += t[1] ? -1 : 1;
    if (depth === 0) return html.slice(0, start) + inner + html.slice(t.index);
  }
  throw new Error(`Unclosed <${tag}> for ${attr}=${key}`);
}

/** Rewrite relative asset/page URLs for pages that live in a locale subfolder. */
/**
 * Template links are written relative to the locale root ("index.html", "terms.html",
 * "blog/x.html") or the site root for shared assets ("style.css", "assets/…").
 */
function rewriteUrls(html, loc, depth) {
  return html.replace(/\b(href|src)="([^"]*)"/g, (all, attr, url) => {
    if (/^(https?:|mailto:|tel:|data:|#|\/|\.\.\/)/i.test(url)) return all;
    let u = url;
    if (u === "index.html" || u === "./") u = "";
    else if (u.startsWith("index.html#")) u = u.slice("index.html".length);
    else if (u.startsWith("./#")) u = u.slice(2);
    const localized = u === "" || u.startsWith("#") || /^(terms|support|privacy)\.html(#|$)|^blog\//.test(u);
    if (localized) {
      const out = up(depth) + u;
      return `${attr}="${out === "" ? "./" : out.startsWith("#") ? "./" + out : out}"`;
    }
    return `${attr}="${up(depth + (loc.dir ? 1 : 0))}${u}"`;
  });
}

/* ---------- head blocks ---------- */

function seoHead(page, loc, d) {
  const title = d[`meta_${page.name}_title`];
  const desc = d[`meta_${page.name}_desc`];
  const url = urlFor(loc, page);
  const img = `${SITE}/assets/icon-512.png`;
  const prefix = up(depthOf(page) + (loc.dir ? 1 : 0));
  const lines = [];

  if (page.name === "index" && loc === DEFAULT) {
    lines.push(`<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />`);
  }
  lines.push(
    `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />`,
    `<link rel="canonical" href="${url}" />`
  );
  for (const l of localesOf(page)) {
    lines.push(
      `<link rel="alternate" hreflang="${l.code}" href="${urlFor(l, page)}" data-rel="${relFor(loc, l, page)}" />`
    );
  }
  lines.push(
    `<link rel="alternate" hreflang="x-default" href="${urlFor(DEFAULT, page)}" data-rel="${relFor(loc, DEFAULT, page)}" />`,
    `<link rel="icon" type="image/png" sizes="48x48" href="${prefix}favicon.png" />`,
    `<link rel="icon" type="image/png" sizes="192x192" href="${prefix}assets/icon-192.png" />`,
    `<link rel="apple-touch-icon" href="${prefix}apple-touch-icon.png" />`,
    `<meta name="apple-itunes-app" content="app-id=${APP_ID}" />`,
    `<meta property="og:type" content="${page.article ? "article" : "website"}" />`,
    ...(page.article
      ? [
          `<meta property="article:published_time" content="${page.article.date}" />`,
          `<meta property="article:modified_time" content="${page.article.updated || page.article.date}" />`,
        ]
      : []),
    `<meta property="og:site_name" content="VOCA" />`,
    `<meta property="og:title" content="${escAttr(title)}" />`,
    `<meta property="og:description" content="${escAttr(desc)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${img}" />`,
    `<meta property="og:image:width" content="512" />`,
    `<meta property="og:image:height" content="512" />`,
    `<meta property="og:image:alt" content="VOCA app icon" />`,
    `<meta property="og:locale" content="${loc.og}" />`,
    ...localesOf(page).filter((l) => l !== loc).map(
      (l) => `<meta property="og:locale:alternate" content="${l.og}" />`
    ),
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${escAttr(title)}" />`,
    `<meta name="twitter:description" content="${escAttr(desc)}" />`,
    `<meta name="twitter:image" content="${img}" />`,
    `<script type="application/ld+json">${JSON.stringify(jsonLd(page, loc, d, title, desc)).replace(/</g, "\\u003c")}</script>`
  );
  if (page.name === "index" && loc === DEFAULT) lines.push(redirectScript());
  return lines.map((l) => "  " + l).join("\n");
}

function jsonLd(page, loc, d, title, desc) {
  const url = urlFor(loc, page);
  const org = {
    "@type": "Organization",
    "@id": `${SITE}/#organization`,
    name: "VOCA",
    url: `${SITE}/`,
    logo: `${SITE}/assets/icon-512.png`,
    email: CONTACT_EMAIL,
    sameAs: [APP_STORE_URL],
  };
  const website = {
    "@type": "WebSite",
    "@id": `${SITE}/#website`,
    url: `${SITE}/`,
    name: "VOCA",
    publisher: { "@id": `${SITE}/#organization` },
    inLanguage: LOCALES.map((l) => l.code),
  };
  if (page.name === "blog" || page.name === "article") return blogJsonLd(page, loc, d, title, desc, org, website);
  if (page.name !== "index") {
    const crumb = page.name === "terms" ? d.terms_h1 || title : stripTags(title).replace(/\s+—\s+VOCA$/, "");
    const faq = page.name === "support" ? faqFromHtml(d.page_body_html || "", url, loc) : null;
    return {
      "@context": "https://schema.org",
      "@graph": [
        org,
        website,
        {
          "@type": "WebPage",
          "@id": url,
          url,
          name: title,
          description: desc,
          inLanguage: loc.code,
          isPartOf: { "@id": `${SITE}/#website` },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "VOCA", item: urlFor(loc, PAGES[0]) },
            { "@type": "ListItem", position: 2, name: crumb, item: url },
          ],
        },
        ...(faq ? [faq] : []),
      ],
    };
  }

  const faqKeys = Object.keys(d).filter((k) => k.startsWith("faq_q_"));
  const app = {
    "@type": "MobileApplication",
    "@id": `${SITE}/#app`,
    name: "VOCA - Daily Word",
    alternateName: "VOCA",
    description: desc,
    url: `${SITE}/`,
    image: `${SITE}/assets/icon-512.png`,
    operatingSystem: "iOS 17.0 or later",
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "English vocabulary",
    downloadUrl: APP_STORE_URL,
    installUrl: APP_STORE_URL,
    inLanguage: loc.code,
    isAccessibleForFree: false,
    publisher: { "@id": `${SITE}/#organization` },
    featureList: [d.feat_vocab_title, d.feat_widget_title, d.feat_remind_title, d.feat_diff_title]
      .filter(Boolean)
      .map(stripTags),
    offers: [
      { name: "VOCA Pro Monthly", price: "0.99" },
      { name: "VOCA Pro Yearly", price: "9.99" },
      { name: "VOCA Pro Lifetime", price: "29.99" },
    ].map((o) => ({ "@type": "Offer", ...o, priceCurrency: "USD", url: APP_STORE_URL })),
  };
  const graph = [
    org,
    website,
    {
      "@type": "WebPage",
      "@id": url,
      url,
      name: title,
      description: desc,
      inLanguage: loc.code,
      isPartOf: { "@id": `${SITE}/#website` },
      about: { "@id": `${SITE}/#app` },
      primaryImageOfPage: `${SITE}/assets/icon-512.png`,
    },
    app,
  ];
  if (faqKeys.length) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      inLanguage: loc.code,
      mainEntity: faqKeys
        .map((qk) => {
          const ak = "faq_a_" + qk.slice("faq_q_".length);
          if (!d[ak]) return null;
          return {
            "@type": "Question",
            name: stripTags(d[qk]),
            acceptedAnswer: { "@type": "Answer", text: stripTags(d[ak]) },
          };
        })
        .filter(Boolean),
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

function blogJsonLd(page, loc, d, title, desc, org, website) {
  const url = urlFor(loc, page);
  const home = PAGES.find((p) => p.name === "index");
  const blog = PAGES.find((p) => p.name === "blog");
  const crumbs = [
    { "@type": "ListItem", position: 1, name: "VOCA", item: urlFor(loc, home) },
    { "@type": "ListItem", position: 2, name: d.blog_breadcrumb, item: urlFor(loc, blog) },
  ];
  const app = { "@type": "MobileApplication", "@id": `${SITE}/#app`, name: "VOCA - Daily Word", operatingSystem: "iOS", applicationCategory: "EducationalApplication", downloadUrl: APP_STORE_URL };
  if (page.name === "blog") {
    const posts = postsFor(loc);
    return {
      "@context": "https://schema.org",
      "@graph": [
        org,
        website,
        {
          "@type": "Blog",
          "@id": `${url}#blog`,
          url,
          name: title,
          description: desc,
          inLanguage: loc.code,
          publisher: { "@id": `${SITE}/#organization` },
          blogPost: posts.map((a) => ({
            "@type": "BlogPosting",
            headline: BLOG_I18N[loc.code].posts[a.slug].title,
            url: `${SITE}/${loc.dir ? loc.dir + "/" : ""}blog/${a.slug}.html`,
            datePublished: a.date,
          })),
        },
        { "@type": "BreadcrumbList", itemListElement: crumbs },
      ],
    };
  }
  const a = page.article;
  const faq = faqFromHtml(d.post_body_html, url, loc);
  return {
    "@context": "https://schema.org",
    "@graph": [
      org,
      website,
      app,
      {
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        mainEntityOfPage: url,
        url,
        headline: d.post.title,
        description: desc,
        datePublished: a.date,
        dateModified: a.updated || a.date,
        inLanguage: loc.code,
        image: `${SITE}/assets/icon-512.png`,
        author: { "@id": `${SITE}/#organization` },
        publisher: { "@id": `${SITE}/#organization` },
        isPartOf: { "@id": `${urlFor(loc, blog)}#blog` },
        mentions: { "@id": `${SITE}/#app` },
        keywords: (d.post.keywords || []).join(", ") || undefined,
        wordCount: wordCount(d.post_body_html),
      },
      { "@type": "BreadcrumbList", itemListElement: [...crumbs, { "@type": "ListItem", position: 3, name: d.post.title, item: url }] },
      ...(faq ? [faq] : []),
    ],
  };
}

function wordCount(html) {
  const text = stripTags(html);
  const cjk = (text.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0e00-\u0e7f]/g) || []).length;
  const words = (text.replace(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0e00-\u0e7f]/g, " ").match(/\S+/g) || []).length;
  return words + Math.round(cjk / 2);
}
function readMinutes(html) {
  return Math.max(2, Math.round(wordCount(html) / 220));
}
const fmtDate = (iso, code) =>
  new Intl.DateTimeFormat(code, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(iso));

function card(a, loc, headingTag) {
  const p = BLOG_I18N[loc.code].posts[a.slug];
  const ui = BLOG_I18N[loc.code].ui;
  return `<a class="blog-card" href="blog/${a.slug}.html">
        <span class="blog-card-tag">${esc(p.tag || ui.blog_breadcrumb)}</span>
        <${headingTag}>${esc(p.title)}</${headingTag}>
        <p>${esc(p.excerpt || p.description)}</p>
        <span class="blog-card-more">${esc(ui.read_more)}</span>
      </a>`;
}

/** Generated <main> content for blog pages. */
function blogMain(page, loc, d) {
  const ui = BLOG_I18N[loc.code].ui;
  if (page.name === "blog") {
    return `
<div class="page-header">
  <div class="breadcrumb"><a href="index.html">VOCA</a> › ${esc(ui.blog_breadcrumb)}</div>
  <h1>${esc(ui.blog_h1)}</h1>
  <p class="subtitle">${esc(ui.blog_subtitle)}</p>
</div>
<div class="blog-list">
  <div class="blog-grid">
      ${postsFor(loc).map((a) => card(a, loc, "h2")).join("\n      ")}
  </div>
</div>
`;
  }
  const a = page.article;
  const related = (a.related || [])
    .map((s) => ARTICLES.find((x) => x.slug === s))
    .filter((x) => x && postLocales(x.slug).includes(loc))
    .slice(0, 3);
  const meta = `${esc(ui.published)} ${fmtDate(a.date, loc.code)} · ${esc(ui.min_read.replace("{n}", readMinutes(d.post_body_html)))}`;
  return `
<div class="page-header">
  <div class="breadcrumb"><a href="index.html">VOCA</a> › <a href="blog/">${esc(ui.blog_breadcrumb)}</a></div>
  <h1>${esc(d.post.title)}</h1>
  <p class="article-meta">${meta}</p>
</div>
<article class="prose article">
${d.post_body_html}
  <div class="article-cta">
    <h2>${esc(ui.cta_title)}</h2>
    <p>${esc(ui.cta_text)}</p>
    <a class="btn btn-lg" href="${APP_STORE_URL}" target="_blank" rel="noopener">${esc(ui.cta_button)}</a>
  </div>
</article>
${
  related.length
    ? `<section class="related" aria-label="${escAttr(ui.related_title)}">
  <h2>${esc(ui.related_title)}</h2>
  <div class="blog-grid">
      ${related.map((r) => card(r, loc, "h3")).join("\n      ")}
  </div>
</section>`
    : ""
}
`;
}

function blogTeaser(loc) {
  const ui = BLOG_I18N[loc.code].ui;
  const posts = postsFor(loc).slice(0, 3);
  if (!posts.length) return "";
  return `<section class="blog-teaser" id="articles">
  <div class="container-wide">
    <div class="text-center" style="margin-bottom: 40px;">
      <span class="section-label">${esc(ui.teaser_label)}</span>
      <h2 class="section-title">${esc(ui.teaser_title)}</h2>
    </div>
    <div class="blog-grid">
      ${posts.map((a) => card(a, loc, "h3")).join("\n      ")}
    </div>
    <div class="blog-all"><a class="btn btn-outline" href="blog/">${esc(ui.all_articles)}</a></div>
  </div>
</section>`;
}

function faqFromHtml(html, url, loc) {
  const items = [
    ...html.matchAll(/<div class="faq-q">([\s\S]*?)<\/div>\s*<div class="faq-a">([\s\S]*?)<\/div>/g),
  ].map((m) => ({
    "@type": "Question",
    name: stripTags(m[1]),
    acceptedAnswer: { "@type": "Answer", text: stripTags(m[2]) },
  }));
  return items.length ? { "@type": "FAQPage", "@id": `${url}#faq`, inLanguage: loc.code, mainEntity: items } : null;
}

/**
 * 根目錄首頁（英文、x-default）：第一次造訪且瀏覽器語言是其他支援語系時，導向對應語系頁。
 * 已手動選過語言（localStorage）則依偏好；爬蟲不導向。
 */
function redirectScript() {
  const map = Object.fromEntries(LOCALES.map((l) => [l.code, l.dir ? `${l.dir}/` : ""]));
  return `<script>(function(){try{if(/bot|crawl|spider|slurp|lighthouse|inspectiontool/i.test(navigator.userAgent))return;var M=${JSON.stringify(
    map
  )};var s=null;try{s=localStorage.getItem("voca_landing_locale")}catch(e){}var c=s&&M.hasOwnProperty(s)?s:null;if(!c){var L=(navigator.languages||[navigator.language||""]);for(var i=0;i<L.length&&!c;i++){var r=String(L[i]).toLowerCase();if(r.indexOf("en")===0)c="en";else if(/^zh-(cn|sg|hans)/.test(r))c="zh-CN";else if(r.indexOf("zh")===0)c="zh-TW";else{var b=r.split("-")[0];if(M.hasOwnProperty(b))c=b}}}if(c&&M[c])location.replace(M[c]+location.hash)}catch(e){}})();</script>`;
}

/* ---------- cache busting ---------- */
// Cloudflare caches JS/CSS for hours; version every local asset by content hash
// so new HTML never runs against a stale script.
import crypto from "node:crypto";
const VERSIONED = ["style.css", "i18n.js", "common-init.js", "i18n-data.js", "i18n-data-index.js", "i18n-data-terms.js"];
const HASH = Object.fromEntries(
  VERSIONED.map((f) => [
    f,
    crypto.createHash("sha1").update(fs.readFileSync(path.join(root, f))).digest("hex").slice(0, 8),
  ])
);
function versionAssets(html) {
  return html.replace(
    /\b(href|src)="((?:\.\.\/)*)([\w.-]+\.(?:css|js))(?:\?v=[\w]+)?"/g,
    (all, attr, pre, file) => (HASH[file] ? `${attr}="${pre}${file}?v=${HASH[file]}"` : all)
  );
}

/* ---------- build ---------- */

function render(page, loc) {
  const d = dictFor(page, loc.code);
  let html = fs.readFileSync(path.join(root, "src", page.template), "utf8");
  if (page.name === "blog" || page.name === "article") html = html.replace("<!-- @main -->", blogMain(page, loc, d));
  html = html.replace("<!-- @blog-teaser -->", blogTeaser(loc));

  html = html.replace(/<html\b[^>]*>/i, `<html lang="${loc.code}" data-page-locale="${loc.code}">`);

  // text nodes
  html = html.replace(
    /<([a-z0-9]+)\b([^>]*\bdata-i18n="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/gi,
    (all, tag, attrs, key) => (key in d ? `<${tag}${attrs}>${esc(d[key])}</${tag}>` : all)
  );
  // html nodes
  for (const key of [...html.matchAll(/data-i18n-html="([^"]+)"/g)].map((m) => m[1])) {
    if (key in d) html = replaceInner(html, "data-i18n-html", key, d[key]);
  }
  // meta description
  html = html.replace(
    /<meta\b([^>]*\bdata-i18n-key="([^"]+)"[^>]*)\bcontent="[^"]*"([^>]*)>/gi,
    (all, a, key, b) => (key in d ? `<meta${a}content="${escAttr(d[key])}"${b}>` : all)
  );
  html = html.replace(
    /<meta\b([^>]*)\bcontent="[^"]*"([^>]*\bdata-i18n-key="([^"]+)"[^>]*)>/gi,
    (all, a, b, key) => (key in d ? `<meta${a}content="${escAttr(d[key])}"${b}>` : all)
  );
  // translations are baked in: drop the data bundles
  html = html.replace(/\s*<script src="i18n-data[^"]*\.js"><\/script>/g, "");

  html = rewriteUrls(html, loc, depthOf(page));
  html = versionAssets(html);
  // SEO block (after URL rewrite: it already uses correct prefixes / absolute URLs)
  html = html.replace("<!-- @seo -->", seoHead(page, loc, d).trimStart());

  const outFile = path.join(root, loc.dir, page.file);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html, "utf8");
}

// clear stale generated articles before writing
for (const loc of LOCALES) fs.rmSync(path.join(root, loc.dir, "blog"), { recursive: true, force: true });
for (const page of PAGES) for (const loc of localesOf(page)) render(page, loc);

/* ---------- sitemap ---------- */

const urls = [];
for (const page of PAGES) {
  for (const loc of localesOf(page)) {
    const alts = localesOf(page).map(
      (l) => `    <xhtml:link rel="alternate" hreflang="${l.code}" href="${urlFor(l, page)}"/>`
    ).concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${urlFor(DEFAULT, page)}"/>`);
    urls.push(
      `  <url>\n    <loc>${urlFor(loc, page)}</loc>\n    <lastmod>${page.article ? page.article.updated || page.article.date : TODAY}</lastmod>\n    <changefreq>${
        PAGE_META[page.name][0]
      }</changefreq>\n    <priority>${page.name === "index" && loc === DEFAULT ? "1.0" : PAGE_META[page.name][1].toFixed(1)}</priority>\n${alts.join("\n")}\n  </url>`
    );
  }
}
fs.writeFileSync(
  path.join(root, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join(
    "\n"
  )}\n</urlset>\n`,
  "utf8"
);

console.log(
  `Built ${PAGES.reduce((n, p) => n + localesOf(p).length, 0)} pages (${LOCALES.map((l) => l.dir || "/").join(", ")}) + sitemap.xml`
);
