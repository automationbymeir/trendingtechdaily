// functions/api/mcpUiViews.js
// Self-contained MCP Apps HTML5 UI resources (mimeType: "text/html;profile=mcp-app").
// Intentionally declares NO external network assets and NO _meta.ui.csp override so
// MCP hosts enforce their restrictive default CSP while rendering rich interactive views
// in both light and dark color schemes.

"use strict";

function buildBaseAppHtml({ title, subtitle, viewKind, emptyHint }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>${title} — TrendingTech Daily</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #f8fafc;
      --surface: #ffffff;
      --surface-hover: #f1f5f9;
      --text: #0f172a;
      --muted: #475569;
      --border: #e2e8f0;
      --accent: #0284c7;
      --accent-soft: #e0f2fe;
      --accent-text: #0369a1;
      --badge-bg: #f1f5f9;
      --badge-text: #334155;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0b1120;
        --surface: #111827;
        --surface-hover: #1e293b;
        --text: #f8fafc;
        --muted: #94a3b8;
        --border: #1e293b;
        --accent: #38bdf8;
        --accent-soft: rgba(56, 189, 248, 0.14);
        --accent-text: #7dd3fc;
        --badge-bg: #1e293b;
        --badge-text: #cbd5e1;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
      padding-bottom: 12px;
      margin-bottom: 14px;
      border-bottom: 1px solid var(--border);
    }
    h1 {
      font-size: 1.05rem;
      font-weight: 700;
      margin: 0;
      letter-spacing: -0.01em;
    }
    .subtitle {
      font-size: 0.82rem;
      color: var(--muted);
      margin: 2px 0 0;
    }
    .brand-pill {
      font-size: 0.72rem;
      font-weight: 600;
      padding: 3px 9px;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--accent-text);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .toolbar {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
    }
    .filter-input {
      flex: 1;
      padding: 7px 11px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      font-size: 0.85rem;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: 10px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 12px 14px;
      transition: background 0.15s ease;
    }
    .card:hover {
      background: var(--surface-hover);
    }
    .card-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 6px;
      font-size: 0.74rem;
      color: var(--muted);
    }
    .badge {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--badge-bg);
      color: var(--badge-text);
      font-weight: 600;
      font-size: 0.72rem;
    }
    .card h2 {
      font-size: 0.92rem;
      margin: 0 0 6px;
      line-height: 1.35;
    }
    .card p {
      font-size: 0.8rem;
      color: var(--muted);
      margin: 0 0 8px;
    }
    .slug-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.73rem;
      color: var(--accent-text);
      word-break: break-all;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow: hidden;
      font-size: 0.84rem;
    }
    th, td {
      text-align: left;
      padding: 9px 12px;
      border-bottom: 1px solid var(--border);
    }
    th {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--muted);
      background: var(--badge-bg);
    }
    .empty-state {
      padding: 18px;
      border: 1px dashed var(--border);
      border-radius: 10px;
      background: var(--surface);
      color: var(--muted);
      font-size: 0.85rem;
    }
    .watchlist-disclaimer {
      font-size: 0.75rem;
      color: var(--muted);
      background: var(--badge-bg);
      line-height: 1.45;
      padding: 10px 12px;
    }
    .watchlist-disclaimer-he {
      display: block;
      margin-top: 4px;
      direction: rtl;
      text-align: right;
    }
  </style>
</head>
<body>
  <main id="app" data-view-kind="${viewKind}">
    <header>
      <div>
        <h1>${title}</h1>
        <p class="subtitle">${subtitle}</p>
      </div>
      <span class="brand-pill">TrendingTech Daily</span>
    </header>
    <div class="toolbar">
      <label for="quick-filter" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);">Filter items</label>
      <input id="quick-filter" class="filter-input" type="search" placeholder="Filter displayed results..." autocomplete="off">
    </div>
    <section id="results" aria-live="polite">
      <div class="empty-state">${emptyHint}</div>
    </section>
  </main>
  <script>
    (function () {
      var viewKind = document.getElementById("app").getAttribute("data-view-kind");
      var resultsEl = document.getElementById("results");
      var filterEl = document.getElementById("quick-filter");
      var latestPayload = null;

      function esc(val) {
        return String(val == null ? "" : val)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
      }

      function renderPayload(data, filterText) {
        if (!data) return;
        var q = String(filterText || "").trim().toLowerCase();

        if (viewKind === "market-watchlist" && Array.isArray(data.equities)) {
          var disclaimerEn = data.disclaimer || "For informational purposes only. Does not constitute financial, investment, or trading advice.";
          var disclaimerHe = data.disclaimerHe || "לצורכי מידע כללי בלבד ואינו מהווה ייעוץ או שיווק השקעות המתחשב בנתונים ובצרכים המיוחדים של כל אדם.";
          var rows = data.equities.filter(function (item) {
            return !q || (item.symbol + " " + item.name + " " + item.sector).toLowerCase().indexOf(q) !== -1;
          });
          if (!rows.length) {
            resultsEl.innerHTML = '<div class="empty-state">No watchlist tickers match this filter.<div class="watchlist-disclaimer" style="margin-top:10px;border-radius:6px;">' +
              esc(disclaimerEn) + '<span class="watchlist-disclaimer-he" lang="he">' + esc(disclaimerHe) + '</span></div></div>';
            return;
          }
          resultsEl.innerHTML = '<table><thead><tr><th>Ticker</th><th>Company</th><th>Sector</th><th>Exchange</th></tr></thead><tbody>' +
            rows.map(function (r) {
              return '<tr><td><strong>' + esc(r.symbol) + '</strong></td><td>' + esc(r.name) + '</td><td><span class="badge">' + esc(r.sector) + '</span></td><td>' + esc(r.exchange || "NASDAQ/NYSE") + '</td></tr>';
            }).join("") +
            '</tbody><tfoot><tr><td colspan="4" class="watchlist-disclaimer">' +
            esc(disclaimerEn) +
            '<span class="watchlist-disclaimer-he" lang="he">' + esc(disclaimerHe) + '</span>' +
            '</td></tr></tfoot></table>';
          return;
        }

        if (viewKind === "ai-tools-grid" && Array.isArray(data.tools)) {
          var tools = data.tools.filter(function (t) {
            return !q || (t.name + " " + t.category + " " + t.type + " " + (t.tags || []).join(" ")).toLowerCase().indexOf(q) !== -1;
          });
          if (!tools.length) {
            resultsEl.innerHTML = '<div class="empty-state">No AI tools match this filter.</div>';
            return;
          }
          resultsEl.innerHTML = '<div class="grid">' + tools.map(function (t) {
            return '<article class="card">' +
              '<div class="card-meta"><span class="badge">' + esc(t.category) + '</span><span>' + esc(t.pricingModel) + '</span></div>' +
              '<h2>' + esc(t.name) + '</h2>' +
              '<p>' + esc(t.summary || t.type) + '</p>' +
              '<div class="slug-code">slug: ' + esc(t.slug) + '</div>' +
              '</article>';
          }).join("") + '</div>';
          return;
        }

        var articles = Array.isArray(data.articles) ? data.articles : [];
        var filtered = articles.filter(function (a) {
          return !q || (a.title + " " + a.excerpt + " " + a.category).toLowerCase().indexOf(q) !== -1;
        });
        if (!filtered.length) {
          resultsEl.innerHTML = '<div class="empty-state">No dispatches match this filter.</div>';
          return;
        }
        resultsEl.innerHTML = '<div class="grid">' + filtered.map(function (a) {
          return '<article class="card">' +
            '<div class="card-meta"><span class="badge">' + esc(a.category) + '</span><span>' + esc(a.readingTimeMinutes || 3) + ' min read</span></div>' +
            '<h2>' + esc(a.title) + '</h2>' +
            '<p>' + esc(a.excerpt) + '</p>' +
            '<div class="slug-code">slug: ' + esc(a.slug) + '</div>' +
            '</article>';
        }).join("") + '</div>';
      }

      filterEl.addEventListener("input", function () {
        renderPayload(latestPayload, filterEl.value);
      });

      window.addEventListener("message", function (event) {
        var msg = event && event.data;
        if (!msg || typeof msg !== "object") return;
        var payload = (msg.params && (msg.params.structuredContent || msg.params.result)) || msg.structuredContent || null;
        if (payload && typeof payload === "object") {
          latestPayload = payload;
          renderPayload(latestPayload, filterEl.value);
        }
      });

      if (window.parent && window.parent !== window) {
        try {
          window.parent.postMessage({ jsonrpc: "2.0", method: "ui/notifications/initialized", params: {} }, "*");
        } catch (_e) {}
      }
    })();
  </script>
</body>
</html>`;
}

const MCP_UI_RESOURCES = [
  {
    uri: "ui://trendingtechdaily/article-search",
    name: "Article Search Results View",
    description: "Interactive MCP Apps card grid displaying matching TrendingTech Daily articles with category badges, reading time, summaries, and instant client-side filtering.",
    mimeType: "text/html;profile=mcp-app",
    html: buildBaseAppHtml({
      title: "Technology Intelligence Search",
      subtitle: "Primary-sourced AI, semiconductor, developer, and cybersecurity dispatches",
      viewKind: "article-search",
      emptyHint: "Run search_articles to populate matching dispatches with interactive filtering.",
    }),
  },
  {
    uri: "ui://trendingtechdaily/latest-dispatches",
    name: "Latest Dispatches Feed View",
    description: "Interactive MCP Apps feed displaying the newest published English and Hebrew technology dispatches from TrendingTech Daily.",
    mimeType: "text/html;profile=mcp-app",
    html: buildBaseAppHtml({
      title: "Latest Tech & AI Dispatches",
      subtitle: "Real-time editorial feed across AI models, 2nm silicon, systems code, and markets",
      viewKind: "latest-dispatches",
      emptyHint: "Run get_latest_articles to load the newest dispatches into this feed.",
    }),
  },
  {
    uri: "ui://trendingtechdaily/ai-tools-grid",
    name: "Curated AI Tools Explorer View",
    description: "Interactive MCP Apps directory grid for exploring curated developer AI tools, MCP connectors, Claude skills, and open-source AI repositories.",
    mimeType: "text/html;profile=mcp-app",
    html: buildBaseAppHtml({
      title: "AI Tools Directory Explorer",
      subtitle: "100+ evaluated developer AI tools, MCP connectors, skills, and frameworks",
      viewKind: "ai-tools-grid",
      emptyHint: "Run search_ai_tools to browse matching developer AI tools and connectors.",
    }),
  },
  {
    uri: "ui://trendingtechdaily/market-watchlist",
    name: "Tech Equity Watchlist Board",
    description: "Interactive MCP Apps table tracking major semiconductor, cloud hyperscaler, AI, and digital asset tickers covered by TrendingTech Daily.",
    mimeType: "text/html;profile=mcp-app",
    html: buildBaseAppHtml({
      title: "Semiconductor & AI Equity Watchlist",
      subtitle: "Tracked public market leaders across foundries, GPUs, hyperscalers, and AI platforms",
      viewKind: "market-watchlist",
      emptyHint: "Run get_market_watchlist to populate tracked semiconductor and AI tickers.",
    }),
  },
];

module.exports = {
  MCP_UI_RESOURCES,
};
