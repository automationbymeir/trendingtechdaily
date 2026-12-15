/**
 * telegramPublisher.js
 * ---------------------------------------------------------------------------
 * Real-Time Automated Telegram Publishing & Engagement Pipeline for TrendingTech Daily
 *
 * Posts newly published articles in real-time to:
 * - Hebrew Channel (@TrendingTechDaily_HE or configured channel)
 * - English Channel (@TrendingTechDaily_EN or configured channel)
 *
 * Features:
 * - High-res photo upload with rich HTML caption
 * - Category-aware emojis and hashtags
 * - Interactive multi-action buttons (Read Article + One-Tap Share to Telegram)
 * - Automated Gemini-powered Interactive Polls (sendPoll) to maximize community engagement
 * - Deduplication guard (telegramPosted flag in Firestore)
 * - Daily Intelligence Digest compiler
 * - Fallback to sendMessage if image upload fails
 * - Manual test endpoint (onCall & HTTP with admin key)
 */

const fetch = require('node-fetch');
const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { logger, db } = require('./config');
const { loadGeminiSDK, createGeminiClient, getSafetySettings, getGeminiSDK, buildGenerateContentRequest } = require('./utils');
const { resolveEditorialArticleImage } = require('./services/editorialImageService');
const { submitArticleToIndexNow, buildCanonicalArticleUrl } = require('./services/indexNowService');
const admin = require('firebase-admin');

const TELEGRAM_BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const BOT_USER_AGENT = 'TrendingTechDaily-Bot/1.0 (+https://www.trendingtechdaily.com/about)';

const DEFAULT_HEBREW_CHANNEL = process.env.TELEGRAM_HEBREW_CHANNEL || '-1003974217518';
const DEFAULT_ENGLISH_CHANNEL = process.env.TELEGRAM_ENGLISH_CHANNEL || '-1004492428380';
const DEFAULT_ADMIN_CHAT_ID = process.env.TELEGRAM_ADMIN_CHAT_ID || '1041616345';
const SITE_BASE_URL = 'https://www.trendingtechdaily.com';
const VIDEO_THROTTLE_MS = 4 * 60 * 60 * 1000; // 4 hours cadence shield to prevent AWS Lambda rate limit

function truncateWords(str, maxWords = 10) {
  const words = String(str || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return words.slice(0, maxWords).join(' ') + '…';
}

function buildAnalystTakeaway(quote, isHe = false) {
  const q = String(quote || '').trim();
  if (!q) return null;
  return {
    author: isHe ? 'דסק האנליסטים של TrendingTech' : 'TrendingTech Analyst Desk',
    role: isHe ? 'ניתוח השלכות לתעשייה' : 'Industry Impact Assessment',
    quote: q,
  };
}

/**
 * Fetch dynamic Telegram config from Firestore settings/telegram if exists
 */
async function getTelegramConfig() {
  try {
    const snap = await db.doc('settings/telegram').get();
    if (snap.exists) {
      const data = snap.data() || {};
      return {
        enabled: data.enabled !== false,
        enablePolls: data.enablePolls !== false,
        hebrewChannel: data.hebrewChannel || DEFAULT_HEBREW_CHANNEL,
        englishChannel: data.englishChannel || DEFAULT_ENGLISH_CHANNEL,
        botToken: data.botToken || TELEGRAM_BOT_TOKEN,
      };
    }
  } catch (err) {
    logger.warn('Error reading settings/telegram:', err.message);
  }
  return {
    enabled: true,
    enablePolls: true,
    hebrewChannel: DEFAULT_HEBREW_CHANNEL,
    englishChannel: DEFAULT_ENGLISH_CHANNEL,
    botToken: TELEGRAM_BOT_TOKEN,
  };
}

/**
 * Format category emoji and hashtags
 */
function getCategoryMeta(category, isHe) {
  const cat = String(category || '').toLowerCase();
  if (cat.includes('iran') || cat.includes('איראן') || cat.includes('warfare') || cat.includes('defense') || cat.includes('לוחמ')) {
    return { emoji: '🚨', tags: isHe ? '#סייבר #איראן #מלחמת_סייבר #מודיעין #טכנולוגיה' : '#CyberWarfare #Iran #DefenseTech #Intelligence #Tech' };
  }
  if (cat.includes('ai') || cat.includes('בינה')) {
    return { emoji: '🤖', tags: isHe ? '#בינה_מלאכותית #AI #טק' : '#AI #ArtificialIntelligence #Tech' };
  }
  if (cat.includes('dev') || cat.includes('פיתוח') || cat.includes('code') || cat.includes('קוד')) {
    return { emoji: '💻', tags: isHe ? '#פיתוח #תוכנה #קוד_פתוח' : '#Dev #Coding #SoftwareEngineering' };
  }
  if (cat.includes('chip') || cat.includes('שבב') || cat.includes('computing') || cat.includes('חומרה')) {
    return { emoji: '⚡', tags: isHe ? '#שבבים #חומרה #סמיקונדקטור' : '#Hardware #Silicon #Chips' };
  }
  if (cat.includes('market') || cat.includes('שוק') || cat.includes('הון') || cat.includes('stocks') || cat.includes('מניות')) {
    return { emoji: '📈', tags: isHe ? '#שוק_ההון #מניות #וול_סטריט' : '#Markets #Stocks #WallStreet' };
  }
  if (cat.includes('security') || cat.includes('סייבר') || cat.includes('cyber')) {
    return { emoji: '🛡️', tags: isHe ? '#סייבר #אבטחת_מידע #סייבר_ישראל' : '#Cybersecurity #Infosec #Security' };
  }
  if (cat.includes('agent') || cat.includes('סוכנ')) {
    return { emoji: '🧠', tags: isHe ? '#סוכנים_אוטונומיים #AI_Agents' : '#AutonomousAgents #AIAgents' };
  }
  return { emoji: '🔥', tags: isHe ? '#חדשות_טכנולוגיה #TrendingTech' : '#TechNews #TrendingTech' };
}

/**
 * Strip HTML tags from text
 */
function cleanText(text) {
  return String(text || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

/**
 * Escape special HTML characters for Telegram HTML mode
 */
function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Format article into rich, high-engagement Telegram caption with hooks
 */
function formatTelegramCaption(article, isHe) {
  const { emoji, tags } = getCategoryMeta(article.category, isHe);
  const title = escapeHtml(cleanText(article.title));
  
  let rawExcerpt = cleanText(article.excerpt || article.summary || article.description || '');
  if (!rawExcerpt && article.content) {
    rawExcerpt = cleanText(article.content).slice(0, 220) + '...';
  }
  if (rawExcerpt.length > 280) {
    rawExcerpt = rawExcerpt.slice(0, 277) + '...';
  }
  const excerpt = escapeHtml(rawExcerpt);

  const author = escapeHtml(article.author || (isHe ? 'מערכת TrendingTech Daily' : 'TrendingTech Daily'));
  const readingTime = article.readingTimeMinutes || 3;

  const isCyberOrIran = (article.category || '').toLowerCase().includes('iran') || 
                        (article.category || '').toLowerCase().includes('warfare') ||
                        (article.title || '').includes('איראן') ||
                        (article.title || '').toLowerCase().includes('cyber');

  const hookPrefix = isCyberOrIran 
    ? (isHe ? '🚨 <b>מבזק סייבר וביטחון טכנולוגי</b>' : '🚨 <b>Cyber & Defense Tech Alert</b>') 
    : '';

  if (isHe) {
    const header = hookPrefix ? `${hookPrefix}\n\n${emoji} <b>${title}</b>` : `${emoji} <b>${title}</b>`;
    return `${header}\n\n${excerpt}\n\n✍️ <i>מאת: ${author} · ⏱️ ${readingTime} דק' קריאה</i>\n\n${tags}\n📢 @TrendingTechDaily_HE`;
  } else {
    const header = hookPrefix ? `${hookPrefix}\n\n${emoji} <b>${title}</b>` : `${emoji} <b>${title}</b>`;
    return `${header}\n\n${excerpt}\n\n✍️ <i>By ${author} · ⏱️ ${readingTime} min read</i>\n\n${tags}\n📢 @TrendingTechDaily_EN`;
  }
}

/**
 * Determine whether a poll should be attached to this article.
 * Rule: Only once every few articles (minimum 2-article cooldown) AND only when there is a real, interesting debate angle.
 */
async function shouldArticleHavePoll(article, isHe) {
  try {
    const colName = isHe ? 'he_articles' : 'articles';
    const recentPosts = await db.collection(colName)
      .where('telegramPosted', '==', true)
      .orderBy('telegramPostTime', 'desc')
      .limit(3)
      .get();

    let consecutiveRecentPolls = 0;
    let idx = 0;
    recentPosts.forEach(doc => {
      const data = doc.data();
      if (idx < 2 && data.telegramPollId) {
        consecutiveRecentPolls++;
      }
      idx++;
    });

    // If any of the last 2 articles posted had a poll, skip this one to prevent poll fatigue
    if (consecutiveRecentPolls > 0) {
      logger.info(`[Telegram Poll] Skipping poll for article due to recent poll cooldown.`);
      return false;
    }

    // Check if article is explicitly marked as breaking, featured, or lead story
    if (article.breaking === true || article.isFeatured === true || article.isLeadStory === true) {
      return true;
    }

    // Selective probabilistic cadence: roughly 1 in 3 articles
    return Math.random() < 0.40;
  } catch (err) {
    logger.warn('[Telegram Poll] Error in shouldArticleHavePoll check:', err.message);
    return false;
  }
}

/**
 * Generate a bespoke, story-specific Telegram poll using Gemini AI (Zero cookie-cutter templates)
 */
async function generateInteractivePoll(article, isHe) {
  const title = cleanText(article.title || '');
  const excerpt = cleanText(article.excerpt || article.summary || article.content || '');
  const category = cleanText(article.category || '');
  
  try {
    const loaded = await loadGeminiSDK();
    const { GoogleGenAI } = getGeminiSDK();
    if (loaded && GoogleGenAI) {
      const genAI = createGeminiClient();
      const prompt = `You are an expert tech journalist and community engagement editor for TrendingTech Daily.
Your task is to create a dynamic, highly specific single-choice community poll based on this EXACT news story.

Article Title: "${title}"
Category: "${category}"
Summary / Content: "${excerpt.slice(0, 800)}"
Language: ${isHe ? 'HEBREW (Natural, native Israeli tech community tone)' : 'ENGLISH (Fluent, engaging Silicon Valley tech community tone)'}

CRITICAL RULES FOR RELEVANCE & UNIQUENESS:
1. SPECIFIC TO THE STORY: The question must mention the actual technology, company, feature, architectural decision, or market dilemma described in the article.
2. NO GENERIC BOILERPLATE: NEVER use generic, formulaic answers like:
   - "מהלך מהפכני שישנה את השוק" / "Game changer"
   - "משמעותי אבל דורש עוד הוכחות" / "Promising but needs proof"
   - "הייפ מוגזם ללא ערך אמיתי" / "Overhyped"
   - "עוקב בעניין" / "Watching closely"
3. AUTHENTIC TECH OPTIONS: Provide 3 to 4 distinct, concrete, realistic options that represent actual technical, business, or developer stances related to the article.
4. LENGTH CONSTRAINTS: Question max 250 chars. Each option max 80 chars.
5. Return ONLY a valid JSON object in this format:
{
  "question": "Story-specific question",
  "options": ["Specific option 1", "Specific option 2", "Specific option 3", "Specific option 4"]
}`;

      const result = await genAI.models.generateContent(
        buildGenerateContentRequest(prompt, {
          model: 'gemini-3.8-flash',
          safetySettings: getSafetySettings(),
          generationConfig: { responseMimeType: 'application/json' }
        })
      );

      let raw = (typeof result.text === 'function' ? result.text() : result.text) || '';
      raw = raw.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(raw);
      if (parsed.question && Array.isArray(parsed.options) && parsed.options.length >= 2) {
        return {
          question: parsed.question.slice(0, 255),
          options: parsed.options.slice(0, 4).map(o => String(o).slice(0, 85))
        };
      }
    }
  } catch (err) {
    logger.warn('[Telegram Poll] Gemini bespoke poll error:', err.message);
  }

  // Domain-specific smart fallback if AI call fails
  const shortTitle = title.slice(0, 100);
  const catLower = category.toLowerCase();

  if (catLower.includes('chip') || catLower.includes('computing') || catLower.includes('שבב') || catLower.includes('חומרה')) {
    return isHe ? {
      question: `מה עמדתכם לגבי ההשלכות הטכנולוגיות של ${shortTitle}?`,
      options: [
        '⚡ קפיצת ביצועים משמעותית לארכיטקטורה',
        '🔍 ממתינים למבחני ביצועים (Benchmarks) עצמאיים',
        '💰 שיקולי עלות/תועלת ו-TCO יכריעו את האימוץ',
        '🛑 פתרונות הדור הנוכחי מספקים לצרכים הקיימים'
      ]
    } : {
      question: `What is your take on the hardware implications of ${shortTitle}?`,
      options: [
        '⚡ Major architectural performance breakthrough',
        '🔍 Awaiting independent benchmark metrics',
        '💰 Cost-efficiency and TCO will decide adoption',
        '🛑 Current generation hardware remains sufficient'
      ]
    };
  }

  if (catLower.includes('ai') || catLower.includes('בינה') || catLower.includes('agent')) {
    return isHe ? {
      question: `איך המהלך סביב ${shortTitle} ישפיע על סביבת העבודה שלכם?`,
      options: [
        '🤖 בוחנים אינטגרציה מיידית ב-Pipeline',
        '⚖️ אתגרי אבטחה, פרטיות ודיוק עדיין מהווים חסם',
        '📈 יגביר את התחרות מול המודלים המובילים בשוק',
        '💡 נמתין לתוצאות מעשיות מהקהילה'
      ]
    } : {
      question: `How will the development around ${shortTitle} impact your workflow?`,
      options: [
        '🤖 Evaluating immediate pipeline integration',
        '⚖️ Security, privacy and reliability remain key hurdles',
        '📈 Increases competition among frontier models',
        '💡 Waiting for community validation and benchmarks'
      ]
    };
  }

  return isHe ? {
    question: `כיצד אתם מעריכים את ההשפעה של ${shortTitle}?`,
    options: [
      '🚀 מהלך אסטרטגי חיובי לתעשייה',
      '📋 דורש התאמות תשתית ופיתוח בסביבות העבודה',
      '🔍 מוקדם לקבוע - עוקבים אחר היישום בשטח',
      '🛡️ מעורר שאלות לגבי תקינה ורגולציה'
    ]
  } : {
    question: `How do you assess the industry impact of ${shortTitle}?`,
    options: [
      '🚀 Strategic positive shift for the ecosystem',
      '📋 Requires infrastructure and workflow adjustments',
      '🔍 Too early to tell - tracking real-world implementation',
      '🛡️ Raises key governance and standardization questions'
    ]
  };
}

/**
 * Send interactive Telegram poll
 */
async function sendTelegramPoll(channelTarget, pollData, botToken = TELEGRAM_BOT_TOKEN) {
  if (!botToken) {
    logger.warn('[Telegram Poll] Missing TELEGRAM_BOT_TOKEN; skipping sendPoll.');
    return { skipped: true, reason: 'Missing TELEGRAM_BOT_TOKEN' };
  }
  if (!pollData || !pollData.question || !Array.isArray(pollData.options) || pollData.options.length < 2) {
    return { skipped: true, reason: 'No poll data available' };
  }

  const apiBase = `https://api.telegram.org/bot${botToken}`;
  try {
    const payload = {
      chat_id: channelTarget,
      question: pollData.question,
      options: JSON.stringify(pollData.options),
      is_anonymous: true,
      allows_multiple_answers: false
    };

    const res = await fetch(`${apiBase}/sendPoll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      timeout: 15000
    });

    const data = await res.json();
    if (data.ok) {
      logger.info(`[Telegram Poll] Successfully sent poll to ${channelTarget}:`, data.result?.poll?.id);
      return { success: true, pollId: data.result?.poll?.id, messageId: data.result?.message_id };
    } else {
      logger.warn(`[Telegram Poll] sendPoll error (${data.description})`);
      return { success: false, error: data.description };
    }
  } catch (err) {
    logger.warn('[Telegram Poll] sendPoll exception:', err.message);
    return { success: false, error: err.message };
  }
}

async function postToTelegramApi(channelTarget, article, isHe, botToken = TELEGRAM_BOT_TOKEN) {
  if (!botToken) {
    logger.warn('[Telegram] Missing TELEGRAM_BOT_TOKEN; skipping postToTelegramApi.');
    return { success: false, skipped: true, reason: 'Missing TELEGRAM_BOT_TOKEN' };
  }
  const slug = article.slug || article.id;
  const canonicalBuilt = buildCanonicalArticleUrl(article, article.id || slug || '', isHe);
  const articleUrl = article.url || article.externalUrl || canonicalBuilt || (isHe
    ? `${SITE_BASE_URL}/he/ai/${encodeURIComponent(slug)}`
    : `${SITE_BASE_URL}/ai/${encodeURIComponent(slug)}`);

  const caption = formatTelegramCaption(article, isHe);
  const readBtnText = isHe ? '🌐 לקריאת הכתבה המלאה' : '🌐 Read Full Article';
  const shareBtnText = isHe ? '🚀 שתף מבזק' : '🚀 Share Dispatch';
  const shareText = isHe ? `⚡ חדשות טכנולוגיה: ${cleanText(article.title)}` : `⚡ Breaking Tech: ${cleanText(article.title)}`;
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(articleUrl)}&text=${encodeURIComponent(shareText)}`;

  const replyMarkup = {
    inline_keyboard: [
      [
        { text: readBtnText, url: articleUrl }
      ],
      [
        { text: shareBtnText, url: shareUrl }
      ]
    ]
  };

  // Guarantee an authentic, high-resolution editorial photo (never undefined/null)
  let imageUrl = article.featuredImage || article.imageUrl;
  if (imageUrl && typeof imageUrl === 'object') {
    imageUrl = imageUrl.imageUrl || imageUrl.url || null;
  }
  if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.startsWith('http')) {
    try {
      const resolved = await resolveEditorialArticleImage({
        topic: article.title || 'Technology',
        category: article.category || 'ai',
        imagePrompt: article.title
      });
      imageUrl = (typeof resolved === 'object' ? resolved.imageUrl : resolved);
    } catch (e) {
      imageUrl = 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1400&auto=format&fit=crop&q=85';
    }
  }

  const apiBase = `https://api.telegram.org/bot${botToken}`;

  // 1. Primary Photo Send
  try {
    const photoPayload = {
      chat_id: channelTarget,
      photo: imageUrl,
      caption: caption,
      parse_mode: 'HTML',
      reply_markup: replyMarkup
    };

    const res = await fetch(`${apiBase}/sendPhoto`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(photoPayload),
      timeout: 15000
    });

    const data = await res.json();
    if (data.ok) {
      logger.info(`[Telegram] Successfully sent photo post to ${channelTarget}:`, data.result?.message_id);
      return { success: true, messageId: data.result?.message_id, type: 'photo' };
    } else {
      logger.warn(`[Telegram] sendPhoto error (${data.description}), retrying with guaranteed fresh pool photo...`);
    }
  } catch (err) {
    logger.warn('[Telegram] sendPhoto failed with exception, retrying with guaranteed fresh pool photo:', err.message);
  }

  // 2. Retry with Guaranteed Curated Pool Photo (Ensure every post ALWAYS has a photo)
  try {
    const fallbackObj = await resolveEditorialArticleImage({
      topic: `${article.title || 'tech'} backup ${Date.now()}`,
      category: article.category || 'ai'
    });
    const fallbackUrl = (typeof fallbackObj === 'object' ? fallbackObj.imageUrl : fallbackObj) || 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1400&auto=format&fit=crop&q=85';

    const retryPayload = {
      chat_id: channelTarget,
      photo: fallbackUrl,
      caption: caption,
      parse_mode: 'HTML',
      reply_markup: replyMarkup
    };

    const retryRes = await fetch(`${apiBase}/sendPhoto`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(retryPayload),
      timeout: 15000
    });

    const retryData = await retryRes.json();
    if (retryData.ok) {
      logger.info(`[Telegram] Successfully sent photo post with fresh fallback photo to ${channelTarget}:`, retryData.result?.message_id);
      return { success: true, messageId: retryData.result?.message_id, type: 'photo' };
    }
  } catch (retryErr) {
    logger.error('[Telegram] Secondary photo send also failed:', retryErr.message);
  }

  throw new Error('Telegram photo send failed');
}

/**
 * Master dispatcher for publishing an article and poll to Telegram
 */
async function publishArticleToTelegram(docRef, articleData, isHe, channelOverride = null) {
  if (!articleData) return { skipped: true, reason: 'No article data' };

  // Only published articles
  if (articleData.published !== true) {
    return { skipped: true, reason: 'Article not published' };
  }

  // Fast pre-check before config/transaction
  if (!channelOverride && (articleData.telegramPosted === true || articleData.telegramClaimed === true)) {
    return { skipped: true, reason: 'Already posted or claimed for Telegram' };
  }

  const config = await getTelegramConfig();
  if (!config.enabled) {
    return { skipped: true, reason: 'Telegram publishing disabled in config' };
  }
  if (!config.botToken) {
    logger.warn('[Telegram] Missing TELEGRAM_BOT_TOKEN; skipping publishArticleToTelegram.');
    return { skipped: true, reason: 'Missing TELEGRAM_BOT_TOKEN' };
  }

  const titleKey = cleanText(articleData.title || '').toLowerCase().replace(/[^\w\u0590-\u05FF]/g, '').slice(0, 45);
  const lockRef = docRef && docRef.id ? db.collection('telegram_dispatches').doc(`article-${docRef.id}`) : null;
  const titleRef = titleKey ? db.collection('telegram_dispatches').doc(`title-${titleKey}`) : null;

  // Atomic Firestore transaction lock so concurrent triggers (hourly + onDocumentWritten + video status updates)
  // can NEVER double-send the same article or poll.
  if (!channelOverride && docRef && lockRef) {
    let skipReason = null;
    await db.runTransaction(async (tx) => {
      const reads = [tx.get(docRef), tx.get(lockRef)];
      if (titleRef) reads.push(tx.get(titleRef));
      const [freshDoc, lockDoc, titleDoc] = await Promise.all(reads);

      const freshData = freshDoc.exists ? (freshDoc.data() || {}) : {};
      if (freshData.telegramPosted === true || freshData.telegramClaimed === true || lockDoc.exists) {
        skipReason = 'Already posted or claimed by concurrent worker';
        return;
      }
      if (titleDoc && titleDoc.exists) {
        skipReason = 'Duplicate article title already posted';
        return;
      }

      const nowTs = admin.firestore.FieldValue.serverTimestamp();
      if (freshDoc.exists) {
        tx.update(docRef, {
          telegramClaimed: true,
          telegramClaimedAt: nowTs,
        });
      }
      tx.set(lockRef, {
        type: 'article-lock',
        articleId: docRef.id,
        title: articleData.title || '',
        slug: articleData.slug || docRef.id,
        isHebrew: !!isHe,
        status: 'sending',
        claimedAt: nowTs,
      });
      if (titleRef) {
        tx.set(titleRef, {
          type: 'article-broadcast',
          articleId: docRef.id,
          title: articleData.title || '',
          slug: articleData.slug || docRef.id,
          isHebrew: !!isHe,
          status: 'sending',
          dispatchedAt: nowTs,
        });
      }
    });

    if (skipReason) {
      logger.info(`[Telegram Deduplication] Skipping ${docRef.id}: ${skipReason}`);
      return { skipped: true, reason: skipReason };
    }
  }

  const targetChannel = channelOverride || (isHe ? config.hebrewChannel : config.englishChannel);

  try {
    const result = await postToTelegramApi(targetChannel, { id: docRef.id, ...articleData }, isHe, config.botToken);

    // Optional selective interactive poll generation (once every few articles, bespoke content)
    let pollResult = null;
    if (config.enablePolls) {
      try {
        const eligibleForPoll = await shouldArticleHavePoll(articleData, isHe);
        if (eligibleForPoll) {
          const pollData = await generateInteractivePoll(articleData, isHe);
          if (pollData && pollData.question && Array.isArray(pollData.options) && pollData.options.length >= 2) {
            pollResult = await sendTelegramPoll(targetChannel, pollData, config.botToken);
          }
        }
      } catch (pollErr) {
        logger.warn('[Telegram] Non-critical poll failure:', pollErr.message);
      }
    }

    const doneTs = admin.firestore.FieldValue.serverTimestamp();
    if (docRef) {
      await docRef.update({
        telegramPosted: true,
        telegramClaimed: true,
        telegramPostTime: doneTs,
        telegramChannel: targetChannel,
        telegramMessageId: result.messageId || null,
        telegramPollId: pollResult?.pollId || null,
        telegramPollMessageId: pollResult?.messageId || null,
      });
    }

    if (!channelOverride && lockRef) {
      await lockRef.set({
        type: 'article-lock',
        articleId: docRef.id,
        title: articleData.title || '',
        slug: articleData.slug || docRef.id,
        channel: targetChannel,
        messageId: result.messageId || null,
        pollId: pollResult?.pollId || null,
        pollMessageId: pollResult?.messageId || null,
        isHebrew: !!isHe,
        status: 'sent',
        dispatchedAt: doneTs,
      }, { merge: true });
    }

    if (!channelOverride && titleRef) {
      await titleRef.set({
        type: 'article-broadcast',
        articleId: docRef.id,
        title: articleData.title,
        slug: articleData.slug || docRef.id,
        channel: targetChannel,
        messageId: result.messageId || null,
        pollId: pollResult?.pollId || null,
        pollMessageId: pollResult?.messageId || null,
        isHebrew: !!isHe,
        status: 'sent',
        dispatchedAt: doneTs,
      }, { merge: true });
    }

    // Notify Bing / ChatGPT Search / IndexNow engines immediately (non-blocking)
    await submitArticleToIndexNow(articleData, docRef.id, isHe);

    return { success: true, channel: targetChannel, messageId: result.messageId, pollId: pollResult?.pollId };
  } catch (err) {
    logger.error(`[Telegram] Failed to post article ${docRef.id} to ${targetChannel}:`, err);
    if (!channelOverride && docRef) {
      await docRef.update({ telegramClaimed: false }).catch(() => {});
      if (lockRef) await lockRef.delete().catch(() => {});
      if (titleRef) await titleRef.delete().catch(() => {});
    }
    return { success: false, error: err.message };
  }
}

/**
 * Compile and broadcast Morning Intelligence Briefing to Telegram (08:00 Israel time)
 */
async function publishMorningDigest(isHe = true, channelOverride = null) {
  const config = await getTelegramConfig();
  if (!config.enabled) return { skipped: true };
  if (!config.botToken) {
    logger.warn('[Telegram] Missing TELEGRAM_BOT_TOKEN; skipping publishMorningDigest.');
    return { skipped: true, reason: 'Missing TELEGRAM_BOT_TOKEN' };
  }

  const colName = isHe ? 'he_articles' : 'articles';
  const targetChannel = channelOverride || (isHe ? config.hebrewChannel : config.englishChannel);
  const snap = await db.collection(colName)
    .where('published', '==', true)
    .orderBy('createdAt', 'desc')
    .limit(4)
    .get();

  if (snap.empty) return { skipped: true, reason: 'No articles found' };

  const articles = [];
  snap.forEach(doc => articles.push({ id: doc.id, ...doc.data() }));

  const now = new Date();
  const dateFormatted = now.toLocaleDateString(isHe ? 'he-IL' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  let digestText = isHe 
    ? `☀️ <b>כותרות הבוקר — TrendingTech Daily</b>\n📅 <i>${dateFormatted}</i>\n\nבוקר טוב! ריכזנו עבורכם את 4 הכותרות הטכנולוגיות, הסייבר ונעילת השווקים של הבוקר:\n\n`
    : `☀️ <b>Morning Intelligence Briefing — TrendingTech Daily</b>\n📅 <i>${dateFormatted}</i>\n\nGood morning! Top technology, AI, and cybersecurity developments to start your day:\n\n`;

  articles.forEach((art, idx) => {
    const numEmoji = ['1️⃣', '2️⃣', '3️⃣', '4️⃣'][idx] || '🔹';
    const slug = art.slug || art.id;
    const artUrl = buildCanonicalArticleUrl(art, art.id || slug, isHe) || (isHe
      ? `${SITE_BASE_URL}/he/ai/${encodeURIComponent(slug)}`
      : `${SITE_BASE_URL}/ai/${encodeURIComponent(slug)}`);
    
    digestText += `${numEmoji} <a href="${artUrl}"><b>${escapeHtml(art.title)}</b></a>\n${escapeHtml(cleanText(art.excerpt || '').slice(0, 105))}...\n\n`;
  });

  digestText += isHe 
    ? `🌐 לכל הכתבות והניתוחים בזמן אמת: <a href="${SITE_BASE_URL}/he/">TrendingTech Daily</a>\n📢 שתפו את הערוץ: @TrendingTechDaily_HE`
    : `🌐 Real-time technology intelligence: <a href="${SITE_BASE_URL}">TrendingTech Daily</a>\n📢 Share our channel: @TrendingTechDaily_EN`;

  const apiBase = `https://api.telegram.org/bot${config.botToken}`;
  const res = await fetch(`${apiBase}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: targetChannel,
      text: digestText,
      parse_mode: 'HTML',
      disable_web_page_preview: false,
      reply_markup: {
        inline_keyboard: [
          [{ text: isHe ? '🚀 פתח מגזין מלא' : '🚀 Open Full Magazine', url: isHe ? `${SITE_BASE_URL}/he/` : SITE_BASE_URL }]
        ]
      }
    }),
    timeout: 15000
  });

  const data = await res.json();
  const messageId = data.result?.message_id || null;

  if (data.ok) {
    try {
      await db.collection('telegram_dispatches').add({
        type: 'morning-digest',
        title: isHe ? '☀️ כותרות הבוקר — TrendingTech Daily' : '☀️ Morning Intelligence Briefing',
        channel: targetChannel,
        messageId: messageId,
        isHebrew: isHe,
        articlesCount: articles.length,
        dispatchedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    } catch (logErr) {
      logger.warn('[Telegram Dispatch Log] Error logging morning digest:', logErr.message);
    }
  }

  return { success: data.ok, messageId };
}

/**
 * Compile and broadcast Daily Evening Intelligence Digest to Telegram (20:00 Israel time)
 */
async function publishDailyDigest(isHe = true, channelOverride = null) {
  const config = await getTelegramConfig();
  if (!config.enabled) return { skipped: true };
  if (!config.botToken) {
    logger.warn('[Telegram] Missing TELEGRAM_BOT_TOKEN; skipping publishDailyDigest.');
    return { skipped: true, reason: 'Missing TELEGRAM_BOT_TOKEN' };
  }

  const colName = isHe ? 'he_articles' : 'articles';
  const targetChannel = channelOverride || (isHe ? config.hebrewChannel : config.englishChannel);
  const snap = await db.collection(colName)
    .where('published', '==', true)
    .orderBy('createdAt', 'desc')
    .limit(4)
    .get();

  if (snap.empty) return { skipped: true, reason: 'No articles found' };

  const articles = [];
  snap.forEach(doc => articles.push({ id: doc.id, ...doc.data() }));

  const now = new Date();
  const dateFormatted = now.toLocaleDateString(isHe ? 'he-IL' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  let digestText = isHe 
    ? `🌙 <b>מבזק ערב יומי — TrendingTech Daily</b>\n📅 <i>${dateFormatted}</i>\n\nערב טוב! ריכזנו עבורכם את 4 הידיעות הטכנולוגיות והסייבר המרכזיות של היום:\n\n`
    : `🌙 <b>Evening Intelligence Digest — TrendingTech Daily</b>\n📅 <i>${dateFormatted}</i>\n\nGood evening! Top tech developments and research breakdowns from today:\n\n`;

  articles.forEach((art, idx) => {
    const numEmoji = ['1️⃣', '2️⃣', '3️⃣', '4️⃣'][idx] || '🔹';
    const slug = art.slug || art.id;
    const artUrl = buildCanonicalArticleUrl(art, art.id || slug, isHe) || (isHe
      ? `${SITE_BASE_URL}/he/ai/${encodeURIComponent(slug)}`
      : `${SITE_BASE_URL}/ai/${encodeURIComponent(slug)}`);
    
    digestText += `${numEmoji} <a href="${artUrl}"><b>${escapeHtml(art.title)}</b></a>\n${escapeHtml(cleanText(art.excerpt || '').slice(0, 105))}...\n\n`;
  });

  digestText += isHe 
    ? `🌐 לכל הכתבות והניתוחים: <a href="${SITE_BASE_URL}/he/">TrendingTech Daily</a>\n📢 שתפו את הערוץ: @TrendingTechDaily_HE`
    : `🌐 Explore all research dispatches: <a href="${SITE_BASE_URL}">TrendingTech Daily</a>\n📢 Share our channel: @TrendingTechDaily_EN`;

  const apiBase = `https://api.telegram.org/bot${config.botToken}`;
  const res = await fetch(`${apiBase}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: targetChannel,
      text: digestText,
      parse_mode: 'HTML',
      disable_web_page_preview: false,
      reply_markup: {
        inline_keyboard: [
          [{ text: isHe ? '🚀 פתח מגזין מלא' : '🚀 Open Full Magazine', url: isHe ? `${SITE_BASE_URL}/he/` : SITE_BASE_URL }]
        ]
      }
    }),
    timeout: 15000
  });

  const data = await res.json();
  const messageId = data.result?.message_id || null;

  if (data.ok) {
    try {
      await db.collection('telegram_dispatches').add({
        type: 'evening-digest',
        title: isHe ? '🌙 מבזק ערב יומי — TrendingTech Daily' : '🌙 Evening Intelligence Digest',
        channel: targetChannel,
        messageId: messageId,
        isHebrew: isHe,
        articlesCount: articles.length,
        dispatchedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    } catch (logErr) {
      logger.warn('[Telegram Dispatch Log] Error logging evening digest:', logErr.message);
    }
  }

  return { success: data.ok, messageId };
}

/**
 * Fetch public meta description and title from article URL using transparent bot User-Agent.
 * Never scrapes og:image/twitter:image/image_src or body <p> paragraphs.
 */
async function fetchPageDetails(url) {
  if (!url || !url.startsWith('http')) {
    return { summary: '', videoUrl: '', publisherTitle: '' };
  }
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': BOT_USER_AGENT
      },
      timeout: 5000
    });
    if (!res.ok) return { summary: '', videoUrl: '', publisherTitle: '' };
    const html = await res.text();

    // 1. Extract meta description only (no og:image or body paragraph scraping)
    let summary = '';
    const ogDesc = html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
                   html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:description["']/i) ||
                   html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
                   html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
    if (ogDesc && ogDesc[1]) {
      summary = cleanText(ogDesc[1]).slice(0, 600);
    }

    // 2. Extract title
    let publisherTitle = '';
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) ||
                       html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
    if (titleMatch && titleMatch[1]) {
      publisherTitle = cleanText(titleMatch[1]);
    }

    // 3. Extract video link if present
    let videoUrl = '';
    const ytMatch = html.match(/(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
    if (ytMatch) {
      videoUrl = `https://www.youtube.com/watch?v=${ytMatch[1]}`;
    }

    return { summary, videoUrl, publisherTitle };
  } catch (err) {
    logger.warn('[Page Details] fetch error for ' + url + ':', err.message);
    return { summary: '', videoUrl: '', publisherTitle: '' };
  }
}

/**
 * Live HTTP URL Validator: Verifies that a target URL is live and returns 200 OK (rejects 404s and dead domains)
 */
async function validateAndSanitizeUrl(url) {
  if (!url || typeof url !== 'string' || !url.startsWith('http')) return null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, {
      method: 'HEAD',
      headers: {
        'User-Agent': BOT_USER_AGENT
      },
      signal: controller.signal
    });
    clearTimeout(timeout);
    if (res.ok && res.status < 400) {
      return url;
    }
  } catch (err) {}
  return null;
}

/**
 * Invokes Gemini with graceful multi-model fallback (gemini-3.8-flash -> gemini-3.5-flash)
 */
async function callGeminiPrompt(genAI, prompt) {
  const models = ['gemini-3.8-flash', 'gemini-3.5-flash'];
  let lastErr = null;
  for (const model of models) {
    try {
      const result = await genAI.models.generateContent(
        buildGenerateContentRequest(prompt, {
          model,
          safetySettings: getSafetySettings()
        })
      );
      const raw = (typeof result.text === 'function' ? result.text() : result.text) || '';
      if (raw) return raw;
    } catch (err) {
      lastErr = err;
      logger.warn(`Model ${model} attempt notice: ${err.message}`);
    }
  }
  throw lastErr || new Error('All Gemini models failed');
}

/**
 * Generates and saves a complete, high-quality, full-length article directly to Firestore (he_articles or articles)
 */
async function generateAndSaveFullArticle(topicInfo, isHe = true) {
  const sdkLoaded = await loadGeminiSDK();
  const { GoogleGenAI } = getGeminiSDK();
  if (!sdkLoaded || !GoogleGenAI) {
    throw new Error('Gemini SDK unavailable');
  }

  const genAI = createGeminiClient();

  const rawTitle = typeof topicInfo === 'string' ? topicInfo : (topicInfo.title || '');
  let rawText = typeof topicInfo === 'object' ? (topicInfo.text || topicInfo.description || '') : '';
  const rawUrl = typeof topicInfo === 'object' ? (topicInfo.url || '') : '';

  let pageDetails = { summary: '', videoUrl: '', publisherTitle: '' };
  if (rawUrl) {
    pageDetails = await fetchPageDetails(rawUrl);
    if (!rawText && pageDetails.summary) {
      rawText = pageDetails.summary;
    }
  }

  let prompt = '';
  if (isHe) {
    prompt = `אתה כתב ועורך טכנולוגי בכיר במגזין הטכנולוגיה והסייבר TrendingTech Daily (בעברית).
עליך לכתוב תקציר חדשותי וניתוח הקשר טכנולוגי מקורי ועצמאי לחלוטין שיתפרסם באתר בעברית.
נושא הידיעה / כותרת מקור: "${rawTitle}"
רקע / תקציר מטא-דאטה: "${rawText.slice(0, 900)}" כתובת מקור: ${rawUrl}

דרישות קריטיות:
1. כותרת (title): כותרת עיתונאית חדה, מקורית ומדויקת בעברית (עד 75 תווים — אל תעתיק כותרת מקור מילה במילה).
2. סלאג (slug): סלאג באנגלית באותיות קטנות עם מקפים בלבד.
3. תקציר (excerpt): תקציר אינפורמטיבי וממצה בן 2-3 משפטים (130-220 תווים).
4. גוף הכתבה (content): דיווח עובדתי וניתוח הקשר טכנולוגי במבנה עצמאי בתגיות <p> ו-<h3> (220-450 מילים). אם קיים מקור (${rawUrl || 'ללא'}), ציין בשקיפות בפסקת הפתיחה את שם המו"ל המדווח ("לפי דיווח ב-..."). שלב קישורים מקצועיים בתגיות <a href="..." target="_blank" rel="noopener noreferrer">...</a>.
5. קטגוריה (category): בדיוק אחת מתוך: ai, dev, cyber-warfare, chips, computing, markets.
6. תגיות (tags): מערך של 4-6 תגיות בעברית.
7. מחבר (author): שם הדסק המתאים (למשל: "דסק סייבר וביטחון", "דסק תוכנה וקוד פתוח", "דסק בינה מלאכותית").
8. מילות חיפוש לתמונה (imagePrompt): 3-5 מילים באנגלית מדויקות לחיפוש צילום ב-Unsplash.
9. ניתוח אנליסטים (analystTakeaway): אובייקט הערכת השפעה מקורי של מערכת TrendingTech בלבד — חל איסור מוחלט להמציא או לייחס ציטוטים לאנשים אמיתיים או בכירים בתעשייה!
   {"author": "דסק האנליסטים של TrendingTech", "role": "ניתוח השלכות לתעשייה", "quote": "2 משפטים חדים המנתחים את ההשלכה הטכנית והעסקית"}
10. מקורות וסימוכין (sources): מערך של 1-3 מקורות ישירים עם כותרת תמציתית (עד 10 מילים בלבד):
   [{"title": "הודעת שחרור רשמית", "url": "${rawUrl || 'https://github.com'}", "publisher": "מקור רשמי"}]

החזר אך ורק אובייקט JSON תקין במבנה הבא:
{
  "title": "כותרת הכתבה",
  "slug": "english-slug",
  "excerpt": "תקציר איכותי ומפורט",
  "content": "<p>פסקה ראשונה...</p><p>פסקה שנייה...</p>",
  "category": "dev",
  "tags": ["תגית1", "תגית2"],
  "author": "דסק תוכנה וקוד פתוח",
  "imagePrompt": "audio studio mixing console software",
  "sources": [{"title": "Official Announcement", "url": "https://...", "publisher": "Official"}],
  "analystTakeaway": {"author": "דסק האנליסטים של TrendingTech", "role": "ניתוח השלכות לתעשייה", "quote": "ניתוח בן שני משפטים..."},
  "readingTimeMinutes": 3
}`;
  } else {
    prompt = `You are a senior technology and cybersecurity editor at TrendingTech Daily.
Write an original, independent news brief and technical context analysis to be published on the magazine.
Topic / Source Headline: "${rawTitle}"
Context / Metadata: "${rawText.slice(0, 900)}" Source URL: ${rawUrl}

Requirements:
1. Title: Original, authoritative headline (max 75 chars — never copy source headline verbatim).
2. Slug: Lowercase hyphenated english slug.
3. Excerpt: Informative 2-3 sentence overview (130-220 chars).
4. Content: Original 250-500 word analytical article in HTML with <p> and <h3> tags and inline citations <a href="..." target="_blank" rel="noopener noreferrer">...</a>. If a source URL is provided, transparently credit the reporting publication in the opening paragraph.
5. Category: Exactly one of: ai, dev, cyber-warfare, chips, computing, markets.
6. Tags: Array of 4-6 relevant tags.
7. Author: Editorial desk (e.g., "TrendingTech Cyber Desk", "TrendingTech AI Intelligence").
8. imagePrompt: 3-5 precise english photography keywords for Unsplash matching.
9. analystTakeaway: Original 2-sentence industry impact assessment by the TrendingTech Analyst Desk. NEVER invent or attribute quotes to real named executives or individuals!
10. sources: Array of 1-3 direct deep reference links (each title max 10 words).

Return ONLY a valid JSON object:
{
  "title": "string",
  "slug": "string",
  "excerpt": "string",
  "content": "string",
  "category": "string",
  "tags": ["string"],
  "author": "string",
  "imagePrompt": "string",
  "sources": [{"title": "string (max 10 words)", "url": "string", "publisher": "string"}],
  "analystTakeaway": {"author": "TrendingTech Analyst Desk", "role": "Industry Impact Assessment", "quote": "2-sentence technical/market implication"},
  "readingTimeMinutes": 3
}`;
  }

  let raw = await callGeminiPrompt(genAI, prompt);
  raw = raw.replace(/```json/g, '').replace(/```/g, '').trim();
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Failed to parse JSON from AI article generation');
  const parsed = JSON.parse(match[0]);

  // Licensed Unsplash editorial image resolution with mandatory download tracking & attribution
  let featuredImage = 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1400&auto=format&fit=crop&q=85';
  let imageProvider = 'unsplash';
  let imageCreditName = 'Unsplash Editorial';
  let imageCreditUrl = 'https://unsplash.com/?utm_source=trendingtechdaily&utm_medium=referral';
  try {
    const imgObj = await resolveEditorialArticleImage({
      title: parsed.title,
      topic: parsed.title,
      excerpt: parsed.excerpt || '',
      category: parsed.category,
      tags: Array.isArray(parsed.tags) ? parsed.tags : [],
      imagePrompt: parsed.imagePrompt || parsed.title,
      sourceUrl: rawUrl || ''
    });
    if (imgObj && typeof imgObj === 'object') {
      featuredImage = imgObj.imageUrl || featuredImage;
      imageProvider = imgObj.imageProvider || 'unsplash';
      imageCreditName = imgObj.imageCreditName || imageCreditName;
      imageCreditUrl = imgObj.imageCreditUrl || imageCreditUrl;
    } else if (typeof imgObj === 'string' && imgObj) {
      featuredImage = imgObj;
    }
  } catch (err) {
    logger.warn('Image resolution error:', err.message);
  }

  // 1. Strict Primary Source: Always the real input URL with <=10-word title (EU DSM Art. 15)
  const verifiedSources = [];
  if (rawUrl && rawUrl.startsWith('http')) {
    let domainName = '';
    try {
      domainName = new URL(rawUrl).hostname.replace(/^www\./, '');
    } catch (e) {
      domainName = isHe ? 'מקור רשמי' : 'Official Source';
    }
    verifiedSources.push({
      title: truncateWords(pageDetails.publisherTitle || rawTitle || domainName, 10),
      url: rawUrl,
      publisher: domainName
    });
  }

  // 2. Secondary Sources from AI: MUST pass live HTTP validation (no hallucinated 404 links)
  if (Array.isArray(parsed.sources)) {
    for (const src of parsed.sources) {
      if (!src || !src.url || src.url === rawUrl) continue;
      const validUrl = await validateAndSanitizeUrl(src.url);
      if (validUrl) {
        let pubName = src.publisher;
        try {
          if (!pubName) pubName = new URL(validUrl).hostname.replace(/^www\./, '');
        } catch (e) {
          pubName = isHe ? 'מקור נוסף' : 'Secondary Source';
        }
        verifiedSources.push({
          title: truncateWords(src.title || pubName, 10),
          url: validUrl,
          publisher: pubName
        });
      }
    }
  }

  const analystTakeaway = buildAnalystTakeaway(
    parsed.analystTakeaway && parsed.analystTakeaway.quote ? parsed.analystTakeaway.quote : '',
    isHe
  );

  // Check video throttle to ensure videos render only once every 4 hours max per language
  let shouldGenerateVideo = false;
  try {
    const throttleDoc = await db.doc(`system_state/video_throttle_${isHe ? 'he' : 'en'}`).get();
    const lastVideoRender = throttleDoc.data()?.lastVideoAt?.toMillis() || 0;
    const elapsed = Date.now() - lastVideoRender;
    if (elapsed >= VIDEO_THROTTLE_MS) {
      shouldGenerateVideo = true;
      await db.doc(`system_state/video_throttle_${isHe ? 'he' : 'en'}`).set({
        lastVideoAt: admin.firestore.FieldValue.serverTimestamp(),
        lastArticleTitle: parsed.title,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      logger.info(`[Video Throttle] Permitting video generation for new article (${Math.round(elapsed / (1000 * 60))} mins since last video).`);
    } else {
      logger.info(`[Video Throttle] Skipping video generation on hourly dispatch (${Math.round(elapsed / (1000 * 60))} mins elapsed < 240 mins).`);
    }
  } catch (throttleErr) {
    logger.warn('[Video Throttle] Throttle check warning:', throttleErr.message);
  }

  const articlePayload = {
    title: parsed.title,
    slug: parsed.slug || `story-${Date.now()}`,
    excerpt: parsed.excerpt,
    content: parsed.content,
    category: parsed.category || 'ai',
    tags: Array.isArray(parsed.tags) ? parsed.tags : [parsed.category || 'טכנולוגיה'],
    author: parsed.author || (isHe ? 'דסק טכנולוגיה וסייבר' : 'TrendingTech Editorial'),
    featuredImage,
    imageAltText: parsed.title,
    imageProvider,
    imageCreditName,
    imageCreditUrl,
    sources: verifiedSources,
    sourceUrl: rawUrl || (verifiedSources[0] && verifiedSources[0].url) || '',
    socialMentions: [],
    analystTakeaway,
    aiAssisted: true,
    readingTimeMinutes: parsed.readingTimeMinutes || 3,
    language: isHe ? 'he' : 'en',
    published: true,
    views: 0,
    likes: 0,
    telegramPosted: false,
    skipTelegramTrigger: true,
    generateVideo: shouldGenerateVideo,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  const colName = isHe ? 'he_articles' : 'articles';
  const newDocRef = await db.collection(colName).add(articlePayload);
  logger.info(`[Full Article Generator] Saved full article with verified sources to ${colName}/${newDocRef.id}: ${parsed.title}`);

  return { id: newDocRef.id, ref: newDocRef, ...articlePayload };
}

/**
 * Hourly Telegram Intelligence Dispatcher
 * Checks for unposted published articles in Firestore, or generates a full fresh article on TrendingTech Daily and broadcasts it
 */
async function dispatchHourlyTelegramNews(isHe = true, channelOverride = null) {
  const config = await getTelegramConfig();
  if (!config.enabled) return { skipped: true, reason: 'Telegram disabled in config' };

  const targetChannel = channelOverride || (isHe ? config.hebrewChannel : config.englishChannel);
  const colName = isHe ? 'he_articles' : 'articles';

  // 1. Check for any unpublished-to-telegram article in Firestore
  try {
    const unpostedSnap = await db.collection(colName)
      .where('published', '==', true)
      .orderBy('createdAt', 'desc')
      .limit(5)
      .get();

    for (const doc of unpostedSnap.docs) {
      const data = doc.data();
      if (!data.telegramPosted && !data.telegramClaimed) {
        logger.info(`[Hourly Dispatch] Posting unposted Firestore article: ${doc.id}`);
        return await publishArticleToTelegram(doc.ref, data, isHe, channelOverride);
      }
    }
  } catch (err) {
    logger.warn('[Hourly Dispatch] Unposted query notice:', err.message);
  }

  // 2. Generate a full, complete new article on TrendingTech Daily and broadcast
  try {
    const hnRes = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json', { timeout: 6000 });
    if (hnRes.ok) {
      const ids = (await hnRes.json()).slice(0, 35);
      for (const id of ids) {
        const itemRes = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, { timeout: 4000 });
        if (!itemRes.ok) continue;
        const item = await itemRes.json();
        if (item && item.title && (item.score >= 12 || item.descendants >= 2)) {
          const dispatchKey = `hn-${item.id}`;
          const dispatchRef = db.collection('telegram_dispatches').doc(dispatchKey);
          const existsSnap = await dispatchRef.get();
          if (!existsSnap.exists || channelOverride) {
            // Generate full article directly into Firestore
            const fullArticle = await generateAndSaveFullArticle(item, isHe);

            // Broadcast to Telegram
            const postRes = await publishArticleToTelegram(fullArticle.ref, fullArticle, isHe, channelOverride);

            // Mark in deduplication collection
            if (!channelOverride) {
              await dispatchRef.set({
                dispatchedAt: admin.firestore.FieldValue.serverTimestamp(),
                title: fullArticle.title,
                articleId: fullArticle.id,
                slug: fullArticle.slug,
                channel: targetChannel,
                messageId: postRes?.messageId || null
              });
            }

            return {
              success: true,
              channel: targetChannel,
              type: 'full-article-dispatch',
              articleId: fullArticle.id,
              slug: fullArticle.slug,
              messageId: postRes?.messageId
            };
          }
        }
      }
    }

    // 3. Fallback to rich rotating intelligence topic if feed items are already dispatched
    const rotationTopics = isHe ? [
      'חשיפת מערך הסייבר: קבוצות תקיפה איראניות משלבות כלי בינה מלאכותית לשיבוש אותות לוויין ותקשורת מוצפנת',
      'ארכיטקטורת סוכנים אוטונומיים: המעבר ממודלי שפה סטטיים למערכות AI המבצעות משימות פיתוח מקצה לקצה',
      'מרוץ השבבים העולמי: פיתוחי מעבדי הדור הבא של NVIDIA ומרכזי נתונים עתירי ביצועים',
      'מהפכת הכלים למפתחים: כלי קוד פתוח חדשים המשנים את ניהול שרשרת האספקה ואבטחת תוכנה'
    ] : [
      'Cyber warfare intelligence: Middle East threat actors deploy AI-assisted intrusion vectors targeting satellite communication',
      'Autonomous AI agent architectures: the transition from static LLMs to full-stack self-improving developer systems',
      'Global semiconductor race: next-generation AI accelerators and high-density compute infrastructure',
      'Open source developer tooling: modern approaches to software supply chain defense and performance engineering'
    ];

    const randomTopic = rotationTopics[Math.floor(Math.random() * rotationTopics.length)];
    const fullArticle = await generateAndSaveFullArticle(randomTopic, isHe);
    const postRes = await publishArticleToTelegram(fullArticle.ref, fullArticle, isHe, channelOverride);

    return {
      success: true,
      channel: targetChannel,
      type: 'full-article-rotation',
      articleId: fullArticle.id,
      slug: fullArticle.slug,
      messageId: postRes?.messageId
    };
  } catch (err) {
    logger.warn('[Hourly Dispatch] Full article dispatch error:', err.message);
  }

  return { skipped: true, reason: 'No new unique dispatch needed this hour' };
}

// ── Firestore Triggers for Real-Time Telegram Broadcast ──────────────────────

/**
 * Trigger: On Hebrew Article Published (he_articles/{articleId})
 */
exports.onHebrewArticlePublishedToTelegram = onDocumentWritten(
  { document: 'he_articles/{articleId}', region: 'us-central1', memory: '512MiB', timeoutSeconds: 120, secrets: ['GEMINI_API_KEY'] },
  async (event) => {
    const beforeData = event.data?.before?.data() || null;
    const afterData = event.data?.after?.data() || null;

    if (!afterData) return; // Deleted doc
    if (afterData.telegramPosted === true || afterData.telegramClaimed === true || afterData.skipTelegramTrigger === true) {
      return;
    }

    const wasPublished = beforeData && beforeData.published === true;
    const isNowPublished = afterData.published === true;

    if (!wasPublished && isNowPublished) {
      logger.info(`[Telegram] Hebrew article newly published: ${event.params.articleId}`);
      await publishArticleToTelegram(event.data.after.ref, afterData, true);
    }
  }
);

/**
 * Trigger: On English Article Published (articles/{articleId})
 */
exports.onEnglishArticlePublishedToTelegram = onDocumentWritten(
  { document: 'articles/{articleId}', region: 'us-central1', memory: '512MiB', timeoutSeconds: 120, secrets: ['GEMINI_API_KEY'] },
  async (event) => {
    const beforeData = event.data?.before?.data() || null;
    const afterData = event.data?.after?.data() || null;

    if (!afterData) return; // Deleted doc
    if (afterData.telegramPosted === true || afterData.telegramClaimed === true || afterData.skipTelegramTrigger === true) {
      return;
    }

    const wasPublished = beforeData && beforeData.published === true;
    const isNowPublished = afterData.published === true;
    const isHeArticle = afterData.language === 'he' || afterData.isHebrew === true;

    if (!wasPublished && isNowPublished) {
      logger.info(`[Telegram] Article newly published: ${event.params.articleId} (isHe: ${isHeArticle})`);
      await publishArticleToTelegram(event.data.after.ref, afterData, isHeArticle);
    }
  }
);

// ── Scheduled Schedulers (Asia/Jerusalem Timezone) ───────────────────────────

/**
 * Morning Intelligence Briefing: 08:00 AM Israel Time
 */
exports.morningTelegramDigest = onSchedule(
  { schedule: '0 8 * * *', timeZone: 'Asia/Jerusalem', region: 'us-central1', memory: '512MiB', timeoutSeconds: 180, secrets: ['GEMINI_API_KEY', 'UNSPLASH_ACCESS_KEY', 'PEXELS_API_KEY'] },
  async () => {
    logger.info('[Telegram] Running morning digest scheduled task (08:00 IL)');
    await publishMorningDigest(true);
    await publishMorningDigest(false);
  }
);

/**
 * Evening Intelligence Digest: 20:00 PM Israel Time
 */
exports.dailyTelegramDigest = onSchedule(
  { schedule: '0 20 * * *', timeZone: 'Asia/Jerusalem', region: 'us-central1', memory: '512MiB', timeoutSeconds: 180, secrets: ['GEMINI_API_KEY', 'UNSPLASH_ACCESS_KEY', 'PEXELS_API_KEY'] },
  async () => {
    logger.info('[Telegram] Running evening digest scheduled task (20:00 IL)');
    await publishDailyDigest(true);
    await publishDailyDigest(false);
  }
);

/**
 * Hourly Intelligence Dispatcher: Every hour between 07:00 and 23:00 Israel Time
 */
exports.hourlyTelegramDispatch = onSchedule(
  { schedule: '0 7-23 * * *', timeZone: 'Asia/Jerusalem', region: 'us-central1', memory: '1GiB', timeoutSeconds: 300, secrets: ['GEMINI_API_KEY', 'UNSPLASH_ACCESS_KEY', 'PEXELS_API_KEY'] },
  async () => {
    logger.info('[Telegram] Running hourly dispatch scheduled task');
    await dispatchHourlyTelegramNews(true);
    await dispatchHourlyTelegramNews(false);
  }
);

// ── Admin Callables & Test Endpoints ──────────────────────────────────────────

/**
 * onCall: Test sending a custom message or existing article to Telegram
 */
exports.testTelegramPost = onCall(
  { region: 'us-central1', memory: '512MiB', timeoutSeconds: 120, secrets: ['GEMINI_API_KEY', 'UNSPLASH_ACCESS_KEY', 'PEXELS_API_KEY'] },
  async (request) => {
    if (!request.auth || !request.auth.token || request.auth.token.admin !== true) {
      throw new HttpsError('permission-denied', 'Admin authentication required');
    }

    const data = request.data || {};
    const channel = data.channel || DEFAULT_ADMIN_CHAT_ID;
    const isHe = data.isHebrew !== false;

    const testArticle = {
      id: data.articleId || 'test-article-1',
      title: data.title || (isHe ? 'מבחן שידור חי לטלגרם: TrendingTech Daily' : 'Live Telegram Broadcast Test: TrendingTech Daily'),
      excerpt: data.excerpt || (isHe ? 'המנוע האוטומטי של מגזין TrendingTech Daily מחובר כעת בהצלחה לערוץ הטלגרם ויעדכן בכל כתבה חדשה בזמן אמת.' : 'TrendingTech Daily automated publishing engine is now connected and broadcasting real-time technology intelligence.'),
      category: data.category || 'ai',
      author: 'TrendingTech Automated Engine',
      slug: data.slug || 'telegram-integration-live',
      featuredImage: data.featuredImage || 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1400&auto=format&fit=crop&q=85',
      readingTimeMinutes: 3
    };

    try {
      const config = await getTelegramConfig();
      const result = await postToTelegramApi(channel, testArticle, isHe, config.botToken);
      return { success: true, channel, result };
    } catch (err) {
      logger.error('testTelegramPost error:', err);
      throw new HttpsError('internal', err.message);
    }
  }
);

/**
 * onRequest: HTTP Test trigger with admin key (supports morning, evening, hourly, and post actions)
 */
exports.triggerTelegramPostHttp = onRequest(
  { region: 'us-central1', memory: '1GiB', timeoutSeconds: 180, cors: true, secrets: ['GEMINI_API_KEY', 'UNSPLASH_ACCESS_KEY', 'PEXELS_API_KEY'] },
  async (req, res) => {
    const adminKey = req.headers['x-admin-key'] || req.query.key;
    const expectedAdminKey = (process.env.CARTOON_TEST_ADMIN_KEY || '').trim();
    if (!expectedAdminKey) {
      logger.warn('[Telegram HTTP] CARTOON_TEST_ADMIN_KEY is not configured.');
      return res.status(503).json({ error: 'Admin key not configured on server' });
    }
    if (adminKey !== expectedAdminKey) {
      return res.status(403).json({ error: 'Unauthorized: Invalid admin key' });
    }

    const channel = req.body?.channel || req.query.channel || DEFAULT_ADMIN_CHAT_ID;
    const isHe = req.body?.isHebrew !== 'false' && req.query.isHebrew !== 'false';
    const action = req.body?.action || req.query?.action || 'post';

    if (action === 'morning-digest') {
      const digestRes = await publishMorningDigest(isHe, channel);
      return res.json({ success: true, action, digestRes });
    }

    if (action === 'digest' || action === 'evening-digest') {
      const digestRes = await publishDailyDigest(isHe, channel);
      return res.json({ success: true, action, digestRes });
    }

    if (action === 'hourly-dispatch' || action === 'generate-and-post') {
      if (req.body?.force || req.query?.force) {
        const topicObj = typeof req.body?.topic === 'object'
          ? req.body.topic
          : {
              title: req.body?.topic || req.query?.topic || 'חשיפת מערך הסייבר: קבוצות תקיפה איראניות משלבות כלי בינה מלאכותית',
              url: req.body?.url || req.query?.url || ''
            };
        const fullArticle = await generateAndSaveFullArticle(topicObj, isHe);
        const postRes = await publishArticleToTelegram(fullArticle.ref, fullArticle, isHe, channel);
        return res.json({ success: true, action, type: 'forced-full-article', articleId: fullArticle.id, slug: fullArticle.slug, postRes });
      }
      const hourlyRes = await dispatchHourlyTelegramNews(isHe, channel);
      return res.json({ success: true, action, hourlyRes });
    }

    const title = req.body?.title || (isHe ? '🚨 מבזק סייבר וביטחון: התקפת סייבר מתוחכמת על תשתיות תקשורת' : '🚨 Cyber & Defense Tech Alert: Advanced Infrastructure Attack Detected');
    const category = req.body?.category || 'cyber-warfare';
    let resolvedImage = req.body?.featuredImage || req.body?.imageUrl;
    if (!resolvedImage) {
      try {
        const imgObj = await resolveEditorialArticleImage({
          topic: title,
          category,
          imagePrompt: title
        });
        resolvedImage = imgObj?.imageUrl || imgObj;
      } catch (imgErr) {
        logger.warn('Failed to resolve dynamic editorial image:', imgErr.message);
      }
    }

    const testArticle = {
      id: req.body?.articleId || 'test-article-http',
      title,
      excerpt: req.body?.excerpt || (isHe ? 'ניתוח מעמיק של דפוסי התקיפה האחרונים של קבוצות סייבר במזרח התיכון, כלי תקיפה מבוססי AI, ושיטות ההגנה של מערכי הסייבר הישראליים.' : 'In-depth intelligence breakdown of Middle East cyber warfare campaigns, AI-assisted intrusion vectors, and enterprise defense countermeasures.'),
      category,
      author: 'TrendingTech Intelligence',
      slug: req.body?.slug || 'cyber-intel-briefing',
      featuredImage: (typeof resolvedImage === 'object' ? resolvedImage?.imageUrl : resolvedImage) || 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=1400&auto=format&fit=crop&q=85',
      readingTimeMinutes: 3
    };

    try {
      const config = await getTelegramConfig();
      const result = await postToTelegramApi(channel, testArticle, isHe, config.botToken);
      const pollData = await generateInteractivePoll(testArticle, isHe);
      let pollRes = null;
      if (pollData && pollData.question) {
        pollRes = await sendTelegramPoll(channel, pollData, config.botToken);
      }

      // Record dispatch in telegram_dispatches for admin real-time visibility
      try {
        await db.collection('telegram_dispatches').add({
          type: 'manual-post',
          title: testArticle.title,
          excerpt: testArticle.excerpt,
          articleId: testArticle.id,
          slug: testArticle.slug,
          channel: channel,
          messageId: result?.messageId || null,
          pollId: pollRes?.pollId || null,
          isHebrew: isHe,
          dispatchedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      } catch (logErr) {
        logger.warn('[Telegram Dispatch Log] Error logging manual post:', logErr.message);
      }

      return res.json({ success: true, channel, result, pollRes });
    } catch (err) {
      logger.error('triggerTelegramPostHttp error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  }
);

exports.publishMorningDigest = publishMorningDigest;
exports.publishDailyDigest = publishDailyDigest;
exports.dispatchHourlyTelegramNews = dispatchHourlyTelegramNews;
exports.generateInteractivePoll = generateInteractivePoll;
exports.sendTelegramPoll = sendTelegramPoll;
exports.postToTelegramApi = postToTelegramApi;
