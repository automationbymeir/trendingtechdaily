// functions/services/syndicationService.js
// Canonical cross-posting to Dev.to (REST API) and Hashnode (GraphQL API)
// with strict rel="canonical" pointing back to https://www.trendingtechdaily.com,
// Firestore deduplication, and low-volume developer-friendly cadence (max 1-2/day).

const fetch = require('node-fetch');
const { db, logger } = require('../config');

const SITE_ORIGIN = 'https://www.trendingtechdaily.com';

const LEGACY_SECTION_ID_TO_SLUG = {
  o2EUdZWBkGHIt4wPqHQj: 'ai',
  xVFGnQ5Dl69ax7zpumKb: 'computing',
  '87XGkoj2MILKxDUIevHj': 'markets',
  eO8mkIWvuVKYlovLnWh7: 'startups',
  SxITT4djiI0ok6WHE2io: 'chips',
  yC9gB7sJVxTMUIMoovwB: 'cybersecurity',
  xQkWIa01VBVxjw6aG3aE: 'gadgets',
};

const ELIGIBLE_CATEGORIES = new Set([
  'dev',
  'ai',
  'ai-models',
  'autonomous-agents',
  'computing',
  'chips',
  'cybersecurity',
  'cyber-warfare',
  'startups',
]);

function resolveCategorySlug(rawCategory) {
  if (!rawCategory) return 'ai';
  const s = String(rawCategory).trim();
  if (LEGACY_SECTION_ID_TO_SLUG[s]) return LEGACY_SECTION_ID_TO_SLUG[s];
  if (/^[A-Za-z0-9_-]{16,}$/.test(s)) return 'ai';
  return s.toLowerCase().replace(/[^a-z0-9-]/g, '-') || 'ai';
}

function buildCanonicalUrl(article, docId) {
  const cat = resolveCategorySlug(article.category || article.section);
  const slug = article.slug || docId;
  return `${SITE_ORIGIN}/${cat}/${slug}`;
}

/**
 * Clean, deterministic HTML -> Markdown converter for editorial articles.
 */
function htmlToMarkdown(html) {
  if (!html) return '';
  let md = String(html);

  // Convert code blocks
  md = md.replace(/<pre[^>]*>\s*<code[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/gi, (_m, code) => {
    const clean = code
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"');
    return `\n\n\`\`\`\n${clean.trim()}\n\`\`\`\n\n`;
  });

  // Convert figures with img + figcaption
  md = md.replace(/<figure[^>]*>([\s\S]*?)<\/figure>/gi, (_m, inner) => {
    const imgMatch = inner.match(/<img[^>]*src=["']([^"']+)["'][^>]*alt=["']([^"']*)["'][^>]*>/i)
      || inner.match(/<img[^>]*alt=["']([^"']*)["'][^>]*src=["']([^"']+)["'][^>]*>/i)
      || inner.match(/<img[^>]*src=["']([^"']+)["'][^>]*>/i);
    const capMatch = inner.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i);
    if (!imgMatch) return '';
    let src = imgMatch[1];
    let alt = imgMatch[2] || '';
    if (inner.match(/<img[^>]*alt=["'][^"']*["'][^>]*src=/i) && imgMatch[2]) {
      alt = imgMatch[1];
      src = imgMatch[2];
    }
    if (src.startsWith('/')) src = `${SITE_ORIGIN}${src}`;
    const cap = capMatch ? capMatch[1].replace(/<[^>]+>/g, '').trim() : '';
    return `\n\n![${alt.replace(/[\[\]]/g, '')}](${src})${cap ? `\n*${cap}*` : ''}\n\n`;
  });

  // Blockquotes
  md = md.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, inner) => {
    const text = inner
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/div>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .trim();
    return '\n\n' + text.split('\n').filter(Boolean).map((l) => `> ${l.trim()}`).join('\n') + '\n\n';
  });

  // Headings
  md = md.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n\n# $1\n\n');
  md = md.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n\n## $1\n\n');
  md = md.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n\n### $1\n\n');
  md = md.replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, '\n\n#### $1\n\n');

  // Links (make relative links absolute!)
  md = md.replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href, label) => {
    const absHref = href.startsWith('/') ? `${SITE_ORIGIN}${href}` : href;
    const cleanLabel = label.replace(/<[^>]+>/g, '').trim() || absHref;
    return `[${cleanLabel}](${absHref})`;
  });

  // Inline formatting
  md = md.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/(strong|b)>/gi, '**$2**');
  md = md.replace(/<(em|i)[^>]*>([\s\S]*?)<\/(em|i)>/gi, '*$2*');
  md = md.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`');

  // Lists
  md = md.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1');
  md = md.replace(/<\/?(ul|ol)[^>]*>/gi, '\n');

  // Paragraphs & line breaks
  md = md.replace(/<br\s*\/?>/gi, '\n');
  md = md.replace(/<\/p>/gi, '\n\n');
  md = md.replace(/<p[^>]*>/gi, '');

  // Strip remaining HTML tags
  md = md.replace(/<[^>]+>/g, '');

  // Decode common HTML entities
  md = md
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–');

  return md.replace(/\n{3,}/g, '\n\n').trim();
}

function buildDevToTags(article) {
  const raw = Array.isArray(article.tags) ? article.tags : [];
  const cleaned = [];
  for (const t of raw) {
    const slug = String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
    if (slug && !cleaned.includes(slug)) cleaned.push(slug);
    if (cleaned.length >= 4) break;
  }
  const defaults = ['ai', 'programming', 'developers', 'opensource'];
  for (const d of defaults) {
    if (cleaned.length >= 4) break;
    if (!cleaned.includes(d)) cleaned.push(d);
  }
  return cleaned.slice(0, 4);
}

function buildSyndicatedMarkdown(article, canonicalUrl) {
  const bodyMd = htmlToMarkdown(article.content || article.excerpt || '');
  const footer = [
    '',
    '---',
    '',
    `*Originally published on [TrendingTech Daily](${canonicalUrl}).*`,
    '',
    'Explore our free developer tools: [LLM API Pricing Calculator](https://www.trendingtechdaily.com/tools/llm-pricing-calculator) · [Local LLM VRAM Calculator](https://www.trendingtechdaily.com/tools/vram-calculator) · [AI Tools Directory](https://www.trendingtechdaily.com/ai-tools)',
  ].join('\n');
  return `${bodyMd}\n${footer}`;
}

/**
 * Publishes an article to Dev.to with canonical_url set to TrendingTech Daily.
 */
async function publishToDevTo({ title, markdown, canonicalUrl, coverImage, tags, description, apiKey }) {
  const key = (apiKey || process.env.DEVTO_API_KEY || '').trim();
  if (!key) return { skipped: true, reason: 'DEVTO_API_KEY not configured' };

  const payload = {
    article: {
      title: String(title).slice(0, 128),
      published: true,
      body_markdown: markdown,
      canonical_url: canonicalUrl,
      tags: tags.slice(0, 4),
      description: String(description || '').slice(0, 160),
    },
  };
  if (coverImage && /^https?:\/\//i.test(coverImage)) {
    payload.article.main_image = coverImage;
  }

  const res = await fetch('https://dev.to/api/articles', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': key,
      Accept: 'application/vnd.forem.api-v1+json',
    },
    body: JSON.stringify(payload),
    timeout: 30000,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Dev.to API ${res.status}: ${JSON.stringify(data).slice(0, 260)}`);
  }
  return {
    success: true,
    id: data.id,
    url: data.url,
    canonicalUrl: data.canonical_url,
  };
}

/**
 * Publishes an article to Hashnode via GraphQL with originalArticleURL (rel="canonical").
 */
async function publishToHashnode({ title, markdown, canonicalUrl, coverImage, tags, subtitle, apiKey, publicationId }) {
  const token = (apiKey || process.env.HASHNODE_API_KEY || '').trim();
  const pubId = (publicationId || process.env.HASHNODE_PUBLICATION_ID || '').trim();
  if (!token || !pubId) {
    return { skipped: true, reason: 'HASHNODE_API_KEY or HASHNODE_PUBLICATION_ID not configured' };
  }

  const mutation = `
    mutation PublishPost($input: PublishPostInput!) {
      publishPost(input: $input) {
        post {
          id
          url
          slug
        }
      }
    }
  `;

  const input = {
    publicationId: pubId,
    title: String(title).slice(0, 150),
    subtitle: String(subtitle || '').slice(0, 180),
    contentMarkdown: markdown,
    originalArticleURL: canonicalUrl,
    tags: tags.slice(0, 4).map((t) => ({ slug: t, name: t })),
  };
  if (coverImage && /^https?:\/\//i.test(coverImage)) {
    input.coverImageOptions = { coverImageURL: coverImage };
  }

  const res = await fetch('https://gql.hashnode.com', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: token,
    },
    body: JSON.stringify({ query: mutation, variables: { input } }),
    timeout: 30000,
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || (json.errors && json.errors.length)) {
    throw new Error(`Hashnode API error: ${JSON.stringify(json.errors || json).slice(0, 260)}`);
  }
  const post = json.data && json.data.publishPost && json.data.publishPost.post;
  return {
    success: true,
    id: post && post.id,
    url: post && post.url,
  };
}

/**
 * Syndicates a single Firestore English article (or picks the newest unsyndicated
 * eligible article from the last 7 days) to Dev.to and/or Hashnode.
 */
async function syndicateArticle({ articleId = null, force = false } = {}) {
  const hasDevTo = Boolean((process.env.DEVTO_API_KEY || '').trim());
  const hasHashnode = Boolean((process.env.HASHNODE_API_KEY || '').trim() && (process.env.HASHNODE_PUBLICATION_ID || '').trim());

  if (!hasDevTo && !hasHashnode) {
    logger.warn('[syndication] Neither DEVTO_API_KEY nor HASHNODE_API_KEY+HASHNODE_PUBLICATION_ID configured; skipping.');
    return { success: false, skipped: true, reason: 'No syndication API keys configured' };
  }

  let docSnap = null;
  if (articleId) {
    const snap = await db.collection('articles').doc(articleId).get();
    if (!snap.exists) return { success: false, error: `Article ${articleId} not found` };
    docSnap = snap;
  } else {
    const snap = await db.collection('articles')
      .where('published', '==', true)
      .orderBy('createdAt', 'desc')
      .limit(20)
      .get();

    for (const d of snap.docs) {
      const a = d.data();
      const isHe = a.language === 'he' || a.language === 'iw' || a.isHebrew === true;
      if (isHe) continue;
      const cat = resolveCategorySlug(a.category || a.section);
      if (!ELIGIBLE_CATEGORIES.has(cat)) continue;
      const needsDevTo = hasDevTo && !a.devtoUrl;
      const needsHashnode = hasHashnode && !a.hashnodeUrl;
      if (needsDevTo || needsHashnode) {
        docSnap = d;
        break;
      }
    }
  }

  if (!docSnap) {
    return { success: true, skipped: true, reason: 'All recent eligible English articles already syndicated' };
  }

  const article = docSnap.data();
  const canonicalUrl = buildCanonicalUrl(article, docSnap.id);
  const markdown = buildSyndicatedMarkdown(article, canonicalUrl);
  const tags = buildDevToTags(article);
  const coverImage = article.featuredImage || article.imageUrl || null;

  const result = {
    success: true,
    articleId: docSnap.id,
    title: article.title,
    canonicalUrl,
    devto: null,
    hashnode: null,
  };
  const updates = { syndicatedAt: new Date().toISOString() };

  if (hasDevTo && (force || !article.devtoUrl)) {
    try {
      result.devto = await publishToDevTo({
        title: article.title,
        markdown,
        canonicalUrl,
        coverImage,
        tags,
        description: article.excerpt || article.summary || '',
      });
      if (result.devto && result.devto.url) {
        updates.devtoUrl = result.devto.url;
        updates.devtoId = result.devto.id || null;
      }
      logger.info(`[syndication] Dev.to published: ${result.devto.url}`);
    } catch (err) {
      result.devto = { success: false, error: err.message };
      logger.warn(`[syndication] Dev.to failed for ${docSnap.id}: ${err.message}`);
    }
  }

  if (hasHashnode && (force || !article.hashnodeUrl)) {
    try {
      result.hashnode = await publishToHashnode({
        title: article.title,
        markdown,
        canonicalUrl,
        coverImage,
        tags,
        subtitle: article.excerpt || article.summary || '',
      });
      if (result.hashnode && result.hashnode.url) {
        updates.hashnodeUrl = result.hashnode.url;
        updates.hashnodeId = result.hashnode.id || null;
      }
      logger.info(`[syndication] Hashnode published: ${result.hashnode.url}`);
    } catch (err) {
      result.hashnode = { success: false, error: err.message };
      logger.warn(`[syndication] Hashnode failed for ${docSnap.id}: ${err.message}`);
    }
  }

  if (updates.devtoUrl || updates.hashnodeUrl) {
    await docSnap.ref.set(updates, { merge: true });
  }

  return result;
}

module.exports = {
  syndicateArticle,
  publishToDevTo,
  publishToHashnode,
  htmlToMarkdown,
  buildCanonicalUrl,
};
