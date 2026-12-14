/**
 * socialRadarService.js
 * ---------------------------------------------------------------------------
 * Intelligent Social Listening, Technical Discussion Radar, and Contextual
 * Value-First Growth Generator for TrendingTech Daily.
 *
 * Features:
 * - Scans top tech discussions (Hacker News, Reddit tech feeds, Developer forums)
 * - Semantic topic matching against live Firestore article library
 * - Gemini AI expert response generator (Value-First technical insight with natural contextual citation)
 * - Telegram Admin Radar alerts for one-tap copy & distribution
 */

const fetch = require('node-fetch');
const admin = require('firebase-admin');
const { logger, db } = require('../config');
const { loadGeminiSDK, getSafetySettings, getGeminiSDK, buildGenerateContentRequest, createGeminiClient } = require('../utils');
const { buildCanonicalArticleUrl } = require('./indexNowService');

const TELEGRAM_BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const DEFAULT_ADMIN_CHAT_ID = process.env.TELEGRAM_ADMIN_CHAT_ID || '1041616345';
const DEFAULT_ADMIN_CHANNEL = process.env.TELEGRAM_HEBREW_CHANNEL || '-1003974217518';
const SITE_BASE_URL = 'https://www.trendingtechdaily.com';
const RADAR_USER_AGENT = 'TrendingTechDaily-Radar/1.1 (+https://www.trendingtechdaily.com/about)';

function getEvergreenToolsPool(isHe = false) {
  if (isHe) {
    return [
      {
        id: 'tool-he-llm-pricing',
        isTool: true,
        isHe: true,
        title: 'מחשבון עלויות LLM API ובודק "מס הטוקנים בעברית" (דצמבר 2026)',
        tags: ['llm pricing', 'token cost', 'hebrew tokenizer', 'claude opus 5.5', 'gemini 4', 'gpt-5.4', 'prompt caching', 'batch api'],
        excerpt: 'סימולטור חינם ללא הרשמה להשוואת עלות API חודשית ב-14 מודלים (Claude 5.5, Gemini 4, GPT-5.4, DeepSeek V4) כולל חישוב מס הטוקנים בעברית, Prompt Cache ו-Batch API בשקלים ובדולרים.',
        url: `${SITE_BASE_URL}/he/tools/llm-pricing-calculator`,
      },
      {
        id: 'tool-he-vram',
        isTool: true,
        isHe: true,
        title: 'סימולטור חומרה ו-VRAM להרצת מודלי AI מקומיים ב-Ollama (GPU & Mac)',
        tags: ['vram calculator', 'ollama', 'llama.cpp', 'local llm', 'rtx 5090', 'rtx 4090', 'mac studio m4', 'qwen 4', 'gemma 4', 'quantization'],
        excerpt: 'מחשבון אינטראקטיבי הבודק האם מודלי קוד פתוח (Gemma 4, Qwen 4, Llama 4, DeepSeek V4) ייכנסו לזיכרון ה-VRAM או Mac Unified Memory לפי רמת Quantization וגודל KV Cache ומה תהיה המהירות בטוקנים לשנייה.',
        url: `${SITE_BASE_URL}/he/tools/vram-calculator`,
      },
      {
        id: 'tool-he-benchmarks',
        isTool: true,
        isHe: true,
        title: 'מדד הביצועים ולוח ה-Benchmarks הרשמי למודלי AI בעברית, קוד ומתמטיקה',
        tags: ['llm benchmarks', 'hebrew ai benchmark', 'swe-bench', 'gpqa', 'rtl coding', 'model comparison'],
        excerpt: 'טבלת דירוג חיה המשווה את מודלי דצמבר 2026 ב-SWE-bench Verified, מתמטיקה (GPQA), סוכנים ו-MCP, ומדד העברית וה-RTL.',
        url: `${SITE_BASE_URL}/he/benchmarks`,
      },
      {
        id: 'tool-he-mcp',
        isTool: true,
        isHe: true,
        title: 'ספריית שרתי MCP מאומתים ומחולל קובצי קונפיגורציה בלחיצה אחת',
        tags: ['mcp', 'model context protocol', 'cursor', 'claude desktop', 'windsurf', 'antigravity', 'vscode', 'mcp json'],
        excerpt: 'מחולל JSON אינטראקטיבי לחיבור שרתי MCP מאומתים ל-Cursor, Claude Desktop, Windsurf, VS Code ו-Google Antigravity.',
        url: `${SITE_BASE_URL}/he/mcp-servers`,
      },
      {
        id: 'tool-he-status',
        isTool: true,
        isHe: true,
        title: 'מוניטור תקלות וזמינות שרתי AI בזמן אמת (AI Status Radar)',
        tags: ['openai down', 'claude outage', 'gemini status', 'cursor outage', 'api latency', 'ai status'],
        excerpt: 'בדיקת זמינות וזמני תגובה מדי 5 דקות עבור OpenAI, Anthropic Claude, Google Gemini, Cursor ו-Cloudflare כולל המלצות Fallback.',
        url: `${SITE_BASE_URL}/he/status`,
      },
      {
        id: 'tool-he-guide',
        isTool: true,
        isHe: true,
        title: 'המדריך ההנדסי המלא לבחירת מודלי וכלי AI ב-2026',
        tags: ['ai stack', 'ai guide', 'rag', 'ai agents', 'coding tools'],
        excerpt: 'מדריך מעשי לבחירת ארכיטקטורת AI, סביבות פיתוח, מודלי ענן מול קוד פתוח וחיסכון בעלויות טוקנים.',
        url: `${SITE_BASE_URL}/he/ai-tools/guide`,
      },
    ];
  }

  return [
    {
      id: 'tool-en-llm-pricing',
      isTool: true,
      isHe: false,
      title: 'Interactive LLM API Token Pricing & Multilingual BPE Token Tax Calculator (Dec 2026)',
      tags: ['llm pricing', 'api cost', 'token calculator', 'prompt caching', 'batch api', 'claude opus 5.5', 'claude sonnet 5.5', 'gemini 4', 'gpt-5.4', 'deepseek v4', 'multilingual tokenizer'],
      excerpt: 'Free zero-login production workload simulator comparing monthly API costs across 14 Dec 2026 frontier models with prompt cache hit rates, 50% Batch API discounts, and live non-Latin/Hebrew BPE token overhead inspection.',
      url: `${SITE_BASE_URL}/tools/llm-pricing-calculator`,
    },
    {
      id: 'tool-en-vram',
      isTool: true,
      isHe: false,
      title: 'Local LLM Hardware & GPU / Apple Silicon VRAM Simulator ("Will It Run AI?")',
      tags: ['vram calculator', 'ollama', 'llama.cpp', 'local llm', 'rtx 5090', 'rtx 4090', 'rtx 3090', 'mac studio', 'apple silicon', 'unified memory', 'q4_k_m', 'kv cache', 'gemma 4', 'qwen 4', 'llama 4', 'deepseek'],
      excerpt: 'Interactive VRAM & memory bandwidth calculator estimating exact weights + FP16/Q8 KV-cache footprint and tokens/sec across NVIDIA GPUs and Apple Silicon M1–M4 Macs for Ollama & llama.cpp.',
      url: `${SITE_BASE_URL}/tools/vram-calculator`,
    },
    {
      id: 'tool-en-benchmarks',
      isTool: true,
      isHe: false,
      title: 'Dec 2026 LLM Benchmarks Leaderboard — SWE-bench Coding, GPQA Math, Agents & Multilingual/RTL',
      tags: ['llm benchmarks', 'swe-bench', 'gpqa', 'coding llm', 'best model for coding', 'pareto value', 'open weights vs frontier'],
      excerpt: 'Sortable Dec 2026 LLM leaderboard comparing SWE-bench Verified coding, GPQA Diamond math, MCP agent tool-calling accuracy, throughput (tok/s), and price-performance Pareto score.',
      url: `${SITE_BASE_URL}/benchmarks`,
    },
    {
      id: 'tool-en-mcp',
      isTool: true,
      isHe: false,
      title: 'Verified MCP Server Directory & 1-Click Client JSON Config Builder',
      tags: ['mcp', 'model context protocol', 'mcp server', 'cursor mcp', 'claude desktop config', 'windsurf', 'vscode mcp', 'antigravity'],
      excerpt: 'Interactive Model Context Protocol directory that generates ready-to-paste mcp.json / claude_desktop_config.json files for Cursor, Claude Desktop, VS Code, Windsurf, and Antigravity.',
      url: `${SITE_BASE_URL}/mcp-servers`,
    },
    {
      id: 'tool-en-status',
      isTool: true,
      isHe: false,
      title: 'Live AI & Developer Infrastructure Status & Outage Radar',
      tags: ['openai down', 'claude down', 'anthropic outage', 'gemini api error', 'cursor slow', '529 overloaded', 'api latency'],
      excerpt: 'Independent 5-minute edge latency probe and outage tracker for OpenAI, Anthropic Claude, Google Gemini, Cursor, Perplexity, and Cloudflare with instant API fallback recommendations.',
      url: `${SITE_BASE_URL}/status`,
    },
    {
      id: 'tool-en-guide',
      isTool: true,
      isHe: false,
      title: '2026 AI Engineering Stack & Tool Selection Playbook',
      tags: ['ai engineering stack', 'ai coding tools', 'model routing', 'ai workflow'],
      excerpt: 'Practical engineering guide to choosing between frontier reasoning models, fast flash models, local open-weight LLMs, and MCP agent workflows.',
      url: `${SITE_BASE_URL}/ai-tools/guide`,
    },
  ];
}

function resolveCandidateUrl(candidate = {}, isHe = false) {
  if (candidate.url && String(candidate.url).startsWith('https://')) {
    return candidate.url;
  }
  if (candidate.isComparison && candidate.slug) {
    return `${SITE_BASE_URL}${isHe ? '/he' : ''}/compare/${encodeURIComponent(candidate.slug)}`;
  }
  return (
    buildCanonicalArticleUrl(candidate, candidate.id || candidate.slug || '', isHe) ||
    `${SITE_BASE_URL}${isHe ? '/he' : '/'}`
  );
}

/**
 * Fetch dynamic Telegram & Admin configuration from Firestore
 */
async function getRadarConfig() {
  try {
    const snap = await db.doc('settings/telegram').get();
    if (snap.exists) {
      const data = snap.data() || {};
      return {
        adminChatId: data.adminChatId || data.adminChannel || DEFAULT_ADMIN_CHAT_ID,
        botToken: data.botToken || TELEGRAM_BOT_TOKEN
      };
    }
  } catch (err) {
    logger.warn('Error reading settings/telegram:', err.message);
  }
  return {
    adminChatId: DEFAULT_ADMIN_CHAT_ID,
    botToken: TELEGRAM_BOT_TOKEN
  };
}

/**
 * Fetch latest tech discussions from Hacker News & Reddit strictly within the last 48 hours
 */
async function fetchTrendingDiscussions() {
  const discussions = [];
  const nowInSec = Math.floor(Date.now() / 1000);
  const maxAgeSec = 48 * 3600; // Strictly within 48 hours

  // 1. Fetch Hacker News (Top & Ask stories)
  try {
    const [topRes, askRes] = await Promise.all([
      fetch('https://hacker-news.firebaseio.com/v0/topstories.json', { timeout: 8000 }),
      fetch('https://hacker-news.firebaseio.com/v0/askstories.json', { timeout: 8000 }).catch(() => null)
    ]);

    let topIds = [];
    if (topRes && topRes.ok) {
      const ids = await topRes.json();
      topIds = topIds.concat((ids || []).slice(0, 20));
    }
    if (askRes && askRes.ok) {
      const ids = await askRes.json();
      topIds = topIds.concat((ids || []).slice(0, 15));
    }

    const uniqueIds = Array.from(new Set(topIds)).slice(0, 30);
    const itemPromises = uniqueIds.map(id => 
      fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, { timeout: 5000 })
        .then(r => r.ok ? r.json() : null)
        .catch(() => null)
    );

    const items = await Promise.all(itemPromises);
    const yearRegex = /\((19\d\d|200\d|201\d|202[0-4])\)/; // Ignore old historical re-posts like (2018), (2022)

    items.filter(Boolean).forEach(item => {
      const isFresh = item.time && (nowInSec - item.time) <= maxAgeSec;
      const isOldYear = yearRegex.test(item.title || '');

      if (isFresh && !isOldYear && item.title && (item.score >= 10 || item.descendants >= 3)) {
        discussions.push({
          id: `hn-${item.id}`,
          platform: 'Hacker News',
          title: item.title,
          url: item.url || `https://news.ycombinator.com/item?id=${item.id}`,
          discussionUrl: `https://news.ycombinator.com/item?id=${item.id}`,
          score: item.score || 0,
          commentsCount: item.descendants || 0,
          author: item.by || 'HN User',
          text: item.text || item.title,
          createdAt: item.time
        });
      }
    });
  } catch (err) {
    logger.warn('[Social Radar] Hacker News fetch error:', err.message);
  }

  // 2. Fetch Lobsters Tech & AI Discussions (High engineering quality)
  try {
    const lobstersRes = await fetch('https://lobste.rs/hottest.json', { timeout: 6000 });
    if (lobstersRes.ok) {
      const posts = await lobstersRes.json();
      (posts || []).slice(0, 15).forEach(post => {
        if (post && post.title && (post.score >= 5 || post.comment_count >= 2)) {
          discussions.push({
            id: `lobsters-${post.short_id}`,
            platform: 'Lobsters (Eng Community)',
            title: post.title,
            url: post.url || post.comments_url,
            discussionUrl: post.comments_url || post.url,
            score: post.score || 0,
            commentsCount: post.comment_count || 0,
            author: post.submitter_user?.username || 'Engineer',
            text: post.description || post.title,
            createdAt: nowInSec
          });
        }
      });
    }
  } catch (err) {
    logger.warn('[Social Radar] Lobsters fetch error:', err.message);
  }

  // 3. Fetch Dev.to Top Trending AI & Engineering Questions
  try {
    const devRes = await fetch('https://dev.to/api/articles?tag=ai&top=2', { timeout: 6000 });
    if (devRes.ok) {
      const articles = await devRes.json();
      (articles || []).slice(0, 10).forEach(post => {
        if (post && post.title && post.comments_count >= 1) {
          discussions.push({
            id: `devto-${post.id}`,
            platform: 'Dev.to (Community)',
            title: post.title,
            url: post.url,
            discussionUrl: post.url,
            score: post.positive_reactions_count || 0,
            commentsCount: post.comments_count || 0,
            author: post.user?.name || 'Dev Author',
            text: post.description || post.title,
            createdAt: nowInSec
          });
        }
      });
    }
  } catch (err) {
    logger.warn('[Social Radar] Dev.to fetch error:', err.message);
  }

  // 4. Fetch Targeted AI, Local LLM, MCP & Tech Subreddits via RSS
  const subreddits = [
    { sub: 'LocalLLaMA', limit: 6 },
    { sub: 'ClaudeAI', limit: 5 },
    { sub: 'mcp', limit: 5 },
    { sub: 'cursor', limit: 4 },
    { sub: 'technology', limit: 6 },
  ];

  await Promise.all(
    subreddits.map(async ({ sub, limit }) => {
      try {
        const redditRes = await fetch(`https://www.reddit.com/r/${sub}/hot/.rss`, {
          headers: { 'User-Agent': RADAR_USER_AGENT },
          timeout: 5500,
        });
        if (!redditRes.ok) return;
        const xml = await redditRes.text();
        const entries = [
          ...xml.matchAll(/<entry>[\s\S]*?<title>([^<]+)<\/title>[\s\S]*?<link href="([^"]+)"[\s\S]*?<\/entry>/g),
        ];
        entries.slice(0, limit).forEach((entry) => {
          const title = entry[1]
            .replace(/&quot;/g, '"')
            .replace(/&amp;/g, '&')
            .replace(/&#39;/g, "'")
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>');
          const link = entry[2];
          const postIdMatch = link.match(/\/comments\/([a-z0-9]+)\//i);
          const stableId = postIdMatch ? `reddit-${sub}-${postIdMatch[1]}` : `reddit-${sub}-${Buffer.from(link).toString('base64').slice(0, 16)}`;
          if (title && !/Daily Discussion|Megathread|Weekly Thread/i.test(title)) {
            discussions.push({
              id: stableId,
              platform: `Reddit (r/${sub})`,
              title,
              url: link,
              discussionUrl: link,
              score: 40,
              commentsCount: 15,
              author: 'Reddit Engineer',
              text: title,
              createdAt: nowInSec,
            });
          }
        });
      } catch (err) {
        logger.warn(`[Social Radar] Reddit r/${sub} RSS fetch error:`, err.message);
      }
    })
  );

  return discussions;
}

/**
 * High-Precision Semantic Matching with Gemini AI
 * Evaluates whether a discussion directly matches one of our 6 interactive engineering tools,
 * a recent side-by-side comparison (/compare/:slug), or a published canonical news dispatch.
 */
async function findDiscussionMatches(discussions, forceLanguage = null) {
  const [enSnap, heSnap, enCmpSnap, heCmpSnap, seenSnap] = await Promise.all([
    db.collection('articles').where('published', '==', true).orderBy('createdAt', 'desc').limit(18).get().catch(() => ({ empty: true, forEach: () => {} })),
    db.collection('he_articles').where('published', '==', true).orderBy('createdAt', 'desc').limit(18).get().catch(() => ({ empty: true, forEach: () => {} })),
    db.collection('comparisons').where('published', '==', true).orderBy('createdAt', 'desc').limit(10).get().catch(() => ({ empty: true, forEach: () => {} })),
    db.collection('he_comparisons').where('published', '==', true).orderBy('createdAt', 'desc').limit(10).get().catch(() => ({ empty: true, forEach: () => {} })),
    db.collection('social_radar_alerts').orderBy('createdAt', 'desc').limit(120).get().catch(() => ({ empty: true, forEach: () => {} })),
  ]);

  const seenIds = new Set();
  if (!seenSnap.empty) {
    seenSnap.forEach((d) => {
      seenIds.add(d.id);
      const data = d.data() || {};
      if (data.discussionId) seenIds.add(data.discussionId);
    });
  }

  const enArticles = [];
  if (!enSnap.empty) enSnap.forEach((doc) => enArticles.push({ id: doc.id, isHe: false, ...doc.data() }));

  const heArticles = [];
  if (!heSnap.empty) heSnap.forEach((doc) => heArticles.push({ id: doc.id, isHe: true, ...doc.data() }));

  const enComparisons = [];
  if (!enCmpSnap.empty) {
    enCmpSnap.forEach((doc) => {
      const d = doc.data() || {};
      enComparisons.push({
        id: doc.id,
        slug: d.slug,
        isHe: false,
        isComparison: true,
        title: d.title || `${d.itemA} vs ${d.itemB}`,
        tags: d.tags || [d.itemA, d.itemB, d.category].filter(Boolean),
        excerpt: d.metaDescription || d.introduction || '',
      });
    });
  }

  const heComparisons = [];
  if (!heCmpSnap.empty) {
    heCmpSnap.forEach((doc) => {
      const d = doc.data() || {};
      heComparisons.push({
        id: doc.id,
        slug: d.slug,
        isHe: true,
        isComparison: true,
        title: d.title || `${d.itemA} מול ${d.itemB}`,
        tags: d.tags || [d.itemA, d.itemB, d.category].filter(Boolean),
        excerpt: d.metaDescription || d.introduction || '',
      });
    });
  }

  const matchedResults = [];

  const loaded = await loadGeminiSDK();
  const { GoogleGenAI } = getGeminiSDK();
  const genAI = loaded && GoogleGenAI ? createGeminiClient() : null;
  if (!genAI || discussions.length === 0) return [];

  // Prioritize technical developer communities & active threads, excluding already-alerted discussions
  const freshDiscussions = discussions.filter((d) => d && d.id && !seenIds.has(d.id));

  for (const disc of freshDiscussions.slice(0, 18)) {
    const isDiscHe =
      forceLanguage !== null
        ? forceLanguage
        : disc.platform.toLowerCase().includes('israel') ||
          disc.platform.toLowerCase().includes('hebrew') ||
          /[\u0590-\u05FF]/.test(disc.title || '');

    const toolsPool = getEvergreenToolsPool(isDiscHe);
    const cmpPool = (isDiscHe ? heComparisons : enComparisons).slice(0, 8);
    const artPool = (isDiscHe ? heArticles : enArticles).slice(0, 14);
    const candidatePool = [...toolsPool, ...cmpPool, ...artPool];

    if (candidatePool.length === 0) continue;

    const candidatesListStr = candidatePool
      .map((a, idx) => {
        const kind = a.isTool ? 'INTERACTIVE_TOOL' : a.isComparison ? 'COMPARISON' : 'ARTICLE';
        return `[${idx}] (${kind}) Title: "${a.title}" | Tags: ${(a.tags || []).join(', ')} | Summary: "${(a.excerpt || a.description || '').slice(0, 170)}"`;
      })
      .join('\n');

    const matchPrompt = `You are a strict senior developer-relations classifier matching live engineering discussions to genuinely helpful resources on TrendingTech Daily.
Online Discussion:
- Platform: ${disc.platform}
- Title: "${disc.title}"
- Content/Question: "${String(disc.text || '').slice(0, 500)}"

Candidate Resources (Free Interactive Calculators, Side-by-Side Specs, and News Articles):
${candidatesListStr}

TASK:
Determine if ANY candidate resource above directly answers, benchmarks, calculates, or analyzes the EXACT technical topic, LLM/GPU hardware question, MCP workflow, outage, or product comparison discussed.

CRITICAL RULES:
1. Prefer INTERACTIVE_TOOL or COMPARISON when developers are asking practical questions about LLM API pricing/token overhead, whether a local model fits in GPU/Mac VRAM, LLM coding/math benchmarks, MCP server setup JSON, live AI provider outages, or "Product A vs Product B".
2. Only return a match if there is a TIGHT, AUTHENTIC technical connection (confidenceScore >= 0.82).
3. If the connection is vague or generic, DO NOT MATCH — return {"isMatch": false}.

Respond with ONLY valid JSON:
{
  "isMatch": true/false,
  "matchedIndex": 0,
  "confidenceScore": 0.0 to 1.0,
  "reasoning": "brief explanation of direct technical utility"
}`;

    try {
      const result = await genAI.models.generateContent(
        buildGenerateContentRequest(matchPrompt, {
          model: 'gemini-3.8-flash',
          safetySettings: getSafetySettings(),
          generationConfig: { responseMimeType: 'application/json' },
        })
      );

      const rawText = (typeof result.text === 'function' ? result.text() : result.text) || '{}';
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawText);

      if (parsed.isMatch === true && parsed.confidenceScore >= 0.82 && parsed.matchedIndex !== undefined) {
        const matchedArticle = candidatePool[parsed.matchedIndex];
        if (matchedArticle) {
          matchedResults.push({
            discussion: disc,
            matchedArticle,
            isHeResponse: isDiscHe,
            matchScore: parsed.confidenceScore,
            reasoning: parsed.reasoning,
          });
        }
      }
    } catch (err) {
      logger.warn('[Social Radar] Gemini match evaluation error:', err.message);
    }

    if (matchedResults.length >= 3) break;
  }

  return matchedResults;
}

/**
 * Generate Tailored, Bespoke Expert Response with Gemini AI
 * Addresses the exact question/nuance of the discussion without boilerplate templates.
 */
async function generateExpertCommunityResponse(discussion, article, isHe = false) {
  const resourceUrl = resolveCandidateUrl(article, isHe || article.isHe === true);
  const resourceKind = article.isTool
    ? (isHe ? 'מחשבון/כלי הנדסי חינמי (ללא הרשמה)' : 'free zero-login interactive engineering calculator/tool')
    : article.isComparison
      ? (isHe ? 'השוואת מפרט ובנצ׳מרקים מלאה זה לצד זה' : 'side-by-side specification & benchmark breakdown')
      : (isHe ? 'ניתוח טכני מעמיק' : 'full technical dispatch & benchmark breakdown');

  try {
    const loaded = await loadGeminiSDK();
    const { GoogleGenAI } = getGeminiSDK();
    if (loaded && GoogleGenAI) {
      const genAI = createGeminiClient();
      const prompt = `You are a distinguished, hands-on senior software engineer answering an authentic technical discussion on ${discussion.platform}.

Discussion Title: "${discussion.title}"
Discussion Context / OP Question: "${String(discussion.text || '').slice(0, 600)}"

Relevant Resource on TrendingTech Daily (${resourceKind}):
Title: "${article.title}"
Key Details / Data: "${article.excerpt || article.description || article.content || ''}"
Canonical URL: "${resourceUrl}"

STRICT WRITING GUIDELINES:
1. LANGUAGE: ${isHe ? 'HEBREW (Natural, native Israeli R&D engineer tone)' : 'ENGLISH (Fluent, pragmatic, non-promotional senior engineer tone)'}.
2. VALUE FIRST: Give concrete numbers, formulas, trade-offs, or architectural advice immediately in Paragraph 1 so the comment stands on its own even if nobody clicks the link.
3. FORBIDDEN BOILERPLATE: NEVER start with "Great question", "This is an insightful point", or marketing fluff. Start directly with the technical substance.
4. LENGTH: Exactly 2 concise, high-density paragraphs.
5. NATURAL CITATION: End the 2nd paragraph with a low-key, genuinely helpful pointer to the canonical URL:
   ${article.isTool
     ? (isHe
         ? `(אגב, אם תרצו לבדוק את המספרים המדויקים על המקרה שלכם, העלינו סימולטור חינמי פתוח ללא הרשמה: ${resourceUrl})`
         : `(If you want to plug in your own workload/hardware numbers, there's a free zero-login simulator here: ${resourceUrl})`)
     : (isHe
         ? `(ריכזנו את טבלת המפרט והנתונים המלאים ב-TrendingTech Daily: ${resourceUrl})`
         : `(Full side-by-side numbers and technical breakdown are here if useful: ${resourceUrl})`)}

Output ONLY the final comment text without greetings or markdown code fences.`;

      const result = await genAI.models.generateContent(
        buildGenerateContentRequest(prompt, {
          model: 'gemini-3.8-flash',
          safetySettings: getSafetySettings(),
        })
      );

      const text = (typeof result.text === 'function' ? result.text() : result.text) || '';
      if (text.trim()) return text.trim();
    }
  } catch (err) {
    logger.warn('[Social Radar] Gemini custom response generation error:', err.message);
  }

  if (isHe) {
    return `הצוואר המרכזי כאן תלוי ביחס בין נפח הקונטקסט, יעילות ה-Cache ותקורת הזיכרון או הטוקנים בזמן ריצה.\n\nאפשר לבדוק את המספרים והנתונים המלאים ישירות כאן: ${resourceUrl}`;
  }
  return `The real bottleneck here usually comes down to memory bandwidth, KV-cache footprint, and prompt-cache hit ratio under sustained load.\n\nYou can check the exact side-by-side numbers here: ${resourceUrl}`;
}

/**
 * Dispatch Social Radar Alert to Admin Telegram Channel / Chat
 */
async function sendRadarAlertToTelegram(opportunity, expertResponse, isHeUI = true, targetChannel = DEFAULT_ADMIN_CHAT_ID, botTokenOverride = null) {
  const config = botTokenOverride ? { botToken: botTokenOverride } : await getRadarConfig();
  const botToken = config.botToken || TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    logger.warn('[Social Radar] Missing TELEGRAM_BOT_TOKEN; skipping sendRadarAlertToTelegram.');
    return { success: false, skipped: true, reason: 'Missing TELEGRAM_BOT_TOKEN' };
  }
  const { discussion, matchedArticle, isHeResponse, reasoning } = opportunity;
  const isHeArt = matchedArticle.isHe === true || isHeResponse === true;
  const resourceUrl = resolveCandidateUrl(matchedArticle, isHeArt);
  const resourceBadge = matchedArticle.isTool
    ? (isHeUI ? '🛠️ כלי אינטראקטיבי תואם:' : '🛠️ Matched Interactive Tool:')
    : matchedArticle.isComparison
      ? (isHeUI ? '⚖️ דף השוואה תואם:' : '⚖️ Matched Comparison:')
      : (isHeUI ? '📰 כתבה תואמת באתר:' : '📰 Matched Dispatch:');

  const langTag = isHeResponse ? 'עברית' : 'English';

  const alertText = isHeUI
    ? `🎯 <b>Social Radar — הזדמנות חשיפה אורגנית ממוקדת</b>\n\n` +
      `📍 <b>פלטפורמה:</b> ${discussion.platform} (${langTag})\n` +
      `💬 <b>דיון חם:</b> <i>${discussion.title}</i>\n` +
      `🔥 <b>מעורבות:</b> ${discussion.commentsCount} תגובות · ${discussion.score} נקודות\n` +
      (reasoning ? `🔍 <b>התאמה:</b> ${reasoning}\n\n` : `\n`) +
      `${resourceBadge} <a href="${resourceUrl}">${matchedArticle.title}</a>\n\n` +
      `💡 <b>טיוטת תגובה הנדסית מוכנה להעתקה (${langTag}):</b>\n` +
      `<blockquote>${expertResponse}</blockquote>\n\n` +
      `⚡ לחצו למעבר ישיר לדיון:`
    : `🎯 <b>Social Radar — High-Intent Organic Opportunity</b>\n\n` +
      `📍 <b>Platform:</b> ${discussion.platform}\n` +
      `💬 <b>Discussion:</b> <i>${discussion.title}</i>\n` +
      `🔥 <b>Engagement:</b> ${discussion.commentsCount} comments · ${discussion.score} score\n` +
      (reasoning ? `🔍 <b>Match:</b> ${reasoning}\n\n` : `\n`) +
      `${resourceBadge} <a href="${resourceUrl}">${matchedArticle.title}</a>\n\n` +
      `💡 <b>Bespoke Engineer Reply Draft:</b>\n` +
      `<blockquote>${expertResponse}</blockquote>\n\n` +
      `⚡ Click below to open the discussion:`;

  const replyMarkup = {
    inline_keyboard: [
      [
        { text: isHeResponse ? '🔗 פתח את הדיון המקורי והגב' : '🔗 Open Discussion & Reply', url: discussion.discussionUrl },
      ],
      [
        { text: isHeArt ? '🌐 פתח את הכלי / הדף באתר' : '🌐 View Canonical Page on Site', url: resourceUrl },
      ],
    ],
  };

  const apiBase = `https://api.telegram.org/bot${botToken}`;
  const res = await fetch(`${apiBase}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: targetChannel,
      text: alertText,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: replyMarkup,
    }),
    timeout: 15000,
  });

  const data = await res.json();
  if (data.ok && discussion.id) {
    const safeDocId = String(discussion.id).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    db.collection('social_radar_alerts')
      .doc(safeDocId)
      .set({
        discussionId: discussion.id,
        platform: discussion.platform,
        discussionTitle: discussion.title,
        discussionUrl: discussion.discussionUrl,
        resourceUrl,
        resourceTitle: matchedArticle.title,
        isTool: !!matchedArticle.isTool,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      })
      .catch(() => {});
  }
  return { success: data.ok, messageId: data.result?.message_id };
}

/**
 * Full Pipeline Execution
 */
async function runSocialRadarPipeline(forceLanguage = null, customChannel = null) {
  const config = await getRadarConfig();
  const targetChannel = customChannel || config.adminChatId || DEFAULT_ADMIN_CHAT_ID;
  logger.info(`[Social Radar] Starting discussion scan pipeline targeting ${targetChannel}...`);

  const discussions = await fetchTrendingDiscussions();
  logger.info(`[Social Radar] Fetched ${discussions.length} fresh active discussions`);

  const matches = await findDiscussionMatches(discussions, forceLanguage);
  logger.info(`[Social Radar] Found ${matches.length} high-confidence semantic matches`);

  const alertsSent = [];

  for (const match of matches) {
    const isHeResp = match.isHeResponse || false;
    const expertResponse = await generateExpertCommunityResponse(match.discussion, match.matchedArticle, isHeResp);
    const alertRes = await sendRadarAlertToTelegram(match, expertResponse, true, targetChannel, config.botToken);
    alertsSent.push({
      discussionTitle: match.discussion.title,
      articleTitle: match.matchedArticle.title,
      resourceUrl: resolveCandidateUrl(match.matchedArticle, isHeResp),
      isTool: !!match.matchedArticle.isTool,
      platform: match.discussion.platform,
      isHeResponse: isHeResp,
      matchScore: match.matchScore,
      reasoning: match.reasoning,
      success: alertRes.success,
    });
  }

  return {
    discussionsFound: discussions.length,
    matchesCount: matches.length,
    alertsSent,
  };
}

module.exports = {
  fetchTrendingDiscussions,
  findDiscussionMatches,
  generateExpertCommunityResponse,
  sendRadarAlertToTelegram,
  runSocialRadarPipeline,
  resolveCandidateUrl,
};
