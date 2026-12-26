// functions/http/sitemap.js

const { db, logger } = require("../config");
const { getSafe } = require("../utils");
const { LLM_PRICING_MODELS } = require("../services/llmPricingCatalog");
const { MONITORED_AI_SERVICES } = require("../services/aiStatusService");
const { LOCAL_LLM_MODELS } = require("../services/vramCatalog");
const { MCP_SERVERS } = require("../services/mcpServersCatalog");
const { LLM_BENCHMARKS } = require("../services/llmBenchmarksCatalog");

function xmlEscape(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const LEGACY_SECTION_ID_TO_SLUG = {
  "o2EUdZWBkGHIt4wPqHQj": "ai",
  "xVFGnQ5Dl69ax7zpumKb": "computing",
  "87XGkoj2MILKxDUIevHj": "markets",
  "eO8mkIWvuVKYlovLnWh7": "startups",
  "SxITT4djiI0ok6WHE2io": "chips",
  "yC9gB7sJVxTMUIMoovwB": "cybersecurity",
  "xQkWIa01VBVxjw6aG3aE": "gadgets",
};

const KNOWN_CATEGORY_SLUGS = [
  "ai",
  "ai-models",
  "autonomous-agents",
  "dev",
  "computing",
  "chips",
  "markets",
  "startups",
  "cybersecurity",
  "cyber-warfare",
  "top-stories",
  "gadgets",
];

const LEGACY_SLUG_ALIASES = {
  "stock-market": "markets",
  "websites": "chips",
  "guides": "ai",
  "world": "top-stories",
  "technology": "ai",
  "tech": "ai",
  "security": "cybersecurity",
  "hardware": "chips",
  "mobile": "gadgets",
  "finance": "markets",
  "business": "markets",
};

const KNOWN_CATEGORY_SET = new Set(KNOWN_CATEGORY_SLUGS);

function resolveSectionSlug(rawCategory, sectionMap) {
  if (!rawCategory) return "ai";
  const str = String(rawCategory).trim();
  const mapped = sectionMap[str] || LEGACY_SECTION_ID_TO_SLUG[str];
  if (mapped) {
    const resolved = LEGACY_SLUG_ALIASES[mapped] || mapped;
    return KNOWN_CATEGORY_SET.has(resolved) ? resolved : "ai";
  }
  if (/^[A-Za-z0-9_-]{16,}$/.test(str)) return "ai";
  const normalized = str.toLowerCase().replace(/[^a-z0-9-]/g, "-") || "ai";
  const resolved = LEGACY_SLUG_ALIASES[normalized] || normalized;
  return KNOWN_CATEGORY_SET.has(resolved) ? resolved : "ai";
}

function toIsoDate(val) {
  if (!val) return null;
  try {
    const d = val.toDate ? val.toDate() : new Date(val);
    return isNaN(d.getTime()) ? null : d.toISOString();
  } catch (_e) {
    return null;
  }
}

/**
 * Generates and serves Google News XML sitemap at /news-sitemap.xml
 * (Articles published within the last 48 hours in English and Hebrew).
 */
async function serveNewsSitemap(_req, res) {
  try {
    const baseUrl = "https://www.trendingtechdaily.com";
    const cutoffMs = Date.now() - 48 * 60 * 60 * 1000;

    const [sectionsSnapshot, heSectionsSnapshot, articlesSnap, heArticlesSnap] = await Promise.all([
      db.collection("sections").where("active", "==", true).select("slug").get().catch(() => ({ forEach: () => {} })),
      db.collection("he_sections").where("active", "==", true).select("slug").get().catch(() => ({ forEach: () => {} })),
      db.collection("articles").where("published", "==", true).orderBy("createdAt", "desc").select("title", "slug", "category", "section", "language", "isHebrew", "publishedAt", "createdAt").limit(250).get(),
      db.collection("he_articles").where("published", "==", true).orderBy("createdAt", "desc").select("title", "slug", "category", "section", "publishedAt", "createdAt").limit(250).get().catch(() => ({ forEach: () => {} })),
    ]);

    const sectionMap = {};
    sectionsSnapshot.forEach((doc) => {
      const slug = getSafe(() => doc.data().slug, "");
      if (slug) sectionMap[doc.id] = slug;
    });
    const heSectionMap = {};
    heSectionsSnapshot.forEach((doc) => {
      const slug = getSafe(() => doc.data().slug, "");
      if (slug) heSectionMap[doc.id] = slug;
    });

    const candidates = [];
    const collectItem = (doc, forceHe = false) => {
      const data = doc.data() || {};
      const title = String(data.title || "").trim();
      const slug = String(data.slug || doc.id || "").trim();
      if (!title || !slug) return;
      const isHe = forceHe || data.language === "he" || data.language === "iw" || data.isHebrew === true;
      const pubIso = toIsoDate(data.publishedAt) || toIsoDate(data.createdAt);
      if (!pubIso) return;
      const pubMs = new Date(pubIso).getTime();
      const catSlug = resolveSectionSlug(data.category || data.section, isHe ? heSectionMap : sectionMap);
      const loc = isHe ? `${baseUrl}/he/${catSlug}/${slug}` : `${baseUrl}/${catSlug}/${slug}`;
      candidates.push({
        loc,
        title,
        lang: isHe ? "he" : "en",
        pubIso,
        pubMs,
      });
    };

    articlesSnap.forEach((doc) => collectItem(doc, false));
    heArticlesSnap.forEach((doc) => collectItem(doc, true));

    candidates.sort((a, b) => b.pubMs - a.pubMs);

    const seen = new Set();
    const deduped = [];
    for (const item of candidates) {
      if (seen.has(item.loc)) continue;
      seen.add(item.loc);
      deduped.push(item);
    }

    let freshItems = deduped.filter((item) => item.pubMs >= cutoffMs).slice(0, 1000);
    if (freshItems.length === 0) {
      freshItems = deduped.slice(0, 10);
    }

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n';
    for (const item of freshItems) {
      xml += "  <url>\n";
      xml += `    <loc>${xmlEscape(item.loc)}</loc>\n`;
      xml += "    <news:news>\n";
      xml += "      <news:publication>\n";
      xml += "        <news:name>TrendingTech Daily</news:name>\n";
      xml += `        <news:language>${item.lang}</news:language>\n`;
      xml += "      </news:publication>\n";
      xml += `      <news:publication_date>${xmlEscape(item.pubIso)}</news:publication_date>\n`;
      xml += `      <news:title>${xmlEscape(item.title)}</news:title>\n`;
      xml += "    </news:news>\n";
      xml += "  </url>\n";
    }
    xml += "</urlset>";

    res.set("Content-Type", "application/xml; charset=utf-8");
    res.set("Cache-Control", "public, max-age=300, s-maxage=900");
    return res.status(200).send(xml);
  } catch (error) {
    logger.error("Error generating news sitemap:", error);
    return res.status(500).send("Error generating news sitemap.");
  }
}

/**
 * Generates and serves canonical XML sitemap at /sitemap.xml (or delegates /news-sitemap.xml)
 */
async function serveSitemap(req, res) {
  const reqPath = String((req && (req.path || req.originalUrl || req.url)) || "").toLowerCase();
  if (reqPath.includes("news-sitemap")) {
    return serveNewsSitemap(req, res);
  }
  try {
    const baseUrl = "https://www.trendingtechdaily.com";
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n';

    const seenUrls = new Set();
    const addUrl = (loc, extra = "", alternates = null) => {
      if (seenUrls.has(loc)) return;
      seenUrls.add(loc);
      xml += `  <url><loc>${xmlEscape(loc)}</loc>`;
      if (alternates) {
        for (const alt of alternates) {
          xml += `<xhtml:link rel="alternate" hreflang="${alt.lang}" href="${xmlEscape(alt.href)}"/>`;
        }
      }
      xml += extra;
      xml += "</url>\n";
    };

    const homeAlternates = [
      { lang: "en", href: `${baseUrl}/` },
      { lang: "he", href: `${baseUrl}/he` },
      { lang: "x-default", href: `${baseUrl}/` },
    ];
    addUrl(`${baseUrl}/`, "<changefreq>daily</changefreq><priority>1.0</priority>", homeAlternates);
    addUrl(`${baseUrl}/he`, "<changefreq>daily</changefreq><priority>1.0</priority>", homeAlternates);

    // Core English & Hebrew pages
    const staticPages = [
      ["/about", "monthly", "0.7"],
      ["/contact", "monthly", "0.7"],
      ["/docs", "weekly", "0.8"],
      ["/privacy", "yearly", "0.5"],
      ["/terms", "yearly", "0.5"],
      ["/stock-data", "daily", "0.8"],
      ["/podcasts", "weekly", "0.7"],
      ["/newsletter", "weekly", "0.7"],
      ["/blog", "daily", "0.8"],
      ["/ai-tools", "daily", "0.9"],
      ["/ai-tools/glossary", "weekly", "0.7"],
      ["/ai-tools/guide", "weekly", "0.7"],
      ["/design-systems", "weekly", "0.85"],
      ["/compare", "weekly", "0.8"],
      ["/tools/llm-pricing-calculator", "daily", "0.95"],
      ["/tools/vram-calculator", "weekly", "0.92"],
      ["/mcp-servers", "weekly", "0.93"],
      ["/benchmarks", "weekly", "0.95"],
      ["/status", "hourly", "0.95"],
      ["/accessibility", "yearly", "0.5"],
      ["/he/about", "monthly", "0.7"],
      ["/he/contact", "monthly", "0.7"],
      ["/he/privacy", "yearly", "0.5"],
      ["/he/terms", "yearly", "0.5"],
      ["/he/accessibility", "yearly", "0.5"],
      ["/he/shuk-hon", "daily", "0.8"],
      ["/he/podcasts", "weekly", "0.7"],
      ["/he/newsletter", "weekly", "0.7"],
      ["/he/ai-tools", "daily", "0.85"],
      ["/he/ai-tools/glossary", "weekly", "0.7"],
      ["/he/ai-tools/guide", "weekly", "0.7"],
      ["/he/design-systems", "weekly", "0.85"],
      ["/he/compare", "weekly", "0.75"],
      ["/he/tools/llm-pricing-calculator", "daily", "0.95"],
      ["/he/tools/vram-calculator", "weekly", "0.92"],
      ["/he/mcp-servers", "weekly", "0.93"],
      ["/he/benchmarks", "weekly", "0.95"],
      ["/he/status", "hourly", "0.95"],
    ];
    for (const [p, freq, prio] of staticPages) {
      addUrl(`${baseUrl}${p}`, `<changefreq>${freq}</changefreq><priority>${prio}</priority>`);
    }

    // Category archives
    for (const slug of KNOWN_CATEGORY_SLUGS) {
      addUrl(`${baseUrl}/${slug}`, "<changefreq>daily</changefreq><priority>0.9</priority>");
      addUrl(`${baseUrl}/he/${slug}`, "<changefreq>daily</changefreq><priority>0.85</priority>");
    }

    const [
      sectionsSnapshot,
      heSectionsSnapshot,
      articlesSnap,
      heArticlesSnap,
      comparisonsSnap,
      heComparisonsSnap,
      aiToolsSnap,
      designSystemsSnap,
    ] = await Promise.all([
      db.collection("sections").where("active", "==", true).select("slug").get().catch(() => ({ forEach: () => {} })),
      db.collection("he_sections").where("active", "==", true).select("slug").get().catch(() => ({ forEach: () => {} })),
      db.collection("articles").where("published", "==", true).orderBy("createdAt", "desc").select("slug", "category", "section", "language", "isHebrew", "updatedAt", "createdAt").limit(1000).get(),
      db.collection("he_articles").where("published", "==", true).orderBy("createdAt", "desc").select("slug", "category", "section", "updatedAt", "createdAt").limit(1000).get().catch(() => ({ forEach: () => {} })),
      db.collection("comparisons").where("published", "==", true).orderBy("createdAt", "desc").select("slug", "updatedAt", "createdAt").limit(500).get().catch(() => ({ forEach: () => {} })),
      db.collection("he_comparisons").where("published", "==", true).orderBy("createdAt", "desc").select("slug", "updatedAt", "createdAt").limit(500).get().catch(() => ({ forEach: () => {} })),
      db.collection("ai_tools").where("published", "==", true).orderBy("updatedAt", "desc").select("slug", "updatedAt", "createdAt").limit(1000).get().catch(() => ({ forEach: () => {} })),
      db.collection("design_systems").select("slug", "published", "updatedAt", "createdAt").limit(500).get().catch(() => ({ forEach: () => {} })),
    ]);

    const knownCategorySet = new Set(KNOWN_CATEGORY_SLUGS);
    const sectionMap = {};
    sectionsSnapshot.forEach((doc) => {
      const slug = getSafe(() => doc.data().slug, "");
      if (slug) {
        sectionMap[doc.id] = slug;
        if (knownCategorySet.has(slug)) {
          addUrl(`${baseUrl}/${slug}`, "<changefreq>daily</changefreq><priority>0.9</priority>");
        }
      }
    });
    const heSectionMap = {};
    heSectionsSnapshot.forEach((doc) => {
      const slug = getSafe(() => doc.data().slug, "");
      if (slug) {
        heSectionMap[doc.id] = slug;
        if (knownCategorySet.has(slug)) {
          addUrl(`${baseUrl}/he/${slug}`, "<changefreq>daily</changefreq><priority>0.85</priority>");
        }
      }
    });

    articlesSnap.forEach((doc) => {
      const article = doc.data();
      const slug = article.slug || doc.id;
      const isHe = article.language === "he" || article.language === "iw" || article.isHebrew === true;
      const catSlug = resolveSectionSlug(article.category || article.section, isHe ? heSectionMap : sectionMap);
      const lastmod = toIsoDate(article.updatedAt) || toIsoDate(article.createdAt);
      const loc = isHe ? `${baseUrl}/he/${catSlug}/${slug}` : `${baseUrl}/${catSlug}/${slug}`;
      addUrl(loc, `${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>weekly</changefreq><priority>0.85</priority>`);
    });

    heArticlesSnap.forEach((doc) => {
      const article = doc.data();
      const slug = article.slug || doc.id;
      const catSlug = resolveSectionSlug(article.category || article.section, heSectionMap);
      const lastmod = toIsoDate(article.updatedAt) || toIsoDate(article.createdAt);
      addUrl(`${baseUrl}/he/${catSlug}/${slug}`, `${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>weekly</changefreq><priority>0.85</priority>`);
    });

    comparisonsSnap.forEach((doc) => {
      const c = doc.data();
      if (c.slug) {
        const lastmod = toIsoDate(c.updatedAt) || toIsoDate(c.createdAt);
        addUrl(`${baseUrl}/compare/${c.slug}`, `${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>monthly</changefreq><priority>0.75</priority>`);
      }
    });

    heComparisonsSnap.forEach((doc) => {
      const c = doc.data();
      if (c.slug) {
        const lastmod = toIsoDate(c.updatedAt) || toIsoDate(c.createdAt);
        addUrl(`${baseUrl}/he/compare/${c.slug}`, `${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>monthly</changefreq><priority>0.75</priority>`);
      }
    });

    aiToolsSnap.forEach((doc) => {
      const t = doc.data();
      const slug = t.slug || doc.id;
      const lastmod = toIsoDate(t.updatedAt) || toIsoDate(t.createdAt);
      const alts = [
        { lang: "en", href: `${baseUrl}/ai-tools/${slug}` },
        { lang: "he", href: `${baseUrl}/he/ai-tools/${slug}` },
        { lang: "x-default", href: `${baseUrl}/ai-tools/${slug}` },
      ];
      addUrl(`${baseUrl}/ai-tools/${slug}`, `${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>weekly</changefreq><priority>0.8</priority>`, alts);
      addUrl(`${baseUrl}/he/ai-tools/${slug}`, `${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>weekly</changefreq><priority>0.8</priority>`, alts);
    });

    designSystemsSnap.forEach((doc) => {
      const d = doc.data() || {};
      if (d.published === false) return;
      const slug = d.slug || doc.id;
      if (!slug) return;
      const lastmod = toIsoDate(d.updatedAt) || toIsoDate(d.createdAt);
      const alts = [
        { lang: "en", href: `${baseUrl}/design-systems/${slug}` },
        { lang: "he", href: `${baseUrl}/he/design-systems/${slug}` },
        { lang: "x-default", href: `${baseUrl}/design-systems/${slug}` },
      ];
      addUrl(`${baseUrl}/design-systems/${slug}`, `${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>weekly</changefreq><priority>0.8</priority>`, alts);
      addUrl(`${baseUrl}/he/design-systems/${slug}`, `${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>weekly</changefreq><priority>0.8</priority>`, alts);
    });

    // Programmatic LLM Pricing Calculator pages (EN + HE)
    for (const m of LLM_PRICING_MODELS) {
      const alts = [
        { lang: "en", href: `${baseUrl}/tools/llm-pricing-calculator/${m.slug}` },
        { lang: "he", href: `${baseUrl}/he/tools/llm-pricing-calculator/${m.slug}` },
        { lang: "x-default", href: `${baseUrl}/tools/llm-pricing-calculator/${m.slug}` },
      ];
      addUrl(`${baseUrl}/tools/llm-pricing-calculator/${m.slug}`, "<changefreq>weekly</changefreq><priority>0.85</priority>", alts);
      addUrl(`${baseUrl}/he/tools/llm-pricing-calculator/${m.slug}`, "<changefreq>weekly</changefreq><priority>0.85</priority>", alts);
    }

    // Programmatic AI Service Live Status pages (EN + HE)
    for (const svc of MONITORED_AI_SERVICES) {
      const alts = [
        { lang: "en", href: `${baseUrl}/status/${svc.slug}` },
        { lang: "he", href: `${baseUrl}/he/status/${svc.slug}` },
        { lang: "x-default", href: `${baseUrl}/status/${svc.slug}` },
      ];
      addUrl(`${baseUrl}/status/${svc.slug}`, "<changefreq>hourly</changefreq><priority>0.9</priority>", alts);
      addUrl(`${baseUrl}/he/status/${svc.slug}`, "<changefreq>hourly</changefreq><priority>0.9</priority>", alts);
    }

    // Programmatic Local LLM VRAM Calculator pages (EN + HE)
    for (const m of LOCAL_LLM_MODELS) {
      const alts = [
        { lang: "en", href: `${baseUrl}/tools/vram-calculator/${m.slug}` },
        { lang: "he", href: `${baseUrl}/he/tools/vram-calculator/${m.slug}` },
        { lang: "x-default", href: `${baseUrl}/tools/vram-calculator/${m.slug}` },
      ];
      addUrl(`${baseUrl}/tools/vram-calculator/${m.slug}`, "<changefreq>weekly</changefreq><priority>0.85</priority>", alts);
      addUrl(`${baseUrl}/he/tools/vram-calculator/${m.slug}`, "<changefreq>weekly</changefreq><priority>0.85</priority>", alts);
    }

    // Programmatic Official MCP Servers Setup pages (EN + HE)
    for (const srv of MCP_SERVERS) {
      const alts = [
        { lang: "en", href: `${baseUrl}/mcp-servers/${srv.slug}` },
        { lang: "he", href: `${baseUrl}/he/mcp-servers/${srv.slug}` },
        { lang: "x-default", href: `${baseUrl}/mcp-servers/${srv.slug}` },
      ];
      addUrl(`${baseUrl}/mcp-servers/${srv.slug}`, "<changefreq>weekly</changefreq><priority>0.88</priority>", alts);
      addUrl(`${baseUrl}/he/mcp-servers/${srv.slug}`, "<changefreq>weekly</changefreq><priority>0.88</priority>", alts);
    }

    // Programmatic LLM Benchmark & Hebrew AI Index Report Cards (EN + HE)
    for (const b of LLM_BENCHMARKS) {
      const alts = [
        { lang: "en", href: `${baseUrl}/benchmarks/${b.slug}` },
        { lang: "he", href: `${baseUrl}/he/benchmarks/${b.slug}` },
        { lang: "x-default", href: `${baseUrl}/benchmarks/${b.slug}` },
      ];
      addUrl(`${baseUrl}/benchmarks/${b.slug}`, "<changefreq>weekly</changefreq><priority>0.88</priority>", alts);
      addUrl(`${baseUrl}/he/benchmarks/${b.slug}`, "<changefreq>weekly</changefreq><priority>0.88</priority>", alts);
    }

    xml += "</urlset>";

    res.set("Content-Type", "application/xml; charset=utf-8");
    res.set("Cache-Control", "public, max-age=3600, s-maxage=86400");
    return res.status(200).send(xml);
  } catch (error) {
    logger.error("Error generating sitemap:", error);
    return res.status(500).send("Error generating sitemap.");
  }
}

async function serveRssFeed(req, res) {
  try {
    const reqPath = String(req.path || req.originalUrl || "").toLowerCase();
    const isHe = reqPath.startsWith("/he/");
    const baseUrl = "https://www.trendingtechdaily.com";
    const selfUrl = isHe ? `${baseUrl}/he/rss.xml` : `${baseUrl}/rss.xml`;
    const homeUrl = isHe ? `${baseUrl}/he` : `${baseUrl}/`;
    const coll = isHe ? "he_articles" : "articles";

    const escXml = (s) =>
      String(s == null ? "" : s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");

    const snap = await db
      .collection(coll)
      .orderBy("createdAt", "desc")
      .limit(40)
      .get();

    const items = [];
    snap.forEach((doc) => {
      const d = doc.data() || {};
      if (d.published === false || !d.title) return;
      const slug = String(d.slug || doc.id).trim();
      const rawCat = String(d.category || "ai").trim();
      const cat = /^[A-Za-z0-9_-]{16,}$/.test(rawCat)
        ? "ai"
        : (rawCat.toLowerCase().replace(/[^a-z0-9-]/g, "-") || "ai");
      const link = isHe
        ? `${baseUrl}/he/${encodeURIComponent(cat)}/${encodeURIComponent(slug)}`
        : `${baseUrl}/${encodeURIComponent(cat)}/${encodeURIComponent(slug)}`;
      const dt = d.createdAt && typeof d.createdAt.toDate === "function"
        ? d.createdAt.toDate()
        : new Date();
      let img = String(d.featuredImage || d.imageUrl || "").trim();
      if (img.startsWith("/")) img = `${baseUrl}${img}`;
      items.push({
        title: d.title,
        link,
        category: cat,
        pubDate: dt.toUTCString(),
        description: d.excerpt || d.summary || d.title,
        image: img,
      });
    });

    const topItems = items.slice(0, 30);
    const lastBuild = topItems[0] ? topItems[0].pubDate : new Date().toUTCString();

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">\n`;
    xml += `  <channel>\n`;
    xml += `    <title>${escXml(isHe ? "TrendingTech Daily — חדשות AI, שבבים וטכנולוגיה" : "TrendingTech Daily — AI, Semiconductors & Tech Intelligence")}</title>\n`;
    xml += `    <link>${escXml(homeUrl)}</link>\n`;
    xml += `    <atom:link href="${escXml(selfUrl)}" rel="self" type="application/rss+xml" />\n`;
    xml += `    <atom:link href="https://pubsubhubbub.appspot.com/" rel="hub" />\n`;
    xml += `    <description>${escXml(isHe ? "חדשות טכנולוגיה, בינה מלאכותית, חומרה, שבבים וכלי פיתוח בזמן אמת." : "Real-time technology news, frontier AI research, semiconductor analysis, developer tools, and tech market dispatches.")}</description>\n`;
    xml += `    <language>${isHe ? "he-il" : "en-us"}</language>\n`;
    xml += `    <lastBuildDate>${escXml(lastBuild)}</lastBuildDate>\n`;

    for (const it of topItems) {
      xml += `    <item>\n`;
      xml += `      <title>${escXml(it.title)}</title>\n`;
      xml += `      <link>${escXml(it.link)}</link>\n`;
      xml += `      <guid isPermaLink="true">${escXml(it.link)}</guid>\n`;
      xml += `      <category>${escXml(it.category)}</category>\n`;
      xml += `      <pubDate>${escXml(it.pubDate)}</pubDate>\n`;
      xml += `      <description>${escXml(it.description)}</description>\n`;
      if (it.image) {
        xml += `      <media:content url="${escXml(it.image)}" medium="image" />\n`;
      }
      xml += `    </item>\n`;
    }

    xml += `  </channel>\n`;
    xml += `</rss>\n`;

    res.set("Content-Type", "application/rss+xml; charset=utf-8");
    res.set("Cache-Control", "public, max-age=300, s-maxage=900, stale-while-revalidate=3600");
    return res.status(200).send(xml);
  } catch (error) {
    logger.error("Error generating RSS feed:", error);
    return res.status(500).send("Error generating RSS feed.");
  }
}

module.exports = { serveSitemap, serveNewsSitemap, serveRssFeed };
