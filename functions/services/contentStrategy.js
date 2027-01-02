/**
 * contentStrategy.js
 * ---------------------------------------------------------------------------
 * Time-boxed content strategy engine for TrendingTechDaily.
 *
 * ACTIVE: January 2, 2027 → January 9, 2027 (7-day Iran Cyber-Warfare Focus)
 *
 * Strategy:
 *   • Focus 100% of prioritized slots (when matching stories exist) on the
 *     war with Iran from a cyber-warfare, critical-infrastructure defense,
 *     electronic-warfare, threat-intelligence, and AI/disinformation angle.
 *   • Tier 1: Direct Iran + cyber/tech/electronic-warfare stories (and known
 *     Iranian APT/hacktivist groups).
 *   • Tier 2: Broader cyber-warfare, critical-infrastructure defense, GPS
 *     spoofing, and state-sponsored cyber operations.
 *   • Graceful fallback to standard tech coverage only if fewer than `count`
 *     cyber stories are available in a given run.
 *   • Weekly Antigravity promo articles are paused during this window so they
 *     do not dilute breaking cyber-warfare coverage.
 *
 * After the end date, the module returns pass-through defaults so the site
 * automatically reverts to normal tech news distribution.
 */

const { logger, db } = require('../config');

// ─── Strategy window ──────────────────────────────────────────────────────────
const STRATEGY_START = new Date('2027-01-02T00:00:00Z');
const STRATEGY_END   = new Date('2027-01-09T23:59:59Z');

/** Returns true while the content strategy is active. */
function isStrategyActive() {
  const now = new Date();
  return now >= STRATEGY_START && now <= STRATEGY_END;
}

// ─── Focus-topic detection (Iran Cyber-Warfare & Defense) ─────────────────────

const IRAN_CONTEXT_EN = [
  'iran', 'iranian', 'tehran', 'irgc', 'islamic revolutionary guard',
  'israel-iran', 'iran-israel', 'middle east war', 'persian gulf',
];

const IRAN_CONTEXT_HE = [
  'איראן', 'איראני', 'איראנית', 'איראנים', 'טהראן', 'טהרן',
  'משמרות המהפכה', 'המלחמה עם איראן', 'החזית האיראנית',
];

// Direct Iranian APT / hacktivist / state-cyber identifiers (auto Tier-1)
const IRAN_CYBER_ACTORS = [
  'apt33', 'apt34', 'apt35', 'apt42', 'oilrig', 'muddywater',
  'charming kitten', 'imperial kitten', 'mint sandstorm', 'peach sandstorm',
  'cotton sandstorm', 'cyberav3ngers', 'cyber avengers', 'homeland justice',
  'predatory sparrow', 'gonjeshke darande', 'handala', 'חנדלה',
  'מוסד סייבר', 'האקרים איראנים', 'האקרים מאיראן', 'מתקפת סייבר איראנית',
  'לוחמת סייבר מול איראן', 'סייבר איראן', 'איראן סייבר',
];

const CYBER_KEYWORDS_EN = [
  'cyber', 'cyberattack', 'cyber attack', 'cyberwar', 'cyber war', 'cyber warfare',
  'hacker', 'hackers', 'hacking', 'hacktivist', 'malware', 'wiper', 'ransomware',
  'ddos', 'phishing', 'spear-phishing', 'zero-day', '0-day', 'botnet',
  'critical infrastructure', 'scada', 'industrial control', 'ot security', 'power grid', 'water utility',
  'gps spoofing', 'gps jamming', 'electronic warfare', 'signal jamming',
  'disinformation', 'influence operation', 'deepfake', 'propaganda bot',
  'satellite', 'starlink', 'telecom', 'internet blackout', 'internet shutdown',
  'espionage', 'threat actor', 'nation-state', 'state-sponsored',
  'infosec', 'cybersecurity', 'cyber defense', 'cyber defence', 'cisa', 'national cyber directorate',
];

const CYBER_KEYWORDS_HE = [
  'סייבר', 'מתקפת סייבר', 'מתקפות סייבר', 'לוחמת סייבר', 'מלחמת סייבר',
  'מערך הסייבר', 'האקר', 'האקרים', 'פריצה', 'נוזקה', 'כופרה', 'מתקפת מניעת שירות',
  'ddos', 'פישינג', 'תשתיות קריטיות', 'חברת החשמל', 'רשת החשמל',
  'שיבוש gps', 'שיבושי gps', 'לוחמה אלקטרונית', 'דיסאינפורמציה', 'מבצע תודעה',
  'בוטים', 'דיפפייק', 'ניתוק אינטרנט', 'השבתת אינטרנט', 'לוויין', 'סטארלינק',
  'אבטחת מידע', 'הגנת סייבר', 'ריגול סייבר', 'מודיעין סייבר',
];

// Exported for backwards-compatible inspection/tests
const FOCUS_KEYWORDS_EN = [...IRAN_CYBER_ACTORS, ...CYBER_KEYWORDS_EN];
const FOCUS_KEYWORDS_HE = [...IRAN_CYBER_ACTORS, ...CYBER_KEYWORDS_HE];

/**
 * Returns focus tier for an article:
 *   2 = Tier 1 (Direct Iran + Cyber/Tech Warfare or known Iranian cyber actor)
 *   1 = Tier 2 (General Cyber-Warfare / Nation-State Cyber Defense)
 *   0 = Non-focus (Regular tech news)
 */
function getFocusTier(title, description, language) {
  const text = ((title || '') + ' ' + (description || '')).toLowerCase();

  // Direct Iranian cyber actors/phrases -> highest tier immediately
  if (IRAN_CYBER_ACTORS.some(kw => text.includes(kw))) {
    return 2;
  }

  const iranList = language === 'he' ? [...IRAN_CONTEXT_HE, ...IRAN_CONTEXT_EN] : IRAN_CONTEXT_EN;
  const cyberList = language === 'he' ? [...CYBER_KEYWORDS_HE, ...CYBER_KEYWORDS_EN] : CYBER_KEYWORDS_EN;

  const hasIran = iranList.some(kw => text.includes(kw));
  const hasCyber = cyberList.some(kw => text.includes(kw));

  if (hasIran && hasCyber) return 2;
  if (hasCyber) return 1;
  return 0;
}

/**
 * Returns true if a title+description match the focus-topic keywords (Tier 1 or 2).
 */
function isFocusTopic(title, description, language) {
  return getFocusTier(title, description, language) > 0;
}

// ─── Article prioritization (100% Iran-Cyber Focus) ───────────────────────────

/**
 * Reorder a shuffled article list so that Tier 1 (Iran + Cyber) articles come
 * first, followed by Tier 2 (Cyber-Warfare / Cyber-Defense), with generic tech
 * articles only used as fallback if not enough cyber items exist.
 *
 * @param {Array} articles - RSS items [{title, description, ...}]
 * @param {number} count   - How many articles we intend to generate
 * @param {string} language - 'en' | 'he'
 * @returns {Array} - Reordered articles with Iran-cyber prioritization
 */
function boostFocusTopics(articles, count, language) {
  if (!isStrategyActive()) return articles; // pass-through after expiry

  const tier1 = []; // Direct Iran + Cyber
  const tier2 = []; // Broader Cyber-Warfare / Defense
  const other = []; // Regular tech news (fallback only)

  for (const art of articles) {
    const tier = getFocusTier(art.title, art.description || art.summary, language);
    if (tier === 2) tier1.push(art);
    else if (tier === 1) tier2.push(art);
    else other.push(art);
  }

  const result = [...tier1, ...tier2, ...other];

  logger.info(
    `[contentStrategy] Iran-Cyber Focus active: ${tier1.length} Tier-1 (Iran+Cyber) / ${tier2.length} Tier-2 (Cyber) / ${other.length} other (target: ${count}/${count} cyber-focused).`
  );
  return result;
}

/**
 * Prioritize multi-source news clusters (used by Hebrew pipeline) so Tier 1
 * Iran-cyber clusters always rank ahead of Tier 2 cyber clusters, which rank
 * ahead of generic tech clusters. Within the same tier, sort by sourceCount desc.
 *
 * @param {Array} clusters - [{ items: [...], sourceCount: number, topic?: string }]
 * @param {string} language - 'en' | 'he'
 * @returns {Array}
 */
function prioritizeClusters(clusters, language) {
  if (!isStrategyActive() || !Array.isArray(clusters)) return clusters;

  const scored = clusters.map(cluster => {
    let maxTier = 0;
    const topicText = cluster.topic || '';
    if (topicText) {
      maxTier = Math.max(maxTier, getFocusTier(topicText, '', language));
    }
    for (const item of (cluster.items || [])) {
      const t = getFocusTier(item.title, item.description || item.summary, language);
      if (t > maxTier) maxTier = t;
    }
    return { ...cluster, focusTier: maxTier };
  });

  scored.sort((a, b) => {
    if (b.focusTier !== a.focusTier) return b.focusTier - a.focusTier;
    return (b.sourceCount || 0) - (a.sourceCount || 0);
  });

  const t1 = scored.filter(c => c.focusTier === 2).length;
  const t2 = scored.filter(c => c.focusTier === 1).length;
  const t0 = scored.filter(c => c.focusTier === 0).length;
  logger.info(`[contentStrategy] Prioritized clusters: ${t1} Tier-1 (Iran+Cyber), ${t2} Tier-2 (Cyber), ${t0} other.`);

  return scored;
}

// ─── Additional Iran-Cyber & Cybersecurity RSS sources ────────────────────────
// Added to both EN and HE crawlers during the active strategy window.

const FOCUS_RSS_SOURCES_EN = [
  { url: 'https://therecord.media/feed',                                                                                                                                             name: 'The Record',              lang: 'en' },
  { url: 'https://www.bleepingcomputer.com/feed/',                                                                                                                                   name: 'BleepingComputer',        lang: 'en' },
  { url: 'https://feeds.feedburner.com/TheHackersNews',                                                                                                                              name: 'The Hacker News',         lang: 'en' },
  { url: 'https://www.darkreading.com/rss.xml',                                                                                                                                      name: 'Dark Reading',            lang: 'en' },
  { url: 'https://krebsonsecurity.com/feed/',                                                                                                                                        name: 'Krebs on Security',       lang: 'en' },
  { url: 'https://news.google.com/rss/search?q=Iran+cyber+attack+OR+cyber+warfare+OR+Iranian+hackers&hl=en-US&gl=US&ceid=US:en',                                                     name: 'Google News Iran Cyber',  lang: 'en' },
  { url: 'https://news.google.com/rss/search?q=%D7%A1%D7%99%D7%99%D7%91%D7%A8+%D7%90%D7%99%D7%A8%D7%90%D7%9F+OR+%D7%9E%D7%AA%D7%A7%D7%A4%D7%AA+%D7%A1%D7%99%D7%99%D7%91%D7%A8+%D7%90%D7%99%D7%A8%D7%90%D7%9F+OR+%D7%9E%D7%A2%D7%A8%D7%9A+%D7%94%D7%A1%D7%99%D7%99%D7%91%D7%A8&hl=he&gl=IL&ceid=IL:he', name: 'Google News HE Cyber', lang: 'he' },
];

/**
 * Returns additional RSS sources to add during the strategy window.
 * @param {'en'|'he'|'all'} [lang='all'] - Optional language filter
 */
function getAdditionalRssSources(lang = 'all') {
  if (!isStrategyActive()) return [];
  if (lang === 'en') return FOCUS_RSS_SOURCES_EN.filter(s => s.lang === 'en');
  if (lang === 'he') return FOCUS_RSS_SOURCES_EN.filter(s => s.lang === 'he');
  return FOCUS_RSS_SOURCES_EN;
}

// ─── Weekly Antigravity feature article (paused during Iran-Cyber focus) ──────

const ANTIGRAVITY_LOG_DOC = 'settings/antigravityArticleLog';

/**
 * Paused during the Iran Cyber-Warfare focus window so every slot goes to
 * cyber-warfare and security coverage.
 */
async function shouldGenerateAntigravityArticle() {
  return false;
}

async function markAntigravityArticleGenerated() {
  try {
    await db.doc(ANTIGRAVITY_LOG_DOC).set({
      lastGeneratedAt: new Date(),
    }, { merge: true });
  } catch (err) {
    logger.warn('[contentStrategy] Error marking Antigravity article:', err.message);
  }
}

async function pickAntigravityTopic() {
  return null;
}

module.exports = {
  isStrategyActive,
  getFocusTier,
  isFocusTopic,
  boostFocusTopics,
  prioritizeClusters,
  getAdditionalRssSources,
  shouldGenerateAntigravityArticle,
  markAntigravityArticleGenerated,
  pickAntigravityTopic,
  FOCUS_KEYWORDS_EN,
  FOCUS_KEYWORDS_HE,
};
