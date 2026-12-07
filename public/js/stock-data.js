/**
 * public/js/stock-data.js
 * Licensed TradingView Market Intelligence & Interactive Chart Controller (Zero Synthetic Prices, Zero Client API Keys)
 */
(function () {
  'use strict';

  const WATCHLIST = [
    { symbol: 'NVDA', tv: 'NASDAQ:NVDA', name: 'NVIDIA Corporation', exchange: 'NASDAQ', sector: 'AI Accelerators & GPUs' },
    { symbol: 'AAPL', tv: 'NASDAQ:AAPL', name: 'Apple Inc.', exchange: 'NASDAQ', sector: 'Consumer Silicon & Devices' },
    { symbol: 'MSFT', tv: 'NASDAQ:MSFT', name: 'Microsoft Corporation', exchange: 'NASDAQ', sector: 'Cloud & Enterprise AI' },
    { symbol: 'GOOGL', tv: 'NASDAQ:GOOGL', name: 'Alphabet Inc.', exchange: 'NASDAQ', sector: 'Cloud, TPUs & Foundation Models' },
    { symbol: 'AMZN', tv: 'NASDAQ:AMZN', name: 'Amazon.com, Inc.', exchange: 'NASDAQ', sector: 'AWS Cloud & Custom Silicon' },
    { symbol: 'META', tv: 'NASDAQ:META', name: 'Meta Platforms, Inc.', exchange: 'NASDAQ', sector: 'Open-Weights AI & Social' },
    { symbol: 'TSM', tv: 'NYSE:TSM', name: 'Taiwan Semiconductor (TSMC)', exchange: 'NYSE', sector: '2nm Semiconductor Foundry' },
    { symbol: 'ASML', tv: 'NASDAQ:ASML', name: 'ASML Holding N.V.', exchange: 'NASDAQ', sector: 'High-NA EUV Lithography' },
    { symbol: 'AMD', tv: 'NASDAQ:AMD', name: 'Advanced Micro Devices', exchange: 'NASDAQ', sector: 'Data Center CPUs & Instinct GPUs' },
    { symbol: 'AVGO', tv: 'NASDAQ:AVGO', name: 'Broadcom Inc.', exchange: 'NASDAQ', sector: 'Custom AI XPUs & Networking' },
    { symbol: 'CHKP', tv: 'NASDAQ:CHKP', name: 'Check Point Software', exchange: 'NASDAQ', sector: 'Enterprise Cybersecurity' },
    { symbol: 'PANW', tv: 'NASDAQ:PANW', name: 'Palo Alto Networks', exchange: 'NASDAQ', sector: 'Zero-Trust Cybersecurity' },
    { symbol: 'BTCUSD', tv: 'BINANCE:BTCUSDT', name: 'Bitcoin / USDT (Binance)', exchange: 'CRYPTO', sector: 'Digital Asset' },
    { symbol: 'ETHUSD', tv: 'BINANCE:ETHUSDT', name: 'Ethereum / USDT (Binance)', exchange: 'CRYPTO', sector: 'Smart Contract Network' }
  ];

  const FEATURED = WATCHLIST.slice(0, 6);

  function getColorTheme() {
    const mode = document.documentElement.getAttribute('data-mode') || document.body.getAttribute('data-mode') || 'dark';
    return mode === 'light' ? 'light' : 'dark';
  }

  function injectDisclaimerBanners() {
    const main = document.querySelector('main');
    if (!main || document.getElementById('ttd-financial-disclaimer')) return;
    const banner = document.createElement('div');
    banner.id = 'ttd-financial-disclaimer';
    banner.setAttribute('role', 'note');
    banner.style.cssText = 'background:var(--bg-surface);border:1px solid var(--border-color);border-inline-start:4px solid var(--accent-red);border-radius:8px;padding:0.85rem 1.1rem;margin-bottom:1.5rem;font-size:0.84rem;color:var(--text-secondary);line-height:1.55;';
    banner.innerHTML = '<strong>Financial &amp; Regulatory Disclosure:</strong> Market data and interactive charts are provided via official TradingView embeds strictly for general informational and educational purposes (quotes may be delayed per exchange rules). Nothing on TrendingTech Daily constitutes financial, investment, legal, or tax advice, investment marketing, or a recommendation to buy or sell any security or digital asset.';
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
      locale: 'en'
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
      topRow.innerHTML = `<span class="fw-bold text-main" style="font-family:var(--font-mono);">${item.symbol}</span><button type="button" class="btn btn-outline btn-sm py-0 px-2" style="font-size:0.75rem;" data-open-tv="${item.symbol}">Full Chart</button>`;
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
        locale: 'en',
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
        <td class="text-muted small">TradingView Feed</td>
        <td><button type="button" class="btn btn-outline btn-sm" data-open-tv="${item.symbol}">Interactive Chart</button></td>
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
      sector: 'Equities / Digital Assets'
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
        <div id="tv-advanced-chart-box" style="height:420px;width:100%;border-radius:8px;overflow:hidden;border:1px solid var(--border-color);"></div>
        <p class="mt-3 mb-0 small text-muted" style="font-size:0.76rem;">
          Charts powered by TradingView. Quotes may be delayed per exchange rules. Informational only — not investment advice.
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
        timezone: 'Etc/UTC',
        theme: getColorTheme(),
        style: '1',
        locale: 'en',
        enable_publishing: false,
        allow_symbol_change: true,
        container_id: 'tv-advanced-chart-box'
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    injectDisclaimerBanners();
    renderTradingViewTickerTape();
    renderFeaturedMiniCharts();
    renderWatchlistTable('');

    // Adjust table headers to match real non-synthetic columns
    const ths = document.querySelectorAll('.stock-table thead th');
    if (ths.length === 6) {
      ths[2].textContent = 'Exchange';
      ths[3].textContent = 'Sector';
      ths[4].textContent = 'Data Source';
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
      searchInput.setAttribute('aria-label', 'Search ticker or company');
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
