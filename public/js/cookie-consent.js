// cookie-consent.js — English Google Consent Mode v2 + GPC + CNIL/EDPB Symmetric Controls
(function () {
  'use strict';

  var STORAGE_KEY = 'cookie_consent';
  var EXPIRY_DAYS = 180;

  function isGpcEnabled() {
    try { return !!(navigator && navigator.globalPrivacyControl); } catch (e) { return false; }
  }

  function getConsent() {
    try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
  }

  function setConsent(value) {
    try {
      localStorage.setItem(STORAGE_KEY, value);
      localStorage.setItem(STORAGE_KEY + '_ts', Date.now().toString());
    } catch (e) {}
  }

  function isExpired() {
    try {
      var ts = parseInt(localStorage.getItem(STORAGE_KEY + '_ts') || '0', 10);
      if (!ts) return true;
      return (Date.now() - ts) > EXPIRY_DAYS * 24 * 60 * 60 * 1000;
    } catch (e) { return false; }
  }

  function applyDeniedConsent() {
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        ad_storage: 'denied',
        analytics_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      });
    }
    if (window.dataLayer) {
      window.dataLayer.push({ event: 'cookie_consent_updated', consent_type: 'necessary', gpc: isGpcEnabled() });
    }
  }

  function applyGrantedConsent() {
    if (isGpcEnabled()) {
      // Honor Global Privacy Control signal per CCPA/CPRA & GDPR guidance
      applyDeniedConsent();
      return;
    }
    if (typeof window.__ttdLoadConsentedTags === 'function') {
      window.__ttdLoadConsentedTags();
    } else if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        ad_storage: 'granted',
        analytics_storage: 'granted',
        ad_user_data: 'granted',
        ad_personalization: 'granted'
      });
    }
    if (window.dataLayer) {
      window.dataLayer.push({ event: 'cookie_consent_updated', consent_type: 'all', gpc: false });
    }
  }

  function removeBanner(banner) {
    if (!banner) return;
    var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      if (banner.parentNode) banner.parentNode.removeChild(banner);
      return;
    }
    banner.style.animation = 'cookie-slide-down 0.25s ease-in forwards';
    setTimeout(function () {
      if (banner.parentNode) banner.parentNode.removeChild(banner);
    }, 260);
  }

  function createBanner(forceOpen) {
    var existing = document.getElementById('cookie-consent-banner');
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }

    var gpcActive = isGpcEnabled();
    var banner = document.createElement('div');
    banner.id = 'cookie-consent-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-modal', 'false');
    banner.setAttribute('aria-label', 'Cookie and privacy preferences');

    var gpcNotice = gpcActive
      ? '<br><span class="cookie-gpc-badge">Global Privacy Control (GPC) signal detected — non-essential analytics &amp; ad tracking remain off.</span>'
      : '';

    banner.innerHTML =
      '<p class="cookie-text">' +
        'We use essential cookies to run this site and, only with your prior consent, non-essential cookies for ' +
        '<strong>traffic analytics (Google Analytics)</strong> and <strong>advertising measurement &amp; personalization (Google AdSense)</strong>. ' +
        'You can change your choice anytime via "Cookie Settings" in the footer. ' +
        '<a href="/privacy">Privacy Policy &amp; Do Not Sell/Share</a>' +
        gpcNotice +
      '</p>' +
      '<div class="cookie-actions">' +
        '<button id="cookie-btn-necessary" type="button">Reject Non-Essential</button>' +
        '<button id="cookie-btn-accept" type="button">Accept All</button>' +
      '</div>';

    document.body.appendChild(banner);

    var acceptBtn = document.getElementById('cookie-btn-accept');
    var rejectBtn = document.getElementById('cookie-btn-necessary');

    if (acceptBtn) {
      acceptBtn.addEventListener('click', function () {
        if (isGpcEnabled()) {
          setConsent('necessary');
          applyDeniedConsent();
        } else {
          setConsent('all');
          applyGrantedConsent();
        }
        removeBanner(banner);
      });
    }

    if (rejectBtn) {
      rejectBtn.addEventListener('click', function () {
        setConsent('necessary');
        applyDeniedConsent();
        removeBanner(banner);
      });
    }

    banner.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && forceOpen) {
        removeBanner(banner);
      }
    });

    if (forceOpen && rejectBtn) {
      rejectBtn.focus();
    }
  }

  // Expose global opener for Footer "Cookie Settings" & Privacy Policy buttons
  window.openCookieSettings = function () {
    createBanner(true);
  };

  function init() {
    var gpc = isGpcEnabled();
    var consent = getConsent();

    if (consent && isExpired()) {
      try {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(STORAGE_KEY + '_ts');
      } catch (e) {}
      consent = null;
    }

    if (gpc) {
      // Honor GPC automatically without nagging
      if (consent !== 'necessary') {
        setConsent('necessary');
      }
      applyDeniedConsent();
      return;
    }

    if (consent === 'all') {
      applyGrantedConsent();
      return;
    }

    if (consent === 'necessary') {
      applyDeniedConsent();
      return;
    }

    createBanner(false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
