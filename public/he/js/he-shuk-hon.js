/**
 * public/he/js/he-shuk-hon.js
 * ווידג'טים רשמיים ומורשים של TradingView לשוק ההון (ללא מפתחות חשופים וללא גרפים או מחירים סינתטיים)
 */
(function () {
  'use strict';

  const WATCHLIST = [
    { symbol: 'NVDA', tv: 'NASDAQ:NVDA', name: 'אנבידיה (NVIDIA)', exchange: 'NASDAQ', sector: 'שבבי AI ומאיצים גרפיים' },
    { symbol: 'CHKP', tv: 'NASDAQ:CHKP', name: 'צ׳ק פוינט (Check Point)', exchange: 'NASDAQ', sector: 'סייבר ואבטחת מידע (ישראל)' },
    { symbol: 'NICE', tv: 'NASDAQ:NICE', name: 'נייס (NICE Ltd.)', exchange: 'NASDAQ', sector: 'תוכנה ארגונית ו-AI (ישראל)' },
    { symbol: 'CYBR', tv: 'NASDAQ:CYBR', name: 'סייברארק (CyberArk)', exchange: 'NASDAQ', sector: 'אבטחת זהויות וסייבר (ישראל)' },
    { symbol: 'ESLT', tv: 'NASDAQ:ESLT', name: 'אלביט מערכות (Elbit Systems)', exchange: 'NASDAQ', sector: 'טכנולוגיה ביטחונית (ישראל)' },
    { symbol: 'TEVA', tv: 'NYSE:TEVA', name: 'טבע תעשיות פרמצבטיות', exchange: 'NYSE', sector: 'פארמה וביוטק (ישראל)' },
    { symbol: 'WIX', tv: 'NASDAQ:WIX', name: 'וויקס (Wix.com)', exchange: 'NASDAQ', sector: 'פלטפורמות ענן ו-Web (ישראל)' },
    { symbol: 'MNDY', tv: 'NASDAQ:MNDY', name: 'מאנדיי (monday.com)', exchange: 'NASDAQ', sector: 'תוכנת ניהול עבודה בענן (ישראל)' },
    { symbol: 'AAPL', tv: 'NASDAQ:AAPL', name: 'אפל (Apple Inc.)', exchange: 'NASDAQ', sector: 'חומרה ושבבי קצה' },
    { symbol: 'MSFT', tv: 'NASDAQ:MSFT', name: 'מיקרוסופט (Microsoft)', exchange: 'NASDAQ', sector: 'ענן ותשתיות בינה מלאכותית' },
    { symbol: 'GOOGL', tv: 'NASDAQ:GOOGL', name: 'אלפאבית / גוגל (Alphabet)', exchange: 'NASDAQ', sector: 'ענן, שבבי TPU ומודלי שפה' },
    { symbol: 'TSM', tv: 'NYSE:TSM', name: 'TSMC (טייוואן סמיקונדקטור)', exchange: 'NYSE', sector: 'ייצור שבבים (2nm Foundry)' },
    { symbol: 'BTCUSD', tv: 'BINANCE:BTCUSDT', name: 'ביטקוין / USDT (Binance)', exchange: 'CRYPTO', sector: 'נכסים דיגיטליים' },
    { symbol: 'ETHUSD', tv: 'BINANCE:ETHUSDT', name: 'את׳ריום / USDT (Binance)', exchange: 'CRYPTO', sector: 'רשתות חוזים חכמים' }
  ];

  const FEATURED = WATCHLIST.slice(0, 6);

  function getColorTheme() {
    const mode = document.documentElement.getAttribute('data-mode') || document.body.getAttribute('data-mode') || 'dark';
    return mode === 'light' ? 'light' : 'dark';
  }

  function injectDisclaimerBanner() {
    const main = document.querySelector('main');
    if (!main || document.getElementById('ttd-he-financial-disclaimer')) return;
    const banner = document.createElement('div');
    banner.id = 'ttd-he-financial-disclaimer';
    banner.setAttribute('role', 'note');
    banner.style.cssText = 'background:var(--bg-surface);border:1px solid var(--border-color);border-inline-start:4px solid var(--accent-red);border-radius:8px;padding:0.85rem 1.1rem;margin-bottom:1.5rem;font-size:0.85rem;color:var(--text-secondary);line-height:1.6;';
    banner.innerHTML = '<strong>הבהרה משפטית (אי-ייעוץ השקעות):</strong> נתוני השוק והגרפים האינטראקטיביים מוצגים באמצעות הטמעה רשמית של TradingView לצורכי מידע כללי ולימוד בלבד (יתכנו השהיות בציטוטים בהתאם לכללי הבורסות). אין לראות במידע המוצג באתר ייעוץ השקעות, שיווק השקעות או המלצה לרכישה או מכירה של ניירות ערך או נכסים דיגיטליים המתחשבים בנתונים ובצרכים המיוחדים של כל אדם (בהתאם לחוק הסדרת העיסוק בייעוץ השקעות, התשנ"ה-1995).';
    main.insertBefore(banner, main.firstChild);
  }

  function renderTradingViewTickerTape() {
    const strip = document.querySelector('.ticker-strip');
    if (!strip) return;
    strip.innerHTML = '';
    const container = document.createElement('div');
    container.className = 'tradingview-widget-container';
    container.style.width = '100%';
    const widgetDiv = document.createElement('div');
    widgetDiv.className = 'tradingview-widget-container__widget';
    container.appendChild(widgetDiv);

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js';
    script.async = true;
    script.text = JSON.stringify({
      symbols: WATCHLIST.slice(0, 10).map((item) => ({ proName: item.tv, title: item.symbol })),
      showSymbolLogo: true,
      isTransparent: true,
      displayMode: 'adaptive',
      colorTheme: getColorTheme(),
      locale: 'he_IL'
    });
    container.appendChild(script);
    strip.appendChild(container);
  }

  function renderFeaturedMiniCharts() {
    const grid = document.getElementById('stock-cards-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const theme = getColorTheme();

    FEATURED.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'stock-metric-card';
      card.style.cssText = 'min-height:220px;display:flex;flex-direction:column;justify-content:space-between;';

      const topRow = document.createElement('div');
      topRow.className = 'd-flex justify-content-between align-items-center mb-2';
      topRow.innerHTML = `<span class="fw-bold text-main" style="font-family:var(--font-mono);">${item.symbol}</span><button type="button" class="btn btn-outline btn-sm py-0 px-2" style="font-size:0.75rem;" data-open-tv="${item.symbol}">גרף מלא</button>`;
      card.appendChild(topRow);

      const tvWrap = document.createElement('div');
      tvWrap.className = 'tradingview-widget-container';
      tvWrap.style.cssText = 'height:175px;width:100%;';
      const inner = document.createElement('div');
      inner.className = 'tradingview-widget-container__widget';
      tvWrap.appendChild(inner);

      const script = document.createElement('script');
      script.type = 'text/javascript';
      script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js';
      script.async = true;
      script.text = JSON.stringify({
        symbol: item.tv,
        width: '100%',
        height: 170,
        locale: 'he_IL',
        dateRange: '1M',
        colorTheme: theme,
        isTransparent: true,
        autosize: true,
        largeChartUrl: ''
      });
      tvWrap.appendChild(script);
      card.appendChild(tvWrap);
      grid.appendChild(card);
    });
  }

  function renderWatchlistTable(filterText) {
    const tbody = document.getElementById('stock-table-body');
    if (!tbody) return;
    const q = String(filterText || '').trim().toLowerCase();
    const list = q
      ? WATCHLIST.filter((i) => i.symbol.toLowerCase().includes(q) || i.name.toLowerCase().includes(q) || i.sector.toLowerCase().includes(q))
      : WATCHLIST;

    tbody.innerHTML = list.map((item) => `
      <tr>
        <td><span class="stock-ticker-sym">${item.symbol}</span></td>
        <td>${item.name}</td>
        <td><span class="badge bg-dark border border-secondary text-light">${item.exchange}</span></td>
        <td class="text-secondary small">${item.sector}</td>
        <td class="text-muted small">TradingView</td>
        <td><button type="button" class="btn btn-outline btn-sm" data-open-tv="${item.symbol}">גרף אינטראקטיבי</button></td>
      </tr>
    `).join('');
  }

  function ensureTvLibrary(cb) {
    if (window.TradingView && window.TradingView.widget) return cb();
    let existing = document.getElementById('tradingview-tv-js');
    if (existing) {
      existing.addEventListener('load', cb, { once: true });
      return;
    }
    const s = document.createElement('script');
    s.id = 'tradingview-tv-js';
    s.src = 'https://s3.tradingview.com/tv.js';
    s.async = true;
    s.onload = cb;
    document.head.appendChild(s);
  }

  function openInteractiveChartModal(rawSymbol) {
    const clean = String(rawSymbol || 'NVDA').trim().toUpperCase();
    const found = WATCHLIST.find((i) => i.symbol === clean) || {
      symbol: clean,
      tv: clean.includes(':') ? clean : `NASDAQ:${clean}`,
      name: clean,
      exchange: 'MARKET',
      sector: 'מניות טכנולוגיה ונכסים דיגיטליים'
    };

    const symEl = document.getElementById('detail-symbol');
    const exEl = document.getElementById('detail-exchange');
    const nameEl = document.getElementById('detail-name');
    const contentEl = document.getElementById('detail-content');
    if (symEl) symEl.textContent = found.symbol;
    if (exEl) exEl.textContent = found.exchange;
    if (nameEl) nameEl.textContent = `${found.name} · ${found.sector}`;

    if (contentEl) {
      contentEl.innerHTML = `
        <div id="tv-he-advanced-chart-box" style="height:420px;width:100%;border-radius:8px;overflow:hidden;border:1px solid var(--border-color);"></div>
        <p class="mt-3 mb-0 small text-muted" style="font-size:0.76rem;">
          הגרפים מופעלים באמצעות TradingView. יתכנו השהיות בציטוטים בהתאם לכללי הבורסות. המידע אינו מהווה ייעוץ או שיווק השקעות.
        </p>`;
    }

    const modalEl = document.getElementById('stockDetailModal');
    if (modalEl && window.bootstrap && window.bootstrap.Modal) {
      window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }

    ensureTvLibrary(() => {
      if (!window.TradingView) return;
      new window.TradingView.widget({
        autosize: true,
        symbol: found.tv,
        interval: 'D',
        timezone: 'Asia/Jerusalem',
        theme: getColorTheme(),
        style: '1',
        locale: 'he_IL',
        enable_publishing: false,
        allow_symbol_change: true,
        container_id: 'tv-he-advanced-chart-box'
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    injectDisclaimerBanner();
    renderTradingViewTickerTape();
    renderFeaturedMiniCharts();
    renderWatchlistTable('');

    const ths = document.querySelectorAll('.stock-table thead th');
    if (ths.length === 6) {
      ths[2].textContent = 'בורסה';
      ths[3].textContent = 'סקטור';
      ths[4].textContent = 'ספק נתונים';
    }

    document.body.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-tv]');
      if (btn) {
        openInteractiveChartModal(btn.getAttribute('data-open-tv'));
      }
    });

    const searchInput = document.getElementById('stock-search-input');
    const searchBtn = document.getElementById('stock-search-btn');
    if (searchInput) {
      searchInput.setAttribute('aria-label', 'חיפוש סימול מניה או חברה');
      searchInput.addEventListener('input', () => renderWatchlistTable(searchInput.value));
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (searchInput.value.trim()) openInteractiveChartModal(searchInput.value.trim());
        }
      });
    }
    if (searchBtn && searchInput) {
      searchBtn.addEventListener('click', () => {
        if (searchInput.value.trim()) openInteractiveChartModal(searchInput.value.trim());
      });
    }
  });
})();
