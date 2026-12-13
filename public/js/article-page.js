// HTML-escape helper for values interpolated into innerHTML (XSS hardening)
function escapeHtmlAp(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

// public/js/article-page.js - Complete Article Engine for TrendingTech Daily

// Helper functions
function getSafe(fn, defaultValue = '') {
  try {
    const value = fn();
    return (value !== null && value !== undefined) ? value : defaultValue;
  } catch (e) {
    return defaultValue;
  }
}

// Master Taxonomy Resolver
const KNOWN_TAXONOMY = {
  'ai': { name: 'Artificial Intelligence', nameHe: 'בינה מלאכותית' },
  'ai-models': { name: 'Reasoning Models & LLMs', nameHe: 'מודלי היסק ו-LLM' },
  'autonomous-agents': { name: 'Autonomous AI Agents', nameHe: 'סוכנים אוטונומיים' },
  'dev': { name: 'Developer Tools', nameHe: 'כלי פיתוח' },
  'computing': { name: 'Computing & Hardware', nameHe: 'מחשוב וחומרה' },
  'chips': { name: 'Silicon & Foundries', nameHe: 'שבבים ומפעלי ייצור' },
  'markets': { name: 'Tech Equities & Markets', nameHe: 'שוק ההון ומניות' },
  'startups': { name: 'VC & Tech Startups', nameHe: 'סטארטאפים והון סיכון' },
  'cybersecurity': { name: 'Cybersecurity & Defense', nameHe: 'סייבר ואבטחה' },
  'security': { name: 'Cybersecurity & Defense', nameHe: 'סייבר ואבטחה' },
  'top-stories': { name: 'Top Tech Stories', nameHe: 'חדשות מובילות' },
  'gadgets': { name: 'Consumer Tech', nameHe: 'גאדגטים וחומרה' }
};

// Check if article belongs to the current page language
function isArticleInLanguage(article, isHePage) {
  if (!article) return false;
  if (article.language) {
    const lang = String(article.language).toLowerCase().trim();
    if (isHePage) return lang === 'he' || lang === 'iw' || lang === 'hebrew';
    return lang === 'en' || lang === 'english' || (!lang.startsWith('he') && !lang.startsWith('iw'));
  }
  if (article.isHebrew !== undefined) {
    return isHePage ? Boolean(article.isHebrew) : !Boolean(article.isHebrew);
  }
  const sample = (article.title || '') + ' ' + (article.excerpt || '') + ' ' + (article.content || '').slice(0, 300);
  const hasHebrew = /[\u0590-\u05FF]/.test(sample);
  return isHePage ? hasHebrew : !hasHebrew;
}

// Universal human-readable category name resolver (Never shows raw IDs)
function resolveCategoryDisplayName(catValue, isHe, article) {
  if (!catValue && article) {
    catValue = article.section || article.categoryName || article.topic;
  }
  if (!catValue) return isHe ? 'בינה מלאכותית' : 'Artificial Intelligence';

  if (window.categoryCache && window.categoryCache[catValue]) {
    const cached = window.categoryCache[catValue];
    if (typeof cached === 'object') {
      return isHe ? (cached.nameHe || cached.name) : cached.name;
    }
    return cached;
  }

  const clean = String(catValue).toLowerCase().trim();
  if (KNOWN_TAXONOMY[clean]) {
    const item = KNOWN_TAXONOMY[clean];
    return isHe ? (item.nameHe || item.name) : item.name;
  }

  if (/^[A-Za-z0-9_-]{16,}$/.test(catValue)) {
    if (article && Array.isArray(article.tags) && article.tags.length > 0) {
      const tag = article.tags[0];
      const tagItem = KNOWN_TAXONOMY[tag.toLowerCase()];
      if (tagItem) return isHe ? (tagItem.nameHe || tagItem.name) : tagItem.name;
      return tag;
    }
    return isHe ? 'בינה מלאכותית' : 'Artificial Intelligence';
  }

  return catValue;
}

// Extract article identifier from URL
// Extract article identifier from URL
function getArticleInfoFromUrl() {
  const urlParams = new URLSearchParams(window.location.search);
  const slugParam = urlParams.get('slug') || urlParams.get('article');
  const idParam = urlParams.get('id');

  const pathParts = window.location.pathname.split('/').filter(Boolean);
  let pathSlug = '';
  if (pathParts.length >= 2) {
    const lastPart = pathParts[pathParts.length - 1];
    if (lastPart && !lastPart.includes('.html')) {
      pathSlug = lastPart;
    }
  }

  return { 
    articleSlug: (slugParam || pathSlug || '').trim(),
    articleId: (idParam || '').trim()
  };
}

const articleInfo = getArticleInfoFromUrl();

// Load and render article
async function loadArticle(info) {
  const articleContainer = document.getElementById('article-container');
  if (!articleContainer) return;

  const isHe = window.location.pathname.startsWith('/he') || document.documentElement.getAttribute('dir') === 'rtl';

  if (window.ensureFirebaseInitialized) {
    window.ensureFirebaseInitialized();
  }

  // 0. Instant Hydration check: if server-rendered data is present
  const serverDataEl = document.getElementById('server-article-data');
  if (serverDataEl && serverDataEl.textContent.trim()) {
    try {
      const serverArticle = JSON.parse(serverDataEl.textContent);
      if (serverArticle && serverArticle.title) {
        if (articleContainer.querySelector('.article-main-heading')) {
          setupReadAloud(serverArticle, isHe);
          setupShareButtons(serverArticle);
          setupCommentForm(serverArticle, isHe);
          loadComments(serverArticle.id);
          loadRelatedArticles(serverArticle.category, serverArticle.id, isHe);
          loadSidebarTrending(isHe);
          loadSidebarCategories(isHe);
          return;
        } else {
          renderArticle(serverArticle, isHe);
          setupReadAloud(serverArticle, isHe);
          setupShareButtons(serverArticle);
          setupCommentForm(serverArticle, isHe);
          loadComments(serverArticle.id);
          loadRelatedArticles(serverArticle.category, serverArticle.id, isHe);
          loadSidebarTrending(isHe);
          loadSidebarCategories(isHe);
          return;
        }
      }
    } catch (e) {
      console.warn("Failed to parse server-article-data:", e);
    }
  }

  const firestoreDb = window.db || (typeof firebase !== 'undefined' && firebase.firestore ? firebase.firestore() : null);

  if (!firestoreDb) {
    setTimeout(() => loadArticle(info), 200);
    return;
  }

  try {
    let article = null;
    const targetSlug = info ? (info.articleSlug || '').trim() : '';
    const targetId = info ? (info.articleId || '').trim() : '';

    // 1. Direct ID Lookup (Most Accurate & Direct)
    if (targetId) {
      if (isHe) {
        try {
          const docSnap = await firestoreDb.collection('he_articles').doc(targetId).get();
          if (docSnap.exists) {
            article = { id: docSnap.id, isHebrewDoc: true, ...docSnap.data() };
          }
        } catch (e) {}
      }
      if (!article) {
        try {
          const docSnap = await firestoreDb.collection('articles').doc(targetId).get();
          if (docSnap.exists) {
            article = { id: docSnap.id, ...docSnap.data() };
          }
        } catch (e) {}
      }
    }

    // 2. Exact Slug Lookup in primary collections
    if (!article && targetSlug) {
      if (isHe) {
        try {
          const snap = await firestoreDb.collection('he_articles')
            .where('slug', '==', targetSlug)
            .limit(1)
            .get();

          if (!snap.empty) {
            article = { id: snap.docs[0].id, isHebrewDoc: true, ...snap.docs[0].data() };
          }
        } catch (e) {}

        if (!article) {
          try {
            const docSnap = await firestoreDb.collection('he_articles').doc(targetSlug).get();
            if (docSnap.exists) {
              article = { id: docSnap.id, isHebrewDoc: true, ...docSnap.data() };
            }
          } catch (e) {}
        }
      }

      if (!article) {
        try {
          const snap = await firestoreDb.collection('articles')
            .where('slug', '==', targetSlug)
            .limit(1)
            .get();

          if (!snap.empty) {
            article = { id: snap.docs[0].id, ...snap.docs[0].data() };
          }
        } catch (e) {}

        if (!article) {
          try {
            const docSnap = await firestoreDb.collection('articles').doc(targetSlug).get();
            if (docSnap.exists) {
              article = { id: docSnap.id, ...docSnap.data() };
            }
          } catch (e) {}
        }
      }
    }

    // 3. Case-Insensitive / Fuzzy Slug Scan
    if (!article && targetSlug) {
      const lowerSlug = targetSlug.toLowerCase();
      const collectionsToScan = isHe ? ['he_articles', 'articles'] : ['articles', 'he_articles'];
      for (const col of collectionsToScan) {
        if (article) break;
        try {
          const scanSnap = await firestoreDb.collection(col).limit(50).get();
          scanSnap.forEach(doc => {
            if (!article) {
              const d = doc.data();
              const artSlug = (d.slug || '').toLowerCase();
              const artId = doc.id.toLowerCase();
              if (artSlug === lowerSlug || artId === lowerSlug || (artSlug && lowerSlug && (artSlug.includes(lowerSlug) || lowerSlug.includes(artSlug)))) {
                article = { id: doc.id, ...(col === 'he_articles' ? { isHebrewDoc: true } : {}), ...d };
              }
            }
          });
        } catch (e) {}
      }
    }

    // 4. If URL was root without parameters, load the freshest lead article
    if (!article && !targetSlug && !targetId) {
      const primaryCol = isHe ? 'he_articles' : 'articles';
      try {
        const latestSnap = await firestoreDb.collection(primaryCol)
          .orderBy('createdAt', 'desc')
          .limit(1)
          .get();

        if (!latestSnap.empty) {
          article = { id: latestSnap.docs[0].id, ...(isHe ? { isHebrewDoc: true } : {}), ...latestSnap.docs[0].data() };
        }
      } catch (e) {}
    }

    // Fallback if DB completely empty
    if (!article) {
      article = getFallbackArticle(targetSlug, isHe);
    }

    // Update metadata & document title
    updatePageMetadata(article, isHe);

    // Render article HTML
    renderArticle(article, isHe);

    // Setup interactive features
    setupReadAloud(article, isHe);
    setupShareButtons(article);
    setupCommentForm(article, isHe);
    loadComments(article.id);
    loadRelatedArticles(article.category, article.id, isHe);
    loadSidebarTrending(isHe);
    loadSidebarCategories(isHe);

  } catch (error) {
    console.error('Error in loadArticle:', error);
    const fallback = getFallbackArticle(info ? info.articleSlug : '', isHe);
    renderArticle(fallback, isHe);
    setupReadAloud(fallback, isHe);
    setupShareButtons(fallback);
  }
}

const FICTIONAL_PERSONAS_AP_RE = /^(julianne reyes|marcus vance|elena rostova|david cohen|alex thorne|sarah vance|victor vance|יונתן גולדשטיין|אריאל שטרן|מיכל ברק|איתי לוין|ג'וליאן רייס|ג׳וליאן רייס|אלכס ת'ורן|אלכס ת׳ורן|שרה ואנס)$/i;

function sanitizeEditorialAuthorAp(rawAuthor, isHe) {
  const trimmed = String(rawAuthor || '').trim();
  if (!trimmed || FICTIONAL_PERSONAS_AP_RE.test(trimmed)) {
    return isHe ? 'דסק המערכת' : 'TrendingTech Editorial Desk';
  }
  return trimmed;
}

function renderUnsplashAttributionAp(rawImageUrl, article, isHe) {
  const urlStr = String(rawImageUrl || '');
  const provider = String((article && article.imageProvider) || '').toLowerCase();
  const creditName = (article && (article.imageCreditName || article.photographerName || article.unsplashAuthor || article.imageCredit)) || '';
  let creditUrl = (article && (article.imageCreditUrl || article.photographerUrl || article.unsplashAuthorUrl)) || '';

  if (provider === 'pexels' || urlStr.includes('images.pexels.com')) {
    const pUrl = creditUrl || 'https://www.pexels.com/';
    return `<figcaption class="px-3 py-2 small" style="background:var(--bg-surface-elevated); color:var(--text-muted); font-size:0.75rem; border-top:1px solid var(--border-color);">${isHe ? 'צילום:' : 'Photo by'} <a href="${escapeHtmlAp(pUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--text-secondary); text-decoration:underline;">${escapeHtmlAp(creditName || 'Pexels')}</a> ${isHe ? 'ב-' : 'on '}<a href="https://www.pexels.com/" target="_blank" rel="noopener noreferrer" style="color:var(--text-secondary); text-decoration:underline;">Pexels</a></figcaption>`;
  }
  if (provider === 'ai' || urlStr.includes('storage.googleapis.com') || urlStr.includes('firebasestorage')) {
    const aiPolicyUrl = isHe ? '/he/about#ai-transparency' : '/about#ai-transparency';
    return `<figcaption class="px-3 py-2 small" style="background:var(--bg-surface-elevated); color:var(--text-muted); font-size:0.75rem; border-top:1px solid var(--border-color);"><a href="${aiPolicyUrl}" style="color:var(--text-secondary); text-decoration:underline;">${isHe ? 'איור מערכת מקורי (נוצר בסיוע AI)' : 'Editorial Illustration (AI-Generated)'}</a> · TrendingTech Daily</figcaption>`;
  }
  if (!urlStr.includes('images.unsplash.com') && provider !== 'unsplash') return '';
  if (!creditUrl) creditUrl = 'https://unsplash.com/';
  if (!creditUrl.includes('utm_source=')) {
    creditUrl += (creditUrl.includes('?') ? '&' : '?') + 'utm_source=trendingtechdaily&utm_medium=referral';
  }
  const unsplashHome = 'https://unsplash.com/?utm_source=trendingtechdaily&utm_medium=referral';
  if (creditName) {
    return `<figcaption class="px-3 py-2 small" style="background:var(--bg-surface-elevated); color:var(--text-muted); font-size:0.75rem; border-top:1px solid var(--border-color);">${isHe ? 'צילום:' : 'Photo by'} <a href="${escapeHtmlAp(creditUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--text-secondary); text-decoration:underline;">${escapeHtmlAp(creditName)}</a> ${isHe ? 'ב-' : 'on '}<a href="${unsplashHome}" target="_blank" rel="noopener noreferrer" style="color:var(--text-secondary); text-decoration:underline;">Unsplash</a></figcaption>`;
  }
  return `<figcaption class="px-3 py-2 small" style="background:var(--bg-surface-elevated); color:var(--text-muted); font-size:0.75rem; border-top:1px solid var(--border-color);">${isHe ? 'תמונה באמצעות' : 'Photo via'} <a href="${unsplashHome}" target="_blank" rel="noopener noreferrer" style="color:var(--text-secondary); text-decoration:underline;">Unsplash</a></figcaption>`;
}

// Render article HTML markup
function renderArticle(article, isHe) {
  const articleContainer = document.getElementById('article-container');
  if (!articleContainer) return;

  const title = escapeHtmlAp(article.title) || (isHe ? 'ללא כותרת' : 'Untitled Article');
  const date = article.createdAt?.toDate ? article.createdAt.toDate().toLocaleDateString(isHe ? 'he-IL' : 'en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'August 2026';
  const author = escapeHtmlAp(sanitizeEditorialAuthorAp(article.author, isHe));
  const readingTime = article.readingTimeMinutes || Math.max(3, Math.ceil((article.content || '').length / 1000)) || 5;
  const categoryName = resolveCategoryDisplayName(article.category, isHe, article);
  const categorySlug = (typeof article.category === 'string' && !/^[A-Za-z0-9_-]{16,}$/.test(article.category)) ? article.category.toLowerCase() : 'ai';
  const categoryUrl = isHe ? `/he/category.html?slug=${encodeURIComponent(categorySlug)}` : `/category.html?slug=${encodeURIComponent(categorySlug)}`;
  const rawImage = article.featuredImage || 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=1200&auto=format&fit=crop&q=80';
  const image = escapeHtmlAp(rawImage);
  const unsplashCaption = renderUnsplashAttributionAp(rawImage, article, isHe);

  const html = `
    <article class="article-content-wrapper">
      <header class="article-header mb-4">
        <div class="d-flex align-items-center gap-2 mb-3">
          <a href="${categoryUrl}" class="badge badge-ai" style="text-decoration:none;">${categoryName}</a>
          <span style="font-family:var(--font-mono); font-size:0.8125rem; color:var(--text-muted);">${date}</span>
        </div>
        <h1 class="article-main-heading mb-3" style="font-family:var(--font-display); font-size:clamp(2rem, 4.5vw, 3.25rem); font-weight:900; line-height:1.1; color:var(--text-main);">
          ${title}
        </h1>
        <div class="article-meta-row d-flex align-items-center justify-content-between flex-wrap gap-2 py-3 border-top border-bottom" style="border-color:var(--border-color) !important; font-family:var(--font-mono); font-size:0.8125rem; color:var(--text-secondary);">
          <div class="d-flex align-items-center flex-wrap gap-2">
            <span>${isHe ? 'מאת' : 'By'} <strong class="text-main">${author}</strong></span>
            <span>·</span>
            <span><i class="bi bi-clock me-1"></i>${readingTime} ${isHe ? 'דקות קריאה' : 'min read'}</span>
            <span>·</span>
            <a href="${isHe ? '/he/about#ai-transparency' : '/about#ai-transparency'}" style="color:var(--text-muted); text-decoration:underline; font-size:0.76rem;">${isHe ? 'סינתזה מערכתית בסיוע AI' : 'AI-Assisted Editorial Dispatch'}</a>
          </div>
          <div class="d-flex align-items-center gap-2">
            <button type="button" id="read-aloud-btn" class="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1" style="font-family:var(--font-mono); font-size:0.8125rem;">
              <i class="bi bi-volume-up"></i> <span>${isHe ? 'האזנה (קריינות AI)' : 'Listen (AI Voice)'}</span>
            </button>
          </div>
        </div>
      </header>

      <!-- Share Action Bar -->
      <div class="d-flex align-items-center gap-2 mb-4 p-2 rounded" style="background:var(--bg-surface-elevated); border:1px solid var(--border-color);">
        <span class="small fw-bold px-2" style="font-family:var(--font-mono); font-size:0.75rem; color:var(--text-muted);">${isHe ? 'שיתוף:' : 'SHARE:'}</span>
        <a href="#" id="share-twitter" target="_blank" rel="noopener noreferrer" aria-label="Share on X" class="btn-icon btn-sm" title="X (Twitter)" style="color:var(--text-main); font-size:0.9rem;"><i class="bi bi-twitter-x"></i></a>
        <a href="#" id="share-linkedin" target="_blank" rel="noopener noreferrer" aria-label="Share on LinkedIn" class="btn-icon btn-sm" title="LinkedIn" style="color:var(--text-main); font-size:0.9rem;"><i class="bi bi-linkedin"></i></a>
        <a href="#" id="share-facebook" target="_blank" rel="noopener noreferrer" aria-label="Share on Facebook" class="btn-icon btn-sm" title="Facebook" style="color:var(--text-main); font-size:0.9rem;"><i class="bi bi-facebook"></i></a>
        <button type="button" id="share-copy-link" class="btn btn-outline btn-sm d-inline-flex align-items-center gap-1 ms-auto" style="font-size:0.75rem;">
          <i class="bi bi-link-45deg"></i> <span>${isHe ? 'העתק קישור' : 'Copy Link'}</span>
        </button>
        <span id="copy-link-feedback" class="small text-success ms-2" style="display:none; font-family:var(--font-mono); font-size:0.75rem;">${isHe ? 'הקישור הועתק!' : 'Copied!'}</span>
      </div>

      <!-- Featured Image -->
      <figure class="article-featured-media mb-4" style="border-radius:var(--radius-lg); overflow:hidden; border:1px solid var(--border-color); background:#000;">
        <img src="${image}" alt="${title}" style="width:100%; max-height:540px; object-fit:cover;" onerror="this.src='https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=1200&auto=format&fit=crop&q=80'">
        ${unsplashCaption}
      </figure>

      <!-- Standfirst / Excerpt -->
      ${article.excerpt ? `<p class="article-standfirst fs-5 fw-bold mb-4 pb-3 border-bottom" style="color:var(--text-main); line-height:1.6; border-color:var(--border-color) !important;">${escapeHtmlAp(article.excerpt)}</p>` : ''}

      <!-- Main Body Content with Analyst Takeaways & Verified Embeds -->
      <div class="article-body-content mb-4" style="font-size:1.125rem; line-height:1.8; color:var(--text-main);">
        ${formatArticleBody(article.content || '', isHe, article.socialMentions, article.analystTakeaway)}
      </div>

      <!-- Primary Sources & References Box -->
      ${renderSourcesBox(article.sources, isHe)}

      <!-- Article Tags -->
      <div class="article-tags-section d-flex align-items-center flex-wrap gap-2 pt-4 border-top" style="border-color:var(--border-color) !important;">
        <span class="small fw-bold text-muted me-2" style="font-family:var(--font-mono); font-size:0.75rem;">${isHe ? 'תגיות:' : 'TAGS:'}</span>
        ${renderTags(article.tags, isHe)}
      </div>

      <!-- Telegram Channel CTA Banner -->
      <div class="telegram-cta-card mt-4 p-4 rounded-3 d-flex align-items-center justify-content-between flex-wrap gap-3" style="background:linear-gradient(135deg, rgba(11, 111, 164, 0.16) 0%, rgba(14, 16, 22, 0.96) 100%); border:1px solid rgba(11, 111, 164, 0.45); box-shadow:0 8px 24px rgba(0,0,0,0.35);">
        <div class="d-flex align-items-center gap-3">
          <div style="width:50px; height:50px; border-radius:12px; background:#0B6FA4; display:flex; align-items:center; justify-content:center; color:#fff; font-size:1.75rem; flex-shrink:0; box-shadow:0 4px 14px rgba(11, 111, 164, 0.45);">
            <i class="bi bi-telegram"></i>
          </div>
          <div>
            <h4 class="mb-1 fw-bold" style="font-size:1.15rem; color:#fff; font-family:var(--font-display); line-height:1.2;">
              ${isHe ? 'רוצים לקבל עדכוני AI וטכנולוגיה בזמן אמת?' : 'Want real-time AI & tech intelligence dispatches?'}
            </h4>
            <p class="mb-0 text-muted" style="font-size:0.875rem; line-height:1.45;">
              ${isHe ? 'הצטרפו לערוץ הטלגרם הרשמי של TrendingTech Daily למבזקים חיים, מחקרים מעמיקים וכלים חדשים ישירות לנייד.' : 'Join the official TrendingTech Daily Telegram channel for breaking research, model launches, and market analysis.'}
            </p>
          </div>
        </div>
        <a href="${isHe ? 'https://t.me/+tXn569Iw7QpkNjlk' : 'https://t.me/+S6EM_ZmX9sAzNzU0'}" target="_blank" rel="noopener noreferrer" class="btn d-inline-flex align-items-center gap-2 px-3 py-2 fw-bold text-white" style="background:#0B6FA4; border-color:#0B6FA4; font-size:0.92rem; border-radius:8px; white-space:nowrap; box-shadow:0 4px 12px rgba(11, 111, 164, 0.35); text-decoration:none;">
          <i class="bi bi-telegram"></i> <span>${isHe ? 'הצטרפו לערוץ בטלגרם' : 'Join Telegram Channel'}</span>
        </a>
      </div>
    </article>
  `;

  articleContainer.innerHTML = html;

  // Safe AdSense initialization for newly rendered ad slots
  try {
    const uninitializedAds = articleContainer.querySelectorAll('.adsbygoogle:not([data-adsbygoogle-status])');
    uninitializedAds.forEach(() => {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    });
  } catch (e) {}
}

// Render Editorial Analyst Takeaway Card (zero individual person impersonation)
function renderAnalystTakeawayCardAp(takeaway, isHe) {
  if (!takeaway) return '';
  const rawText = typeof takeaway === 'string'
    ? takeaway
    : (takeaway.text || takeaway.summary || takeaway.quote || takeaway.content || '');
  const cleanText = escapeHtmlAp(String(rawText || '').trim());
  if (!cleanText) return '';
  const rawFocus = (typeof takeaway === 'object' && takeaway && (takeaway.focus || takeaway.topic)) ? escapeHtmlAp(takeaway.focus || takeaway.topic) : '';

  return `
    <aside class="article-analyst-takeaway my-4 p-4 rounded-3" style="background:var(--bg-surface-elevated); border:1px solid var(--border-color); border-inline-start:4px solid var(--accent-red);" aria-label="${isHe ? 'זווית האנליסטים' : 'Analyst Takeaway'}">
      <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
        <div class="d-flex align-items-center gap-2">
          <i class="bi bi-lightbulb-fill" style="color:var(--accent-red); font-size:1.1rem;" aria-hidden="true"></i>
          <strong style="font-family:var(--font-display); font-size:0.95rem; color:var(--text-main); letter-spacing:0.01em;">
            ${isHe ? 'זווית האנליסטים — דסק המערכת' : 'TrendingTech Analyst Takeaway'}
          </strong>
        </div>
        <span class="badge" style="background:rgba(200,30,43,0.14); color:var(--accent-red); font-family:var(--font-mono); font-size:0.7rem;">
          ${rawFocus || (isHe ? 'ניתוח מערכתי' : 'Editorial Analysis')}
        </span>
      </div>
      <p class="mb-0" style="font-size:1rem; line-height:1.7; color:var(--text-secondary);">${cleanText}</p>
    </aside>
  `;
}

// Render Authentic Platform Embed Card ONLY for verifiable URLs; convert legacy unverified items to Analyst Takeaway
function renderSingleSocialEmbed(item, isHe) {
  if (!item) return '';
  if (item.isAnalystTakeaway) {
    return renderAnalystTakeawayCardAp(item, isHe);
  }
  const platform = (item.platform || 'X').toLowerCase();
  const rawLink = String(item.link || item.url || '').trim();
  const quote = escapeHtmlAp(item.quote || item.text || item.content || '');
  if (!quote) return '';

  const isRealXStatus = /^https:\/\/(www\.)?(x|twitter)\.com\/[A-Za-z0-9_]{1,30}\/status\/\d+/i.test(rawLink);
  const isRealGithubRepo = platform === 'github' && /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+/i.test(rawLink);
  const isRealYoutube = (platform === 'youtube' || platform === 'video') && /^https:\/\/(www\.)?(youtube\.com\/watch\?v=[A-Za-z0-9_-]{6,}|youtu\.be\/[A-Za-z0-9_-]{6,})/i.test(rawLink);
  const isRealLinkedinPost = platform === 'linkedin' && /^https:\/\/(www\.)?linkedin\.com\/(posts|feed\/update)\//i.test(rawLink);

  if (!isRealXStatus && !isRealGithubRepo && !isRealYoutube && !isRealLinkedinPost) {
    return renderAnalystTakeawayCardAp({ text: item.quote || item.text || item.content }, isHe);
  }

  const author = escapeHtmlAp(item.author) || (isHe ? 'מקור חיצוני' : 'External Source');
  const handle = escapeHtmlAp(item.handle) || '';
  const safeLink = escapeHtmlAp(rawLink);
  const context = escapeHtmlAp(item.context || '');
  const mediaUrl = escapeHtmlAp(item.mediaUrl || item.image || '');

  if (isRealGithubRepo) {
    const repoMatch = rawLink.match(/github\.com\/([^\/]+\/[^\/?#]+)/);
    const repoName = escapeHtmlAp(repoMatch ? repoMatch[1] : 'github/repository');
    const badgeLabel = context.toLowerCase().includes('release') ? 'Release' : 'Repository';

    return `
      <div class="article-social-quote quote-github my-4">
        <div class="social-quote-header">
          <div class="social-quote-repo">
            <i class="bi bi-github" style="font-size:1.3rem; color:#e6edf3;"></i>
            <span>${repoName}</span>
          </div>
          <span class="social-quote-badge">${badgeLabel}</span>
        </div>
        <div class="social-quote-body">${quote}</div>
        ${mediaUrl ? `<div class="social-quote-media"><img src="${mediaUrl}" alt="${repoName}" loading="lazy" onerror="this.parentElement.style.display='none'"></div>` : ''}
        <div class="social-quote-footer">
          <span class="text-muted small"><i class="bi bi-git me-1"></i>GitHub</span>
          <a href="${safeLink}" target="_blank" rel="noopener noreferrer" class="social-quote-btn">
            <i class="bi bi-box-arrow-up-right"></i> <span>${isHe ? 'צפה ב-GitHub' : 'View on GitHub'}</span>
          </a>
        </div>
      </div>
    `;
  }

  if (isRealYoutube) {
    let videoId = '';
    if (rawLink.includes('v=')) {
      videoId = rawLink.split('v=')[1]?.split('&')[0] || '';
    } else if (rawLink.includes('youtu.be/')) {
      videoId = rawLink.split('youtu.be/')[1]?.split('?')[0] || '';
    }
    const cleanVid = videoId.replace(/[^A-Za-z0-9_-]/g, '');
    const thumbUrl = mediaUrl || (cleanVid ? `https://img.youtube.com/vi/${cleanVid}/hqdefault.jpg` : '');

    return `
      <div class="article-social-quote quote-youtube my-4">
        <div class="social-quote-header">
          <div class="social-quote-avatar-wrapper">
            <div class="social-quote-avatar d-flex align-items-center justify-content-center fw-bold" style="background:#ff0000; color:#fff; font-size:1.1rem;">
              <i class="bi bi-youtube"></i>
            </div>
            <div class="social-quote-author-info">
              <span class="social-quote-name">${author}</span>
              <span class="social-quote-handle">${context || 'YouTube'}</span>
            </div>
          </div>
          <i class="bi bi-youtube social-quote-platform-icon text-danger"></i>
        </div>
        <div class="social-quote-body">${quote}</div>
        ${thumbUrl ? `
        <div class="social-quote-video-wrapper">
          <a href="${safeLink}" target="_blank" rel="noopener noreferrer" style="display:block; position:relative;">
            <img src="${thumbUrl}" alt="${author}" class="social-quote-video-thumb" loading="lazy" onerror="this.parentElement.style.display='none'">
            <div class="social-quote-play-overlay"><i class="bi bi-play-fill"></i></div>
          </a>
        </div>` : ''}
        <div class="social-quote-footer">
          <span class="text-muted small">${isHe ? 'וידאו מקושר' : 'Referenced Video'}</span>
          <a href="${safeLink}" target="_blank" rel="noopener noreferrer" class="social-quote-btn">
            <i class="bi bi-youtube"></i> <span>${isHe ? 'צפה ב-YouTube' : 'Watch on YouTube'}</span>
          </a>
        </div>
      </div>
    `;
  }

  if (isRealLinkedinPost) {
    return `
      <div class="article-social-quote quote-linkedin my-4">
        <div class="social-quote-header">
          <div class="social-quote-avatar-wrapper">
            <div class="social-quote-avatar d-flex align-items-center justify-content-center fw-bold" style="background:#0a66c2; color:#fff;">${author.charAt(0)}</div>
            <div class="social-quote-author-info">
              <span class="social-quote-name">${author}</span>
              ${context ? `<span class="social-quote-handle">${context}</span>` : ''}
            </div>
          </div>
          <i class="bi bi-linkedin social-quote-platform-icon"></i>
        </div>
        <div class="social-quote-body">"${quote}"</div>
        <div class="social-quote-footer pt-2 d-flex align-items-center justify-content-between">
          <span class="text-muted small">${isHe ? 'פוסט מקושר בלינקדאין' : 'Referenced LinkedIn Post'}</span>
          <a href="${safeLink}" target="_blank" rel="noopener noreferrer" class="social-quote-btn">
            <i class="bi bi-box-arrow-up-right"></i> <span>${isHe ? 'צפה בפוסט המקורי' : 'View Post'}</span>
          </a>
        </div>
      </div>
    `;
  }

  // Verified real /status/\d+ X post (no fake blue check, no stock portrait)
  return `
    <div class="article-social-quote quote-x my-4">
      <div class="social-quote-header">
        <div class="social-quote-avatar-wrapper">
          <div class="social-quote-avatar d-flex align-items-center justify-content-center fw-bold text-white" style="background:#111827;"><i class="bi bi-twitter-x"></i></div>
          <div class="social-quote-author-info">
            <div class="social-quote-name"><span>${author}</span></div>
            ${handle ? `<span class="social-quote-handle">${handle}</span>` : ''}
          </div>
        </div>
        <i class="bi bi-twitter-x social-quote-platform-icon"></i>
      </div>
      <div class="social-quote-body">${quote}</div>
      <div class="social-quote-footer">
        <div class="social-quote-context">
          <span>${context || (isHe ? 'פוסט מקושר ב-𝕏' : 'Referenced Post on 𝕏')}</span>
        </div>
        <a href="${safeLink}" target="_blank" rel="noopener noreferrer" class="social-quote-btn">
          <i class="bi bi-twitter-x"></i> <span>${isHe ? 'צפה בפוסט המקורי' : 'View Original Post'}</span>
        </a>
      </div>
    </div>
  `;
}

// Render Primary Sources & References Card (ONLY when real sources exist)
function renderSourcesBox(sources, isHe) {
  const list = Array.isArray(sources)
    ? sources.filter(src => src && typeof src.url === 'string' && /^https?:\/\//i.test(src.url.trim()))
    : [];

  if (list.length === 0) return '';

  let listHtml = '';
  list.forEach(src => {
    const title = escapeHtmlAp(src.title || src.url);
    const url = escapeHtmlAp(src.url.trim());
    const publisher = escapeHtmlAp(src.publisher || src.domain || (isHe ? 'מקור חיצוני' : 'Primary Source'));
    listHtml += `
      <li class="article-source-item">
        <a href="${url}" target="_blank" rel="noopener noreferrer" class="article-source-link">
          <i class="bi bi-link-45deg"></i>
          <span>${title}</span>
          <i class="bi bi-box-arrow-up-right small"></i>
        </a>
        <span class="article-source-publisher">${publisher}</span>
      </li>
    `;
  });

  return `
    <div class="article-sources-card mt-4 mb-4">
      <div class="article-sources-header">
        <i class="bi bi-journal-text text-danger"></i>
        <span>${isHe ? 'מקורות וסימוכין נוספים' : 'Sources & Primary References'}</span>
      </div>
      <ul class="article-sources-list">
        ${listHtml}
      </ul>
    </div>
  `;
}

// Format raw text or markdown into styled paragraphs and subheadings with safe ad slots and in-article social embeds

// DOMPurify-style allowlist sanitizer for article HTML from Firestore (stored-XSS hardening).
// Keeps standard formatting tags, drops scripts/iframes/handlers and unsafe URL schemes.
function sanitizeArticleHtml(html) {
  var ALLOWED_TAGS = { p:1, div:1, span:1, h1:1, h2:1, h3:1, h4:1, h5:1, h6:1, ul:1, ol:1, li:1,
    strong:1, em:1, b:1, i:1, u:1, s:1, a:1, blockquote:1, q:1, cite:1, code:1, pre:1,
    img:1, figure:1, figcaption:1, table:1, thead:1, tbody:1, tfoot:1, tr:1, td:1, th:1,
    hr:1, br:1, small:1, mark:1, sub:1, sup:1, dl:1, dt:1, dd:1, caption:1 };
  var DROP_WITH_CONTENT = { script:1, style:1, iframe:1, object:1, embed:1, form:1, input:1,
    button:1, select:1, textarea:1, link:1, meta:1, svg:1, math:1, video:1, audio:1, source:1,
    noscript:1, template:1, frame:1, frameset:1, applet:1, base:1 };
  var GLOBAL_ATTRS = { 'class':1, title:1, dir:1, lang:1 };
  var TAG_ATTRS = {
    a: { href:1, target:1, rel:1, title:1 },
    img: { src:1, alt:1, width:1, height:1, loading:1 },
    td: { colspan:1, rowspan:1 }, th: { colspan:1, rowspan:1, scope:1 }, ol: { start:1, type:1 }
  };
  function safeUrl(v) {
    if (!v) return false;
    var t = String(v).replace(/[\s\u0000-\u001F]+/g, '').toLowerCase();
    return /^(https?:|mailto:|tel:|\/|#|\.)/.test(t);
  }
  function scrubNode(node) {
    if (node.nodeType !== 1) return;
    var tag = node.tagName.toLowerCase();
    if (DROP_WITH_CONTENT[tag]) { node.remove(); return; }
    if (!ALLOWED_TAGS[tag]) {
      // unwrap: keep children, drop the unknown tag
      var parent = node.parentNode;
      while (node.firstChild) parent.insertBefore(node.firstChild, node);
      parent.removeChild(node);
      return;
    }
    var allowed = Object.assign({}, GLOBAL_ATTRS, TAG_ATTRS[tag] || {});
    Array.prototype.slice.call(node.attributes).forEach(function (attr) {
      var name = attr.name.toLowerCase();
      var val = attr.value || '';
      if (name.indexOf('on') === 0) { node.removeAttribute(attr.name); return; }
      if (name === 'style') {
        if (/expression|javascript:|vbscript:|behavior\s*:/i.test(val)) node.removeAttribute(attr.name);
        return; // inline styles allowed for article formatting
      }
      if (!allowed[name]) { node.removeAttribute(attr.name); return; }
      if ((name === 'href' || name === 'src') && !safeUrl(val)) node.removeAttribute(attr.name);
    });
    if (tag === 'a' && node.getAttribute('target') === '_blank') node.setAttribute('rel', 'noopener noreferrer');
  }
  var doc = new DOMParser().parseFromString('<div id="sanitize-root">' + html + '</div>', 'text/html');
  var root = doc.getElementById('sanitize-root');
  var walker = doc.createTreeWalker(root, 1 /* ELEMENT_NODE */);
  var el;
  var toScrub = [];
  while ((el = walker.nextNode())) toScrub.push(el);
  toScrub.forEach(scrubNode);
  return root.innerHTML;
}

function formatArticleBody(content, isHe, socialMentions = []) {
  content = sanitizeArticleHtml(String(content || ''));
  if (!content) {
    return `<p>${isHe ? 'תוכן הכתבה בטעינה...' : 'Article content loading...'}</p>`;
  }

  // If content is already HTML with <p> tags
  if (content.includes('<p>') || content.includes('<div>')) {
    let pTags = content.split(/<\/p>/i);
    if (pTags.length >= 3 && Array.isArray(socialMentions) && socialMentions.length > 0) {
      let resultHtml = '';
      let embedIndex = 0;
      pTags.forEach((pPart, idx) => {
        if (!pPart.trim()) return;
        resultHtml += pPart + '</p>';

        // Inject 1st social embed after paragraph 2
        if (idx === 1 && socialMentions[embedIndex]) {
          resultHtml += renderSingleSocialEmbed(socialMentions[embedIndex], isHe);
          embedIndex++;
        }

        // Inject In-article Ad after paragraph 3 (if 5+ paragraphs)
        if (idx === 2 && pTags.length >= 5) {
          resultHtml += `
            <div class="ad-unit ad-in-article my-4">
              <span class="ad-label">${isHe ? 'תוכן ממומן' : 'ADVERTISEMENT'}</span>
              <ins class="adsbygoogle"
                   style="display:block; text-align:center;"
                   data-ad-layout="in-article"
                   data-ad-format="fluid"
                   data-ad-client="ca-pub-8142734137865758"
                   data-ad-slot="6948572103"></ins>
            </div>
          `;
        }

        // Inject 2nd social embed after paragraph 4
        if (idx === 3 && socialMentions[embedIndex]) {
          resultHtml += renderSingleSocialEmbed(socialMentions[embedIndex], isHe);
          embedIndex++;
        }
      });

      while (embedIndex < socialMentions.length) {
        resultHtml += renderSingleSocialEmbed(socialMentions[embedIndex], isHe);
        embedIndex++;
      }

      return resultHtml;
    }
    return content;
  }

  // Markdown blocks handling
  const blocks = content.split(/\n\n+/);
  let pCount = 0;
  let adInserted = false;
  let embedIndex = 0;
  let output = '';

  blocks.forEach((block, idx) => {
    const trimmed = block.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('## ')) {
      output += `<h2 class="mt-4 mb-3 fw-bold" style="font-family:var(--font-display); font-size:1.65rem; color:var(--text-main);">${trimmed.replace('## ', '')}</h2>`;
      return;
    }
    if (trimmed.startsWith('### ')) {
      output += `<h3 class="mt-3 mb-2 fw-bold" style="font-size:1.35rem; color:var(--text-main);">${trimmed.replace('### ', '')}</h3>`;
      return;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const items = trimmed.split('\n').map(li => `<li>${li.replace(/^[-*]\s+/, '')}</li>`).join('');
      output += `<ul class="my-3 ps-4">${items}</ul>`;
      return;
    }

    pCount++;
    output += `<p class="mb-4" style="line-height:1.8;">${trimmed}</p>`;

    // Embed 1 after paragraph 2
    if (pCount === 2 && Array.isArray(socialMentions) && socialMentions[embedIndex]) {
      output += renderSingleSocialEmbed(socialMentions[embedIndex], isHe);
      embedIndex++;
    }

    // Ad after paragraph 3
    const nextBlock = blocks[idx + 1] ? blocks[idx + 1].trim() : '';
    const isNextHeading = nextBlock.startsWith('##') || nextBlock.startsWith('###');
    if (pCount === 3 && !adInserted && blocks.length >= 5 && !isNextHeading) {
      adInserted = true;
      output += `
        <div class="ad-unit ad-in-article my-4">
          <span class="ad-label">${isHe ? 'תוכן ממומן' : 'ADVERTISEMENT'}</span>
          <ins class="adsbygoogle"
               style="display:block; text-align:center;"
               data-ad-layout="in-article"
               data-ad-format="fluid"
               data-ad-client="ca-pub-8142734137865758"
               data-ad-slot="6948572103"></ins>
        </div>
      `;
    }

    // Embed 2 after paragraph 4
    if (pCount === 4 && Array.isArray(socialMentions) && socialMentions[embedIndex]) {
      output += renderSingleSocialEmbed(socialMentions[embedIndex], isHe);
      embedIndex++;
    }
  });

  while (Array.isArray(socialMentions) && embedIndex < socialMentions.length) {
    output += renderSingleSocialEmbed(socialMentions[embedIndex], isHe);
    embedIndex++;
  }

  return output;
}

// Render tag badges
function renderTags(tags, isHe) {
  if (!Array.isArray(tags) || tags.length === 0) {
    return `<span class="badge badge-ai">#Tech</span><span class="badge badge-dev">#AI</span>`;
  }
  return tags.map(t => `<span class="badge badge-ai">#${escapeHtmlAp(t)}</span>`).join(' ');
}

// Update title, meta tags, and open graph
function updatePageMetadata(article, isHe) {
  const title = article.title ? `${article.title} — TrendingTech Daily` : 'TrendingTech Daily';
  document.title = title;

  const desc = article.excerpt || article.summary || (isHe ? 'חדשות טכנולוגיה, בינה מלאכותית ושוק ההון בעברית' : 'Latest technology dispatches and analysis');
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', desc);

  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute('content', title);

  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) ogDesc.setAttribute('content', desc);
}

// Web Speech API: Real Read Aloud
let isSpeaking = false;
function setupReadAloud(article, isHe) {
  const readBtn = document.getElementById('read-aloud-btn');
  if (!readBtn) return;

  if (!('speechSynthesis' in window)) {
    readBtn.style.display = 'none';
    return;
  }

  window.speechSynthesis.cancel();
  isSpeaking = false;

  readBtn.onclick = function() {
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      isSpeaking = false;
      readBtn.classList.remove('btn-danger');
      readBtn.classList.add('btn-outline-danger');
      readBtn.innerHTML = `<i class="bi bi-volume-up"></i> <span>${isHe ? 'האזנה (קריינות AI)' : 'Listen (AI Voice)'}</span>`;
      return;
    }

    const fullText = (article.title || '') + '. ' + (article.excerpt || '') + '. ' + (article.content || '').replace(/<[^>]*>?/gm, '');
    const cleanText = fullText.slice(0, 3000);
    const utterance = new SpeechSynthesisUtterance(cleanText);

    utterance.lang = isHe ? 'he-IL' : 'en-US';
    utterance.rate = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = voices.find(v => isHe ? (v.lang.startsWith('he') || v.lang.startsWith('iw')) : v.lang.startsWith('en'));
    if (matchedVoice) utterance.voice = matchedVoice;

    utterance.onstart = () => {
      isSpeaking = true;
      readBtn.classList.remove('btn-outline-danger');
      readBtn.classList.add('btn-danger');
      readBtn.innerHTML = `<i class="bi bi-pause-fill"></i> <span>${isHe ? 'הפסק הקראה' : 'Pause Audio'}</span>`;
    };

    utterance.onend = () => {
      isSpeaking = false;
      readBtn.classList.remove('btn-danger');
      readBtn.classList.add('btn-outline-danger');
      readBtn.innerHTML = `<i class="bi bi-volume-up"></i> <span>${isHe ? 'האזנה (קריינות AI)' : 'Listen (AI Voice)'}</span>`;
    };

    utterance.onerror = () => {
      isSpeaking = false;
      readBtn.classList.remove('btn-danger');
      readBtn.classList.add('btn-outline-danger');
      readBtn.innerHTML = `<i class="bi bi-volume-up"></i> <span>${isHe ? 'האזנה (קריינות AI)' : 'Listen (AI Voice)'}</span>`;
    };

    window.speechSynthesis.speak(utterance);
  };
}

// Social Share Handlers
function setupShareButtons(article) {
  const title = encodeURIComponent(article.title || 'TrendingTech Daily Article');
  const url = encodeURIComponent(window.location.href);

  const twitterBtn = document.getElementById('share-twitter');
  if (twitterBtn) twitterBtn.href = `https://twitter.com/intent/tweet?text=${title}&url=${url}`;

  const linkedinBtn = document.getElementById('share-linkedin');
  if (linkedinBtn) linkedinBtn.href = `https://www.linkedin.com/sharing/share-offsite/?url=${url}`;

  const fbBtn = document.getElementById('share-facebook');
  if (fbBtn) fbBtn.href = `https://www.facebook.com/sharer/sharer.php?u=${url}`;

  const copyBtn = document.getElementById('share-copy-link');
  const copyFeedback = document.getElementById('copy-link-feedback');
  if (copyBtn) {
    copyBtn.onclick = () => {
      navigator.clipboard.writeText(window.location.href).then(() => {
        if (copyFeedback) {
          copyFeedback.style.display = 'inline';
          setTimeout(() => { copyFeedback.style.display = 'none'; }, 3000);
        }
      }).catch(() => {});
    };
  }
}

// Comment Form Handler
function setupCommentForm(article, isHe) {
  const form = document.getElementById('comment-form');
  const textArea = document.getElementById('comment-text');
  const submitBtn = document.getElementById('comment-submit-btn');
  const feedback = document.getElementById('comment-feedback');
  if (!form || !textArea) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const commentText = textArea.value.trim();
    if (!commentText) return;

    const firestoreDb = window.db || (typeof db !== 'undefined' ? db : null);
    if (!firestoreDb) return;

    const user = (typeof auth !== 'undefined' && auth.currentUser) ? auth.currentUser : null;

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> ${isHe ? 'מפרסם...' : 'Posting...'}`;
    }

    try {
      const commentData = {
        text: commentText,
        userId: user ? user.uid : 'reader_' + Date.now(),
        displayName: user ? (user.displayName || (isHe ? 'קורא/ת' : 'Reader')) : (isHe ? 'קורא/ת' : 'Reader'),
        timestamp: firebase.firestore.FieldValue ? firebase.firestore.FieldValue.serverTimestamp() : new Date(),
        articleId: article.id,
        articleSlug: article.slug || ''
      };

      const targetCol = isHe ? 'he_articles' : 'articles';
      await firestoreDb.collection(targetCol).doc(article.id).collection('comments').add(commentData);

      textArea.value = '';
      if (feedback) {
        feedback.textContent = isHe ? 'התגובה פורסמה בהצלחה!' : 'Comment posted successfully!';
        feedback.className = 'small ms-2 text-success';
        setTimeout(() => { feedback.textContent = ''; }, 4000);
      }

      loadComments(article.id);
    } catch (err) {
      console.warn('Comment post error:', err);
      if (feedback) {
        feedback.textContent = isHe ? 'שגיאה בפרסום התגובה.' : 'Error posting comment.';
        feedback.className = 'small ms-2 text-danger';
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = isHe ? 'פרסם תגובה' : 'Post Comment';
      }
    }
  });
}

// Load comments list
async function loadComments(articleId) {
  const listContainer = document.getElementById('comments-list');
  if (!listContainer) return;

  const isHe = window.location.pathname.startsWith('/he') || document.documentElement.getAttribute('dir') === 'rtl';
  const firestoreDb = window.db || (typeof db !== 'undefined' ? db : null);

  if (!firestoreDb || !articleId) {
    listContainer.innerHTML = `<p class="text-muted small">${isHe ? 'היה הראשון להגיב לכתבה זו!' : 'Be the first to share your thoughts on this story!'}</p>`;
    return;
  }

  try {
    const targetCol = isHe ? 'he_articles' : 'articles';
    const snap = await firestoreDb.collection(targetCol).doc(articleId).collection('comments')
      .orderBy('timestamp', 'desc')
      .limit(30)
      .get();

    if (snap.empty) {
      listContainer.innerHTML = `<p class="text-muted small">${isHe ? 'היה הראשון להגיב לכתבה זו!' : 'Be the first to share your thoughts on this story!'}</p>`;
      return;
    }

    let html = '';
    snap.forEach(doc => {
      const data = doc.data();
      const name = escapeHtmlAp(data.displayName || (isHe ? 'קורא/ת' : 'Reader'));
      const text = escapeHtmlAp(data.text || '');
      const date = escapeHtmlAp(data.timestamp?.toDate ? data.timestamp.toDate().toLocaleDateString(isHe ? 'he-IL' : 'en-US') : (isHe ? 'עכשיו' : 'Just now'));

      html += `
        <div class="p-3 rounded" style="background:var(--bg-surface); border:1px solid var(--border-color);">
          <div class="d-flex align-items-center justify-content-between mb-2">
            <span class="fw-bold text-main" style="font-size:0.9rem;">${name}</span>
            <span style="font-family:var(--font-mono); font-size:0.75rem; color:var(--text-muted);">${date}</span>
          </div>
          <p class="mb-0" style="font-size:0.925rem; color:var(--text-secondary); line-height:1.6;">${text}</p>
        </div>
      `;
    });

    listContainer.innerHTML = html;
  } catch (e) {
    listContainer.innerHTML = `<p class="text-muted small">${isHe ? 'היה הראשון להגיב לכתבה זו!' : 'Be the first to share your thoughts on this story!'}</p>`;
  }
}

// Load related articles
async function loadRelatedArticles(category, currentArticleId, isHe) {
  const container = document.getElementById('related-articles-list');
  const section = document.getElementById('related-articles-container');
  if (!container || !section) return;

  const firestoreDb = window.db || (typeof db !== 'undefined' ? db : null);
  if (!firestoreDb) return;

  try {
    const targetCol = isHe ? 'he_articles' : 'articles';
    const snap = await firestoreDb.collection(targetCol)
      .orderBy('createdAt', 'desc')
      .limit(6)
      .get();

    if (snap.empty) {
      section.style.display = 'none';
      return;
    }

    let html = '';
    let count = 0;
    snap.forEach(doc => {
      if (doc.id === currentArticleId || count >= 3) return;
      const d = doc.data();
      const title = escapeHtmlAp(d.title) || (isHe ? 'כתבה קשורה' : 'Related Article');
      const author = escapeHtmlAp(sanitizeEditorialAuthorAp(d.author, isHe));
      const image = escapeHtmlAp(d.featuredImage) || 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=600&auto=format&fit=crop&q=80';
      const link = getArticleCleanUrl({ id: doc.id, slug: d.slug, category: d.category }, isHe);
      const cat = resolveCategoryDisplayName(d.category, isHe, d);
      count++;

      html += `
        <article class="card h-100" style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:var(--radius-md); overflow:hidden;">
          <div style="position:relative; width:100%; height:180px; overflow:hidden; background:#111319;">
            <a href="${link}" style="display:block; width:100%; height:100%;">
              <img src="${image}" alt="${title}" style="width:100%; height:100%; object-fit:cover; display:block;" decoding="async" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=600&auto=format&fit=crop&q=80';" />
            </a>
            <span class="badge badge-ai" style="position:absolute; bottom:8px; inset-inline-start:8px;">${cat}</span>
          </div>
          <div class="card-body p-3">
            <h4 style="font-family:var(--font-heading); font-size:1.05rem; font-weight:800; line-height:1.35; margin-bottom:0.5rem;">
              <a href="${link}" style="color:var(--text-main); text-decoration:none;">${title}</a>
            </h4>
            <span class="text-muted" style="font-size:0.75rem; font-family:var(--font-mono);">${author}</span>
          </div>
        </article>
      `;
    });

    if (count > 0) {
      container.innerHTML = html;
      section.style.display = 'block';
    } else {
      section.style.display = 'none';
    }
  } catch (e) {
    section.style.display = 'none';
  }
}

// Load sidebar trending articles & categories
async function loadSidebarTrending(isHe) {
  const container = document.getElementById('trending-articles-list') || document.getElementById('sidebar-trending-list');
  if (!container) return;

  const firestoreDb = window.db || (typeof db !== 'undefined' ? db : null) || (typeof firebase !== 'undefined' && firebase.firestore ? firebase.firestore() : null);
  if (!firestoreDb) return;

  try {
    const targetCol = isHe ? 'he_articles' : 'articles';
    let snap = await firestoreDb.collection(targetCol)
      .orderBy('createdAt', 'desc')
      .limit(5)
      .get();

    if (snap.empty) {
      snap = await firestoreDb.collection(targetCol).limit(5).get();
    }
    if (snap.empty) return;

    let html = '';
    let idx = 0;
    snap.forEach((doc) => {
      const d = doc.data();
      if (d.published === false || idx >= 5) return;
      idx++;
      const title = escapeHtmlAp(d.title) || (isHe ? 'ידיעה טכנולוגית' : 'Tech Story');
      const link = getArticleCleanUrl({ id: doc.id, slug: d.slug, category: d.category }, isHe);
      const num = `0${idx}`;

      html += `
        <li class="d-flex align-items-start gap-2 mb-2 pb-2 border-bottom" style="border-color:var(--border-color) !important;">
          <span style="font-family:var(--font-mono); font-weight:800; font-size:1.05rem; color:var(--accent-red); line-height:1.2; flex-shrink:0;">${num}</span>
          <a href="${link}" style="color:var(--text-main); font-size:0.875rem; font-weight:600; text-decoration:none; line-height:1.38; display:block;">
            ${title}
          </a>
        </li>
      `;
    });

    if (html) container.innerHTML = html;
  } catch (e) {}
}

function loadSidebarCategories(isHe) {
  const list = document.getElementById('categories-list');
  if (!list) return;
  const items = isHe
    ? [
        { name: 'בינה מלאכותית', href: '/he/ai', badge: 'AI', cls: 'badge-ai' },
        { name: 'כלי פיתוח וקוד', href: '/he/dev', badge: 'DEV', cls: 'badge-dev' },
        { name: 'מחשוב ושבבים', href: '/he/computing', badge: '2nm', cls: 'badge-chips' },
        { name: 'סייבר ואבטחה', href: '/he/cybersecurity', badge: 'SEC', cls: 'badge-security' },
        { name: 'שוק ההון ומניות', href: '/he/shuk-hon', badge: 'LIVE', cls: 'badge-purple' },
      ]
    : [
        { name: 'Artificial Intelligence', href: '/ai', badge: 'AI', cls: 'badge-ai' },
        { name: 'Developer Tools', href: '/dev', badge: 'DEV', cls: 'badge-dev' },
        { name: 'Computing & Silicon', href: '/computing', badge: '2nm', cls: 'badge-chips' },
        { name: 'Cybersecurity', href: '/cybersecurity', badge: 'SEC', cls: 'badge-security' },
        { name: 'Tech Equities', href: '/stock-data', badge: 'LIVE', cls: 'badge-purple' },
      ];
  list.innerHTML = items.map(it => `
    <li>
      <a href="${it.href}" class="d-flex justify-content-between align-items-center py-1" style="text-decoration:none;">
        <span class="text-main fw-semibold" style="font-size:0.875rem;">${it.name}</span>
        <span class="badge ${it.cls}">${it.badge}</span>
      </a>
    </li>
  `).join('');
}

// Fallback Article
function getFallbackArticle(slug, isHe) {
  return isHe ? {
    id: 'reasoning-models-advancements-he',
    title: 'הדור הבא של מודלי היסק: שילוב חשיבה רב-שלבית וסוכנים אוטונומיים',
    excerpt: 'ניתוח מעמיק של התפתחות מודלי שפה מתקדמים, הרצת חישובים בזמן מבחן והשפעתם על שוק התוכנה והתשתיות.',
    content: `## מהפכת מודלי ההיסק והסוכנים האוטונומיים

בשנה האחרונה אנו עדים למעבר דרמטי מאימון מודלי שפה קלאסיים (Pre-training scaling) לעבר הגדלת כושר החישוב בזמן הפעולה (Inference-time compute). שיטה זו מאפשרת למודלים לחשוב, לבצע בדיקות עצמיות, לבקר את תוצריהם ולתקן באגים לפני שהם מציגים תשובה למשתמש.

### נקודות מפתח בניתוח הארכיטקטורה:
- **סוכנים אוטונומיים רב-שלביים**: יכולת פירוק בעיות מורכבות לרצף פעולות עצמאי.
- **פרוטוקול MCP (Model Context Protocol)**: סטנדרט פתוח לחיבור מודלי שפה למאגרי מידע, כלי פיתוח וממשקי API מאובטחים.
- **יעילות חישובית ותשתיות**: אופטימיזציה של מעבדים גרפיים (GPUs) ושבבים ייעודיים להרצת מודלי היסק במהירות שיא.

ההתקדמות הזו מסמנת את תחילתו של עידן חדש שבו סוכני בינה מלאכותית אינם רק עונים על שאלות, אלא מתכננים, כותבים קוד ומבצעים משימות שלמות באופן עצמאי.`,
    author: 'דסק המערכת',
    category: 'ai-models',
    tags: ['בינה מלאכותית', 'מודלי היסק', 'סוכנים אוטונומיים', 'MCP'],
    readingTimeMinutes: 6,
    featuredImage: 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=1200&auto=format&fit=crop&q=80'
  } : {
    id: 'multimodal-reasoning-architectures',
    title: 'Multimodal Reasoning Architectures: Test-Time Compute and the Next Frontier of AI',
    excerpt: 'An architectural investigation into inference-time scaling, chain-of-thought verification, and autonomous agent workflows.',
    content: `## The Shift Toward Test-Time Compute

The artificial intelligence landscape is witnessing an architectural paradigm shift from raw pretraining parameter scaling to test-time compute optimization. By allowing models to allocate reasoning tokens dynamically, foundation systems achieve unprecedented accuracy in code generation, mathematics, and agentic orchestration.

### Key Architectural Shifts:
- **Autonomous Tool-Calling Swarms**: Multi-agent coordination mechanisms capable of breaking down complex engineering tasks into self-healing execution runs.
- **Model Context Protocol (MCP)**: Open standardization for connecting foundation models to enterprise databases, internal tooling, and IDE environments.
- **Silicon Acceleration**: Next-generation semiconductor packaging tailored for low-latency reasoning token throughput.`,
    author: 'TrendingTech Editorial Desk',
    category: 'ai-models',
    tags: ['AI', 'Reasoning Models', 'Autonomous Agents', 'Silicon'],
    readingTimeMinutes: 6,
    featuredImage: 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=1200&auto=format&fit=crop&q=80'
  };
}

// Auto-run on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  const isHe = window.location.pathname.startsWith('/he') || document.documentElement.getAttribute('dir') === 'rtl';
  loadSidebarCategories(isHe);
  loadArticle(articleInfo);
});