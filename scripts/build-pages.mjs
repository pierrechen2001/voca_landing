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
const PAGE_META = { index: ["weekly", 0.9], terms: ["yearly", 0.3], support: ["monthly", 0.6], privacy: ["yearly", 0.3] };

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
  const prefix = from.dir ? "../" : "";
  return prefix + target || "./";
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
function rewriteUrls(html, loc) {
  return html.replace(/\b(href|src)="([^"]*)"/g, (all, attr, url) => {
    if (/^(https?:|mailto:|tel:|data:|#|\/)/i.test(url)) return all;
    let u = url;
    if (u === "index.html") u = "./";
    else if (u.startsWith("index.html#")) u = "./" + u.slice("index.html".length);
    const localized =
      u === "./" || u.startsWith("./#") || /^(terms|support|privacy)\.html(#|$)/.test(u);
    if (!loc.dir || localized) return `${attr}="${u}"`;
    return `${attr}="../${u}"`;
  });
}

/* ---------- head blocks ---------- */

function seoHead(page, loc, d) {
  const title = d[`meta_${page.name}_title`];
  const desc = d[`meta_${page.name}_desc`];
  const url = urlFor(loc, page);
  const img = `${SITE}/assets/icon-512.png`;
  const prefix = loc.dir ? "../" : "";
  const lines = [];

  if (page.name === "index" && loc === DEFAULT) {
    lines.push(`<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />`);
  }
  lines.push(
    `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />`,
    `<link rel="canonical" href="${url}" />`
  );
  for (const l of LOCALES) {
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
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="VOCA" />`,
    `<meta property="og:title" content="${escAttr(title)}" />`,
    `<meta property="og:description" content="${escAttr(desc)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${img}" />`,
    `<meta property="og:image:width" content="512" />`,
    `<meta property="og:image:height" content="512" />`,
    `<meta property="og:image:alt" content="VOCA app icon" />`,
    `<meta property="og:locale" content="${loc.og}" />`,
    ...LOCALES.filter((l) => l !== loc).map(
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
    /\b(href|src)="((?:\.\.\/)?)([\w.-]+\.(?:css|js))(?:\?v=[\w]+)?"/g,
    (all, attr, pre, file) => (HASH[file] ? `${attr}="${pre}${file}?v=${HASH[file]}"` : all)
  );
}

/* ---------- build ---------- */

function render(page, loc) {
  const d = dictFor(page, loc.code);
  let html = fs.readFileSync(path.join(root, "src", page.file), "utf8");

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

  html = rewriteUrls(html, loc);
  html = versionAssets(html);
  // SEO block (after URL rewrite: it already uses correct prefixes / absolute URLs)
  html = html.replace("<!-- @seo -->", seoHead(page, loc, d).trimStart());

  const outDir = path.join(root, loc.dir);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, page.file), html, "utf8");
}

for (const page of PAGES) for (const loc of LOCALES) render(page, loc);

/* ---------- sitemap ---------- */

const urls = [];
for (const page of PAGES) {
  for (const loc of LOCALES) {
    const alts = LOCALES.map(
      (l) => `    <xhtml:link rel="alternate" hreflang="${l.code}" href="${urlFor(l, page)}"/>`
    ).concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${urlFor(DEFAULT, page)}"/>`);
    urls.push(
      `  <url>\n    <loc>${urlFor(loc, page)}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <changefreq>${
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
  `Built ${PAGES.length * LOCALES.length} pages (${LOCALES.map((l) => l.dir || "/").join(", ")}) + sitemap.xml`
);
