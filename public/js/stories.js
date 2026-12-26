// js/stories.js — Live Auto-Updating Editorial Stories Engine for TrendingTech Daily (EN & HE)
// Pulls the latest live published articles directly from Firestore REST API
// (zero broken Unsplash thumbnails, zero stale hardcoded titles, instant load).
(function () {
  'use strict';

  var PROJECT_ID = 'trendingtech-daily';
  var RUN_QUERY_URL = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID + '/databases/(default)/documents:runQuery';
  var LEGACY_CAT_MAP = {
    o2EUdZWBkGHIt4wPqHQj: 'ai',
    xVFGnQ5Dl69ax7zpumKb: 'computing',
    '87XGkoj2MILKxDUIevHj': 'markets',
    eO8mkIWvuVKYlovLnWh7: 'startups',
    SxITT4djiI0ok6WHE2io: 'chips',
    yC9gB7sJVxTMUIMoovwB: 'cybersecurity',
    xQkWIa01VBVxjw6aG3aE: 'gadgets',
    technology: 'ai',
    security: 'cybersecurity',
    'stock-market': 'markets',
    websites: 'chips',
    world: 'top-stories',
  };

  var storiesData = [];
  var currentIndex = 0;
  var progressTimer = null;
  var STORY_DURATION_MS = 7000;

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function decodeVal(v) {
    if (!v || typeof v !== 'object') return '';
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('timestampValue' in v) return v.timestampValue;
    return '';
  }

  function normalizeCategory(raw) {
    if (!raw) return 'ai';
    var s = String(raw).trim();
    if (LEGACY_CAT_MAP[s]) return LEGACY_CAT_MAP[s];
    if (/^[A-Za-z0-9_-]{16,}$/.test(s)) return 'ai';
    var norm = s.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    return LEGACY_CAT_MAP[norm] || norm || 'ai';
  }

  function shortLabel(title) {
    if (!title) return 'Trending';
    var clean = String(title).replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
    var words = clean.split(/\s+/).slice(0, 2).join(' ');
    return words.length > 15 ? words.slice(0, 14) + '…' : words;
  }

  function buildArticleUrl(item, isHe) {
    var cat = normalizeCategory(item.category);
    var slug = item.slug || item.id;
    return (isHe ? '/he/' : '/') + encodeURIComponent(cat) + '/' + encodeURIComponent(slug);
  }

  async function fetchLiveStories(isHe) {
    var collection = isHe ? 'he_articles' : 'articles';
    var resp = await fetch(RUN_QUERY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: collection }],
          orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
          limit: 10,
        },
      }),
    });
    if (!resp.ok) throw new Error('Firestore HTTP ' + resp.status);
    var rows = await resp.json();
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var doc = rows[i] && rows[i].document;
      if (!doc || !doc.fields) continue;
      var f = doc.fields;
      var parts = String(doc.name || '').split('/');
      var id = parts[parts.length - 1];
      var published = 'published' in f ? decodeVal(f.published) : true;
      if (published === false) continue;

      var title = decodeVal(f.title);
      if (!title) continue;
      var excerpt = decodeVal(f.excerpt) || decodeVal(f.summary) || '';
      var img = decodeVal(f.featuredImage) || decodeVal(f.imageUrl) || decodeVal(f.image) || '';
      if (img && img.charAt(0) === '/') img = window.location.origin + img;
      var cat = normalizeCategory(decodeVal(f.category));
      var slug = decodeVal(f.slug) || id;
      var video = decodeVal(f.featuredVideo) || decodeVal(f.videoUrl) || '';

      out.push({
        id: id,
        slug: slug,
        category: cat,
        title: title,
        shortTitle: shortLabel(title),
        excerpt: excerpt,
        thumbnail: img || '/apple-touch-icon.png',
        videoSrc: video,
        url: buildArticleUrl({ id: id, slug: slug, category: cat }, isHe),
        badge: out.length === 0 ? (isHe ? 'חדש' : 'LIVE') : (out.length === 1 ? (isHe ? 'חם' : 'NEW') : ''),
      });
      if (out.length >= 8) break;
    }
    return out;
  }

  function injectViewerStyles() {
    if (document.getElementById('ttd-story-viewer-styles')) return;
    var style = document.createElement('style');
    style.id = 'ttd-story-viewer-styles';
    style.textContent = [
      '.ttd-sv-backdrop{position:fixed;inset:0;background:rgba(5,7,12,0.92);backdrop-filter:blur(10px);z-index:99999;display:none;align-items:center;justify-content:center;padding:16px;}',
      '.ttd-sv-backdrop.open{display:flex;}',
      '.ttd-sv-card{position:relative;width:100%;max-width:420px;height:min(760px,90vh);background:#0c0f16;border:1px solid rgba(255,255,255,0.14);border-radius:20px;overflow:hidden;box-shadow:0 28px 80px rgba(0,0,0,0.75);display:flex;flex-direction:column;}',
      '.ttd-sv-bars{position:absolute;top:12px;left:12px;right:12px;display:flex;gap:5px;z-index:30;}',
      '.ttd-sv-bar{flex:1;height:3px;background:rgba(255,255,255,0.28);border-radius:999px;overflow:hidden;}',
      '.ttd-sv-bar-fill{height:100%;width:0%;background:#ffffff;border-radius:999px;}',
      '.ttd-sv-top{position:absolute;top:24px;left:14px;right:14px;display:flex;align-items:center;justify-content:space-between;z-index:30;gap:10px;}',
      '.ttd-sv-brand{display:flex;align-items:center;gap:9px;min-width:0;}',
      '.ttd-sv-brand img{width:34px;height:34px;border-radius:50%;border:2px solid #e63946;object-fit:cover;background:#090a0e;flex-shrink:0;}',
      '.ttd-sv-brand-txt{min-width:0;color:#fff;text-shadow:0 1px 6px rgba(0,0,0,0.85);}',
      '.ttd-sv-brand-name{font-size:0.86rem;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.ttd-sv-brand-cat{font-size:0.7rem;text-transform:uppercase;letter-spacing:0.08em;color:#fca5a5;font-weight:700;}',
      '.ttd-sv-close{width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,0.28);background:rgba(0,0,0,0.58);color:#fff;font-size:1.05rem;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;z-index:35;}',
      '.ttd-sv-close:hover{background:#e63946;border-color:#e63946;}',
      '.ttd-sv-media{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#090a0e;}',
      '.ttd-sv-scrim{position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,9,14,0.72) 0%,rgba(7,9,14,0.18) 38%,rgba(7,9,14,0.88) 72%,rgba(7,9,14,0.98) 100%);z-index:10;}',
      '.ttd-sv-body{position:absolute;left:20px;right:20px;bottom:22px;z-index:30;display:flex;flex-direction:column;gap:10px;color:#f8fafc;}',
      '.ttd-sv-title{font-size:1.35rem;font-weight:900;line-height:1.25;margin:0;color:#ffffff;}',
      '.ttd-sv-excerpt{font-size:0.9rem;line-height:1.5;color:#cbd5e1;margin:0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;}',
      '.ttd-sv-cta{display:inline-flex;align-items:center;justify-content:center;gap:8px;margin-top:4px;padding:12px 18px;border-radius:12px;background:#e63946;color:#fff !important;font-weight:800;font-size:0.92rem;text-decoration:none;box-shadow:0 8px 24px rgba(230,57,70,0.38);}',
      '.ttd-sv-cta:hover{background:#dc2626;}',
      '.ttd-sv-nav{position:absolute;top:72px;bottom:175px;left:0;right:0;display:flex;z-index:20;}',
      '.ttd-sv-nav-prev{width:38%;height:100%;cursor:pointer;}',
      '.ttd-sv-nav-next{width:62%;height:100%;cursor:pointer;}',
      '.story-card{cursor:pointer;transition:transform 0.16s ease;}',
      '.story-card:hover{transform:translateY(-2px);}',
      '.story-card.story-seen .story-avatar{opacity:0.65;filter:grayscale(0.25);}',
    ].join('');
    document.head.appendChild(style);
  }

  function ensureViewerModal(isHe) {
    injectViewerStyles();
    var existing = document.getElementById('ttd-story-viewer');
    if (existing) return existing;

    var old = document.getElementById('story-viewer-modal');
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var el = document.createElement('div');
    el.id = 'ttd-story-viewer';
    el.className = 'ttd-sv-backdrop';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('dir', isHe ? 'rtl' : 'ltr');
    el.innerHTML =
      '<div class="ttd-sv-card">' +
        '<div class="ttd-sv-bars" id="ttd-sv-bars"></div>' +
        '<div class="ttd-sv-top">' +
          '<div class="ttd-sv-brand">' +
            '<img src="/apple-touch-icon.png" alt="TrendingTech Daily">' +
            '<div class="ttd-sv-brand-txt">' +
              '<div class="ttd-sv-brand-name">TrendingTech Daily</div>' +
              '<div class="ttd-sv-brand-cat" id="ttd-sv-cat">AI</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="ttd-sv-close" id="ttd-sv-close" aria-label="Close">&times;</button>' +
        '</div>' +
        '<img class="ttd-sv-media" id="ttd-sv-img" alt="" />' +
        '<video class="ttd-sv-media" id="ttd-sv-video" playsinline muted style="display:none;"></video>' +
        '<div class="ttd-sv-scrim"></div>' +
        '<div class="ttd-sv-nav">' +
          '<div class="ttd-sv-nav-prev" id="ttd-sv-prev" title="Previous"></div>' +
          '<div class="ttd-sv-nav-next" id="ttd-sv-next" title="Next"></div>' +
        '</div>' +
        '<div class="ttd-sv-body">' +
          '<h3 class="ttd-sv-title" id="ttd-sv-title"></h3>' +
          '<p class="ttd-sv-excerpt" id="ttd-sv-excerpt"></p>' +
          '<a class="ttd-sv-cta" id="ttd-sv-cta" href="/">' + (isHe ? 'לקריאת הכתבה המלאה ←' : 'Read Full Story →') + '</a>' +
        '</div>' +
      '</div>';

    document.body.appendChild(el);

    el.addEventListener('click', function (e) {
      if (e.target === el) closeViewer();
    });
    document.getElementById('ttd-sv-close').addEventListener('click', closeViewer);
    document.getElementById('ttd-sv-prev').addEventListener('click', function () {
      showStory(currentIndex > 0 ? currentIndex - 1 : 0, isHe);
    });
    document.getElementById('ttd-sv-next').addEventListener('click', function () {
      if (currentIndex < storiesData.length - 1) showStory(currentIndex + 1, isHe);
      else closeViewer();
    });
    document.addEventListener('keydown', function (e) {
      if (!el.classList.contains('open')) return;
      if (e.key === 'Escape') closeViewer();
      else if (e.key === 'ArrowRight') {
        if (isHe) showStory(Math.max(0, currentIndex - 1), isHe);
        else if (currentIndex < storiesData.length - 1) showStory(currentIndex + 1, isHe);
        else closeViewer();
      } else if (e.key === 'ArrowLeft') {
        if (isHe) {
          if (currentIndex < storiesData.length - 1) showStory(currentIndex + 1, isHe);
          else closeViewer();
        } else showStory(Math.max(0, currentIndex - 1), isHe);
      }
    });

    return el;
  }

  function closeViewer() {
    clearInterval(progressTimer);
    progressTimer = null;
    var modal = document.getElementById('ttd-story-viewer');
    if (modal) modal.classList.remove('open');
    var vid = document.getElementById('ttd-sv-video');
    if (vid) { vid.pause(); vid.removeAttribute('src'); }
    document.body.style.overflow = '';
  }

  function showStory(idx, isHe) {
    if (!storiesData[idx]) return;
    currentIndex = idx;
    clearInterval(progressTimer);

    var story = storiesData[idx];
    var modal = ensureViewerModal(isHe);
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';

    // Mark seen in ribbon
    var card = document.querySelector('#stories-wrapper .story-card[data-story-index="' + idx + '"]');
    if (card) card.classList.add('story-seen');

    // Progress bars
    var bars = document.getElementById('ttd-sv-bars');
    bars.innerHTML = storiesData.map(function (_, i) {
      var w = i < idx ? '100%' : '0%';
      return '<div class="ttd-sv-bar"><div class="ttd-sv-bar-fill" id="ttd-sv-fill-' + i + '" style="width:' + w + ';"></div></div>';
    }).join('');

    document.getElementById('ttd-sv-cat').textContent = (story.category || 'AI').toUpperCase();
    document.getElementById('ttd-sv-title').textContent = story.title;
    document.getElementById('ttd-sv-excerpt').textContent = story.excerpt || '';
    var cta = document.getElementById('ttd-sv-cta');
    cta.href = story.url;

    var imgEl = document.getElementById('ttd-sv-img');
    var vidEl = document.getElementById('ttd-sv-video');
    if (story.videoSrc) {
      imgEl.style.display = 'none';
      vidEl.style.display = 'block';
      vidEl.src = story.videoSrc;
      vidEl.play().catch(function () {});
    } else {
      vidEl.pause();
      vidEl.style.display = 'none';
      imgEl.style.display = 'block';
      imgEl.src = story.thumbnail || '/apple-touch-icon.png';
      imgEl.onerror = function () { imgEl.src = '/apple-touch-icon.png'; };
    }

    var start = Date.now();
    var activeFill = document.getElementById('ttd-sv-fill-' + idx);
    progressTimer = setInterval(function () {
      var pct = Math.min(100, ((Date.now() - start) / STORY_DURATION_MS) * 100);
      if (activeFill) activeFill.style.width = pct + '%';
      if (pct >= 100) {
        clearInterval(progressTimer);
        if (currentIndex < storiesData.length - 1) showStory(currentIndex + 1, isHe);
        else closeViewer();
      }
    }, 60);
  }

  function renderRibbon(wrapper, isHe) {
    wrapper.innerHTML = '';
    storiesData.forEach(function (story, idx) {
      var card = document.createElement('div');
      card.className = 'story-card';
      card.setAttribute('data-story-index', String(idx));
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', story.title);

      card.innerHTML =
        '<div class="story-avatar">' +
          '<img src="' + esc(story.thumbnail) + '" alt="' + esc(story.shortTitle) + '" loading="eager" onerror="this.onerror=null;this.src=\'/apple-touch-icon.png\'" />' +
          (story.badge ? '<span class="story-badge">' + esc(story.badge) + '</span>' : '') +
        '</div>' +
        '<span class="story-title">' + esc(story.shortTitle) + '</span>';

      card.addEventListener('click', function (e) {
        e.preventDefault();
        showStory(idx, isHe);
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          showStory(idx, isHe);
        }
      });
      wrapper.appendChild(card);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var wrapper = document.getElementById('stories-wrapper');
    if (!wrapper) return;
    var isHe = window.location.pathname.startsWith('/he') || document.documentElement.getAttribute('dir') === 'rtl';

    fetchLiveStories(isHe)
      .then(function (items) {
        if (!items || !items.length) return;
        storiesData = items;
        renderRibbon(wrapper, isHe);
      })
      .catch(function (err) {
        console.warn('[stories] Live stories fetch failed:', err);
      });
  });
})();
