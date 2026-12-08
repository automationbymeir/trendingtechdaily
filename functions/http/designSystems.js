// functions/http/designSystems.js
// Clean, trademark-compliant SSR + Ora Agent Readiness Markdown negotiation
// for /design-systems, /design-systems/:slug, /he/design-systems, /he/design-systems/:slug.

const fs = require('fs');
const path = require('path');
const { db, logger } = require('../config');
const {
  SITE_ORIGIN,
  wantsMarkdown,
  setAgentDiscoveryHeaders,
  buildFrontmatter,
} = require('./agentNegotiation');

const COLL = 'design_systems';

function esc(str) {
  if (str === undefined || str === null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidSlug(s) {
  return typeof s === 'string' && /^[a-z0-9][a-z0-9-]{1,100}$/i.test(s);
}

function sanitizeVerdictText(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/\s*[—–-]\s*(Claude'?s?\s*(verdict|take|analysis)|Anthropic(\s*×\s*TrendingTech\s*Daily)?|פסק\s*הדין\s*של\s*(Claude|קלוד)|הניתוח\s*של\s*(Claude|קלוד)|Claude)\s*\.?\s*$/gi, '')
    .trim();
}

function readTemplate(relPath) {
  const candidates = [
    path.join(__dirname, '..', 'templates', relPath),
    path.join(process.cwd(), 'templates', relPath),
    path.join(__dirname, '..', '..', 'public', relPath),
    path.join(process.cwd(), 'public', relPath),
  ];
  for (const c of candidates) {
    try {
      return fs.readFileSync(c, 'utf8');
    } catch (_e) {
      /* try next */
    }
  }
  throw new Error(`Design systems template not found: ${relPath}`);
}

async function loadAllDesignSystems(limit = 80) {
  try {
    const snap = await db.collection(COLL).limit(limit).get();
    const list = [];
    snap.forEach((d) => {
      const data = d.data() || {};
      if (data.published === false) return;
      list.push({
        id: d.id,
        slug: data.slug || d.id,
        ...data,
        claudeTake: sanitizeVerdictText(data.claudeTake || data.take_en || ''),
        claudeTake_he: sanitizeVerdictText(data.claudeTake_he || data.take_he || ''),
      });
    });
    list.sort((a, b) => (Number(b.trendingScore) || 0) - (Number(a.trendingScore) || 0));
    return list;
  } catch (err) {
    logger.warn('[designSystems] loadAllDesignSystems failed:', err.message);
    return [];
  }
}

async function loadSystemBySlug(slug) {
  try {
    const direct = await db.collection(COLL).doc(slug).get();
    if (direct.exists) {
      const data = direct.data() || {};
      return {
        id: direct.id,
        slug: data.slug || direct.id,
        ...data,
        claudeTake: sanitizeVerdictText(data.claudeTake || data.take_en || ''),
        claudeTake_he: sanitizeVerdictText(data.claudeTake_he || data.take_he || ''),
      };
    }
    const q = await db.collection(COLL).where('slug', '==', slug).limit(1).get();
    if (!q.empty) {
      const d = q.docs[0];
      const data = d.data() || {};
      return {
        id: d.id,
        slug: data.slug || d.id,
        ...data,
        claudeTake: sanitizeVerdictText(data.claudeTake || data.take_en || ''),
        claudeTake_he: sanitizeVerdictText(data.claudeTake_he || data.take_he || ''),
      };
    }
  } catch (err) {
    logger.warn(`[designSystems] loadSystemBySlug(${slug}) failed:`, err.message);
  }
  return null;
}

function buildLandingMarkdown(systems, isHebrew) {
  const canonicalPath = isHebrew ? '/he/design-systems' : '/design-systems';
  const lines = [
    buildFrontmatter({
      title: isHebrew
        ? 'מערכות עיצוב מפוענחות — פלטות, טוקנים וניתוח ארכיטקטוני | TrendingTech Daily'
        : 'Design Systems Decoded — Palettes, Tokens & Architectural Analysis | TrendingTech Daily',
      description: isHebrew
        ? 'אינדקס מערכות העיצוב המובילות בעולם — פלטות צבעים, ארכיטקטורת Tokens, ספריות רכיבים וניתוח הנדסי.'
        : 'Comprehensive directory of enterprise and open-source design systems — color palettes, token architectures, component libraries, and editorial critiques.',
      canonical: `${SITE_ORIGIN}${canonicalPath}`,
    }),
    `# ${isHebrew ? 'מערכות עיצוב מפוענחות (Design Systems Decoded)' : 'Design Systems Decoded'}`,
    '',
    isHebrew
      ? 'אינדקס מערכתי עצמאי של TrendingTech Daily הסוקר מערכות עיצוב, ספריות רכיבים וארכיטקטורת Design Tokens.'
      : 'Independent editorial directory by TrendingTech Daily analyzing enterprise design systems, component libraries, and design token architectures.',
    '',
    `## ${isHebrew ? 'מערכות עיצוב מובילות' : 'Featured Design Systems'}`,
    '',
  ];

  for (const s of systems.slice(0, 40)) {
    const desc = isHebrew ? (s.shortDesc_he || s.shortDesc_en || '') : (s.shortDesc_en || s.shortDesc_he || '');
    const url = `${SITE_ORIGIN}${isHebrew ? '/he' : ''}/design-systems/${s.slug}`;
    lines.push(`- **[${s.name || s.slug}](${url})** (${s.company || s.type || 'Design System'}) — ${desc}`);
  }
  lines.push('');
  return lines.join('\n');
}

function buildDetailMarkdown(sys, isHebrew) {
  const canonicalPath = `${isHebrew ? '/he' : ''}/design-systems/${sys.slug}`;
  const desc = isHebrew ? (sys.shortDesc_he || sys.shortDesc_en || '') : (sys.shortDesc_en || sys.shortDesc_he || '');
  const philosophy = isHebrew ? (sys.philosophy_he || sys.philosophy_en || '') : (sys.philosophy_en || sys.philosophy_he || '');
  const critique = isHebrew ? (sys.claudeTake_he || sys.claudeTake || '') : (sys.claudeTake || sys.claudeTake_he || '');

  return [
    buildFrontmatter({
      title: `${sys.name || sys.slug} — ${isHebrew ? 'מערכות עיצוב מפוענחות' : 'Design Systems Decoded'} | TrendingTech Daily`,
      description: desc,
      canonical: `${SITE_ORIGIN}${canonicalPath}`,
    }),
    `# ${sys.name || sys.slug}`,
    '',
    `**${isHebrew ? 'חברה / ארגון' : 'Organization'}:** ${sys.company || '—'} · **${isHebrew ? 'סוג' : 'Category'}:** ${sys.type || 'Design System'} · **${isHebrew ? 'ציון אימוץ' : 'Adoption Score'}:** ${sys.trendingScore || 90}/100`,
    '',
    desc ? `> ${desc}\n` : '',
    critique ? `## ${isHebrew ? 'ניתוח וביקורת ארכיטקטונית (מערכת TrendingTech)' : 'Editorial Architectural Critique'}\n\n${critique}\n` : '',
    philosophy ? `## ${isHebrew ? 'פילוסופיית עיצוב ומודל טוקנים' : 'Design Philosophy & Token Model'}\n\n${philosophy}\n` : '',
    sys.homepage ? `- [${isHebrew ? 'אתר רשמי' : 'Official Documentation'}](${sys.homepage})` : '',
    sys.repoUrl ? `- [GitHub Repository](${sys.repoUrl})` : '',
    sys.figmaUrl ? `- [Figma UI Kit](${sys.figmaUrl})` : '',
    '',
  ].filter(Boolean).join('\n');
}

async function serveLanding(req, res, isHebrew) {
  try {
    const canonicalPath = isHebrew ? '/he/design-systems' : '/design-systems';
    setAgentDiscoveryHeaders(res, { canonicalPath, markdownPath: `${canonicalPath}.md` });

    if (wantsMarkdown(req)) {
      const systems = await loadAllDesignSystems(65);
      res.set('Content-Type', 'text/markdown; charset=utf-8');
      res.set('Cache-Control', 'public, max-age=600, s-maxage=1800');
      return res.status(200).send(buildLandingMarkdown(systems, isHebrew));
    }

    let html = readTemplate(isHebrew ? 'he/design-systems.html' : 'design-systems.html');
    const jsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: isHebrew ? 'מערכות עיצוב מפוענחות — TrendingTech Daily' : 'Design Systems Decoded — TrendingTech Daily',
      description: isHebrew
        ? 'אינדקס מערכות עיצוב — פלטות צבעים, פילוסופיה הנדסית, יכולות וביקורת ארכיטקטונית.'
        : 'Directory of design systems — palettes, philosophies, token capabilities, and architectural critiques.',
      url: `${SITE_ORIGIN}${canonicalPath}`,
      inLanguage: isHebrew ? 'he' : 'en',
    });
    html = html.replace('</head>', `  <script type="application/ld+json">${jsonLd}</script>\n</head>`);

    res.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
    res.set('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(html);
  } catch (err) {
    logger.error('[designSystems] serveLanding error:', err);
    return res.status(500).send('Internal Server Error');
  }
}

async function serveDetail(req, res, isHebrew) {
  try {
    const reqPath = (req.path || req.url || '').split('?')[0].replace(/\.md$/i, '');
    const parts = reqPath.replace(/^\/+|\/+$/g, '').split('/');
    const slug = (req.query && req.query.slug) || parts[parts.length - 1];

    if (!slug || slug === 'design-systems' || !isValidSlug(slug)) {
      return serveLanding(req, res, isHebrew);
    }

    let sys = await loadSystemBySlug(slug);
    if (!sys) {
      // Graceful synthetic fallback for curated client-catalog slugs (e.g. material-design-3)
      const cleanName = slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      sys = {
        slug,
        name: cleanName,
        company: cleanName,
        year: '2025',
        type: 'modern',
        primaryColor: '#E63946',
        secondaryColor: '#1A1C23',
        trendingScore: 90,
        fontStack: 'Inter, system-ui, sans-serif',
        shortDesc_en: `Design system architecture, color tokens, and component guidelines for ${cleanName}.`,
        shortDesc_he: `ארכיטקטורת מערכת עיצוב, טוקני צבע והנחיות רכיבים עבור ${cleanName}.`,
        claudeTake: `${cleanName} provides structured UI primitives and design tokens built for consistent cross-platform product engineering.`,
        philosophy_en: 'Built on modular component primitives, accessible contrast tokens, and scalable spatial grids.',
        philosophy_he: 'מבוססת על רכיבים מודולריים, טוקני צבע נגישים וגריד מרחבי עקבי.',
      };
    }

    const canonicalPath = `${isHebrew ? '/he' : ''}/design-systems/${sys.slug}`;
    const enUrl = `${SITE_ORIGIN}/design-systems/${sys.slug}`;
    const heUrl = `${SITE_ORIGIN}/he/design-systems/${sys.slug}`;
    setAgentDiscoveryHeaders(res, { canonicalPath, markdownPath: `${canonicalPath}.md` });

    if (wantsMarkdown(req) || /\.md$/i.test((req.path || '').split('?')[0])) {
      res.set('Content-Type', 'text/markdown; charset=utf-8');
      res.set('Cache-Control', 'public, max-age=600, s-maxage=1800');
      return res.status(200).send(buildDetailMarkdown(sys, isHebrew));
    }

    let html = readTemplate(isHebrew ? 'he/design-systems-detail.html' : 'design-systems-detail.html');
    const pageTitle = `${sys.name} — ${isHebrew ? 'מערכות עיצוב מפוענחות' : 'Design Systems Decoded'} | TrendingTech Daily`;
    const desc = (isHebrew ? (sys.shortDesc_he || sys.shortDesc_en) : (sys.shortDesc_en || sys.shortDesc_he)) || '';
    const critique = (isHebrew ? (sys.claudeTake_he || sys.claudeTake) : (sys.claudeTake || sys.claudeTake_he)) || '';
    const philosophy = (isHebrew ? (sys.philosophy_he || sys.philosophy_en) : (sys.philosophy_en || sys.philosophy_he)) || '';

    html = html
      .replace(/<title[^>]*>[\s\S]*?<\/title>/i, `<title id="page-title">${esc(pageTitle)}</title>`)
      .replace(/<meta id="meta-description"[^>]*>/i, `<meta id="meta-description" name="description" content="${esc(desc)}">`)
      .replace(/<link rel="canonical"[^>]*>/i, [
        `<link rel="canonical" href="${esc(isHebrew ? heUrl : enUrl)}"/>`,
        `  <link rel="alternate" hreflang="en" href="${esc(enUrl)}"/>`,
        `  <link rel="alternate" hreflang="he" href="${esc(heUrl)}"/>`,
        `  <link rel="alternate" hreflang="x-default" href="${esc(enUrl)}"/>`,
      ].join('\n'));

    // Pre-populate SSR body elements for crawlers & zero-flicker paint
    html = html
      .replace('id="ds-detail-loading" class="text-center py-5"', 'id="ds-detail-loading" class="text-center py-5" style="display:none;"')
      .replace('id="ds-detail-content" style="display:none;"', 'id="ds-detail-content"')
      .replace(/(<h1 id="ds-hero-title"[^>]*>)[\s\S]*?(<\/h1>)/i, `$1${esc(sys.name)}$2`)
      .replace(/(<div id="ds-claude-take"[^>]*>)[\s\S]*?(<\/div>)/i, `$1${esc(critique)}$2`)
      .replace(/(<div id="ds-philosophy-content"[^>]*>)[\s\S]*?(<\/div>)/i, `$1<p>${esc(philosophy)}</p>$2`);

    const jsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: sys.name,
      description: desc,
      applicationCategory: 'DesignApplication',
      operatingSystem: 'Web',
      url: isHebrew ? heUrl : enUrl,
      inLanguage: isHebrew ? 'he' : 'en',
    });

    const safeServerJson = JSON.stringify(sys).replace(/<\//g, '<\\/');
    html = html
      .replace('</head>', `  <script type="application/ld+json">${jsonLd}</script>\n</head>`)
      .replace('</body>', `  <script id="server-design-system-data" type="application/json">${safeServerJson}</script>\n</body>`);

    res.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
    res.set('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(html);
  } catch (err) {
    logger.error('[designSystems] serveDetail error:', err);
    return res.status(500).send('Internal Server Error');
  }
}

const handleDesignSystemsLanding = (req, res) => serveLanding(req, res, false);
const handleHeDesignSystemsLanding = (req, res) => serveLanding(req, res, true);
const handleDesignSystemDetail = (req, res) => serveDetail(req, res, false);
const handleHeDesignSystemDetail = (req, res) => serveDetail(req, res, true);

module.exports = {
  handleDesignSystemsLanding,
  handleHeDesignSystemsLanding,
  handleDesignSystemDetail,
  handleHeDesignSystemDetail,
};
