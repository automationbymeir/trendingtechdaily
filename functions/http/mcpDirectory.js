// functions/http/mcpDirectory.js
// Bilingual SSR + Markdown Twin handler for Official MCP Servers Directory & 1-Click mcp_config.json Builder:
//   • EN: /mcp-servers and /mcp-servers/:slug
//   • HE: /he/mcp-servers and /he/mcp-servers/:slug

'use strict';

const {
  MCP_CATALOG_UPDATED,
  MCP_SERVERS,
  getMcpServerBySlug,
  buildMcpClientConfig,
} = require('../services/mcpServersCatalog');
const { wantsMarkdown, setAgentDiscoveryHeaders, buildFrontmatter } = require('./agentNegotiation');
const { BASE_URL, ASSET_VER, esc, renderToolPageShell } = require('./toolPageChrome');

function extractSlug(rawPath, isHe) {
  const clean = String(rawPath || '').replace(/\.md$/i, '').replace(/\/+$/, '');
  const prefix = isHe ? '/he/mcp-servers' : '/mcp-servers';
  if (clean === prefix || clean === '') return '';
  if (clean.startsWith(prefix + '/')) return clean.slice(prefix.length + 1).toLowerCase();
  return '';
}

function buildMeta(focusSrv, isHe) {
  if (focusSrv) {
    if (isHe) {
      return {
        title: `איך לחבר את ${focusSrv.name} ל-Cursor ו-Claude Desktop (קובץ mcp_config.json) | TrendingTech Daily`,
        h1: `${focusSrv.name} — מדריך התקנה ומחולל קונפיגורציית MCP`,
        description: `${focusSrv.summary_he} העתיקו בלחיצה אחת את הגדרת ה-JSON עבור Cursor, Claude Desktop, VS Code ו-Windsurf (${focusSrv.authType_he}).`,
      };
    }
    return {
      title: `${focusSrv.name} Setup & mcp_config.json Generator (${focusSrv.vendor}) | TrendingTech Daily`,
      h1: `${focusSrv.name} — 1-Click MCP Configuration & Setup`,
      description: `${focusSrv.summary_en} Generate ready-to-paste JSON config for Cursor, Claude Desktop, VS Code Copilot, Windsurf, and Antigravity (${focusSrv.authType}).`,
    };
  }

  if (isHe) {
    return {
      title: 'ספריית שרתי MCP מומלצים (2026) + מחולל mcp_config.json בלחיצה | TrendingTech Daily',
      h1: 'ספריית שרתי MCP רשמיים ומחולל קובץ mcp_config.json',
      description: 'בחרו שרתי Model Context Protocol רשמיים ומאומתים (GitHub, Cloudflare, Firebase, Figma, Postgres, Supabase ו-TrendingTech Daily) וקבלו קובץ JSON מוכן להדבקה ב-Cursor, Claude Desktop ו-VS Code.',
    };
  }

  return {
    title: 'Official MCP Servers Directory & 1-Click mcp_config.json Generator (2026) | TrendingTech Daily',
    h1: 'Verified MCP Servers Directory & 1-Click Config Builder',
    description: 'Select verified Model Context Protocol (MCP) servers—including GitHub, Cloudflare, Firebase, Figma, Postgres, Supabase, Context7 & TrendingTech Daily—and generate ready-to-paste mcp.json configs for Cursor, Claude Desktop, VS Code & Windsurf.',
  };
}

function buildFaqs(focusSrv, isHe) {
  if (isHe) {
    return [
      {
        q: 'מה זה Model Context Protocol (MCP) ואיפה שומרים את קובץ הקונפיגורציה?',
        a: 'MCP הוא התקן הפתוח המחבר סביבות פיתוח וסוכני AI למקורות מידע וכלים חיצוניים. ב-Cursor שומרים את הקובץ בנתיב .cursor/mcp.json, ב-VS Code ב-.vscode/mcp.json, וב-Claude Desktop בקובץ claude_desktop_config.json.',
      },
      {
        q: 'מה ההבדל בין שרת MCP מסוג Streamable HTTP לבין Stdio מקומי?',
        a: 'שרת Streamable HTTP מרוחק (כמו שרת המודיעין החינמי של TrendingTech Daily או Figma/Linear) מתחבר ישירות בכתובת URL ללא התקנת חבילות במחשב. שרת Stdio מריץ תהליך npx מקומי על המחשב שלכם עם משתני סביבה אישיים.',
      },
      {
        q: 'איך שומרים על אבטחת מידע בחיבור שרתי MCP לסוכן הקוד?',
        a: 'העדיפו תמיד שרתי MCP רשמיים של הספקים עצמם, השתמשו בטוקנים מוגבלי-הרשאות (Read-Only / Scoped PAT), ואל תחברו מסד נתונים של פרודקשן עם הרשאות כתיבה ללא בקרת אישור ידנית.',
      },
    ];
  }
  return [
    {
      q: 'Where do I paste the generated mcp_config.json file?',
      a: 'In Cursor, save it to .cursor/mcp.json (project) or ~/.cursor/mcp.json (global). In VS Code, place it in .vscode/mcp.json (which uses the "servers" root key—handled automatically by our generator). In Claude Desktop on macOS, paste into ~/Library/Application Support/Claude/claude_desktop_config.json.',
    },
    {
      q: 'What is the difference between Streamable HTTP and Stdio MCP servers?',
      a: 'Streamable HTTP servers (such as TrendingTech Daily at https://www.trendingtechdaily.com/api/mcp, Figma, and Sentry) connect directly over HTTPS without spawning local Node/Python processes, whereas Stdio servers run locally via npx/uvx with local environment secrets.',
    },
    {
      q: 'Is the TrendingTech Daily MCP server free and keyless?',
      a: 'Yes. https://www.trendingtechdaily.com/api/mcp requires zero API keys and gives your coding agent instant access to live AI outage telemetry, LLM token pricing math, local VRAM hardware checks, and curated tech intelligence.',
    },
  ];
}

async function serveMcpDirectory(req, res, isHe) {
  const slug = extractSlug(req.path, isHe);
  let focusSrv = null;
  if (slug) {
    focusSrv = getMcpServerBySlug(slug);
    if (!focusSrv) {
      res.status(404).send(isHe ? 'שרת ה-MCP המבוקש לא נמצא בספרייה.' : 'Requested MCP server slug not found.');
      return;
    }
  }

  const enPath = focusSrv ? `/mcp-servers/${focusSrv.slug}` : '/mcp-servers';
  const hePath = focusSrv ? `/he/mcp-servers/${focusSrv.slug}` : '/he/mcp-servers';
  const canonicalPath = isHe ? hePath : enPath;

  setAgentDiscoveryHeaders(res, { canonicalPath, markdownPath: `${canonicalPath}.md` });

  const defaultSlugs = focusSrv
    ? Array.from(new Set(['trendingtech-daily', focusSrv.slug]))
    : (req.query.servers ? String(req.query.servers).split(',') : undefined);

  const built = buildMcpClientConfig({
    slugs: defaultSlugs,
    client: req.query.client || 'cursor',
  });

  if (req.query.format === 'json') {
    res.set('Cache-Control', 'public, max-age=300, s-maxage=900');
    res.status(200).json({ ...built, directory: MCP_SERVERS });
    return;
  }

  const meta = buildMeta(focusSrv, isHe);
  const faqs = buildFaqs(focusSrv, isHe);

  if (wantsMarkdown(req)) {
    let md = buildFrontmatter({
      title: meta.title,
      description: meta.description,
      canonical: `${BASE_URL}${canonicalPath}`,
      lastUpdated: MCP_CATALOG_UPDATED,
    });
    md += `# ${meta.h1}\n\n> ${meta.description}\n\n`;
    md += `## Ready-to-Paste Configuration (${built.configFilePath})\n\n\`\`\`json\n${built.configJson}\n\`\`\`\n\n`;
    md += `## Verified MCP Servers Catalog (${MCP_SERVERS.length})\n\n`;
    md += `| Server | Vendor | Transport | Auth | Summary |\n|---|---|---|---|---|\n`;
    for (const s of MCP_SERVERS) {
      md += `| ${s.name} | ${s.vendor} | ${s.transport.toUpperCase()} | ${isHe ? s.authType_he : s.authType} | ${isHe ? s.summary_he : s.summary_en} |\n`;
    }
    res.set('Cache-Control', 'public, max-age=300, s-maxage=900');
    res.type('text/markdown; charset=utf-8').status(200).send(md);
    return;
  }

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: meta.h1,
      url: `${BASE_URL}${canonicalPath}`,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'All',
      inLanguage: isHe ? 'he-IL' : 'en-US',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: meta.description,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
  ];

  const orderedServers = focusSrv
    ? [focusSrv, ...MCP_SERVERS.filter((s) => s.slug !== focusSrv.slug)]
    : MCP_SERVERS;

  const cardsHtml = orderedServers.map((s) => {
    const checked = s.featuredDefault || (focusSrv && focusSrv.slug === s.slug);
    const hay = `${s.name} ${s.vendor} ${s.category} ${s.category_he} ${s.summary_en} ${s.summary_he}`;
    const detailHref = `${isHe ? '/he/mcp-servers/' : '/mcp-servers/'}${esc(s.slug)}`;
    return `<label class="ttd-mcp-item${checked ? ' is-selected' : ''}" data-mcp-card="${esc(s.slug)}" data-search-hay="${esc(hay)}">
      <input type="checkbox" data-mcp-checkbox="${esc(s.slug)}"${checked ? ' checked' : ''}>
      <div style="min-width:0;flex:1;">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.4rem;margin-bottom:0.25rem;">
          <a href="${detailHref}" style="color:#fff;font-weight:800;font-size:0.98rem;text-decoration:none;">${esc(s.name)}</a>
          ${s.slug === 'trendingtech-daily' ? `<span class="ttd-badge-mini badge-featured">${isHe ? 'רשמי · חינם ללא מפתח' : 'Official · Keyless'}</span>` : ''}
          <span class="ttd-badge-mini ${s.transport === 'http' ? 'badge-http' : ''}">${s.transport === 'http' ? 'Streamable HTTP' : 'Local npx Stdio'}</span>
          <span class="ttd-badge-mini">${esc(isHe ? s.authType_he : s.authType)}</span>
        </div>
        <p style="margin:0;font-size:0.85rem;color:#cbd5e1;line-height:1.5;">${esc(isHe ? s.summary_he : s.summary_en)}</p>
      </div>
    </label>`;
  }).join('');

  const mainInnerHtml = `
    <nav class="ttd-tool-breadcrumb" aria-label="Breadcrumb">
      <a href="${isHe ? '/he' : '/'}">${isHe ? 'ראשי' : 'Home'}</a>
      <span>/</span>
      <a href="${isHe ? '/he/mcp-servers' : '/mcp-servers'}">${isHe ? 'ספריית שרתי MCP' : 'MCP Servers Directory'}</a>
      ${focusSrv ? `<span>/</span><span aria-current="page">${esc(focusSrv.name)}</span>` : ''}
    </nav>

    <section class="ttd-tool-hero">
      <div class="ttd-tool-kicker">
        <i class="bi bi-plug-fill" aria-hidden="true"></i>
        <span>${isHe ? 'אקוסיסטם Model Context Protocol · 14 שרתים רשמיים' : 'Verified Model Context Protocol Registry · 1-Click JSON'}</span>
      </div>
      <h1>${esc(meta.h1)}</h1>
      <p class="ttd-tool-lead">${esc(meta.description)}</p>
    </section>

    <div class="ttd-toolbar">
      <input id="mcp-search-input" type="search" class="ttd-num-input" style="max-width:360px;margin-top:0;" placeholder="${isHe ? 'חיפוש שרת MCP (למשל GitHub, Figma, Postgres)...' : 'Filter MCP servers (GitHub, Figma, Postgres...)'}" aria-label="${isHe ? 'סינון שרתי MCP' : 'Filter MCP servers'}">
      <div class="ttd-action-group">
        <a class="ttd-btn-ghost" href="https://api.whatsapp.com/send?text=${encodeURIComponent(`${meta.h1} — ${BASE_URL}${canonicalPath}`)}" target="_blank" rel="noopener noreferrer" style="border-color:rgba(37,211,102,0.4);color:#4ade80;">
          <i class="bi bi-whatsapp" aria-hidden="true"></i>
          <span>WhatsApp</span>
        </a>
        <a class="ttd-btn-ghost" href="${isHe ? enPath : hePath}">
          <i class="bi bi-translate" aria-hidden="true"></i>
          <span>${isHe ? 'English' : 'עברית'}</span>
        </a>
      </div>
    </div>

    <div class="ttd-mcp-layout">
      <section class="ttd-card" aria-labelledby="mcp-pick-heading">
        <div class="ttd-card-header">
          <h2 id="mcp-pick-heading" class="ttd-card-title">
            <i class="bi bi-check2-square" aria-hidden="true"></i>
            <span>${isHe ? '1. סמנו את שרתי ה-MCP שתרצו לחבר' : '1. Select Verified MCP Servers for Your Stack'}</span>
          </h2>
          <span class="ttd-badge-mini badge-http"><span id="mcp-selected-count" class="ttd-mono">${built.serverCount}</span> ${isHe ? 'נבחרו' : 'selected'}</span>
        </div>
        <div class="ttd-mcp-list">
          ${cardsHtml}
        </div>
      </section>

      <section class="ttd-card" aria-labelledby="mcp-json-heading">
        <div class="ttd-card-header">
          <h2 id="mcp-json-heading" class="ttd-card-title">
            <i class="bi bi-braces" aria-hidden="true"></i>
            <span>${isHe ? '2. בחרו סביבת פיתוח והעתיקו JSON' : '2. Choose Client & Copy Config JSON'}</span>
          </h2>
        </div>

        <div class="ttd-segmented" style="display:flex;flex-wrap:wrap;margin-bottom:0.75rem;" role="group" aria-label="IDE Client">
          <button type="button" class="ttd-seg-btn active" data-mcp-client="cursor" aria-pressed="true">Cursor</button>
          <button type="button" class="ttd-seg-btn" data-mcp-client="claude_desktop" aria-pressed="false">Claude Desktop</button>
          <button type="button" class="ttd-seg-btn" data-mcp-client="vscode" aria-pressed="false">VS Code</button>
          <button type="button" class="ttd-seg-btn" data-mcp-client="windsurf" aria-pressed="false">Windsurf</button>
          <button type="button" class="ttd-seg-btn" data-mcp-client="antigravity" aria-pressed="false">Antigravity</button>
        </div>

        <div style="font-size:0.8rem;color:#9ca7ba;">
          ${isHe ? 'נתיב שמירת הקובץ:' : 'Target config file:'} <code id="mcp-target-path" class="ttd-mono" style="color:#38bdf8;">${esc(built.configFilePath)}</code>
        </div>

        <pre id="mcp-json-output" class="ttd-json-pre">${esc(built.configJson)}</pre>

        <div class="ttd-action-group">
          <button type="button" id="mcp-copy-json-btn" class="ttd-btn-ghost" style="background:var(--ttd-tool-accent);border-color:var(--ttd-tool-accent);color:#fff;">
            <i class="bi bi-clipboard-check" aria-hidden="true"></i>
            <span>${isHe ? 'העתק קובץ JSON' : 'Copy JSON Config'}</span>
          </button>
          <button type="button" id="mcp-download-json-btn" class="ttd-btn-ghost">
            <i class="bi bi-download" aria-hidden="true"></i>
            <span>${isHe ? 'הורד קובץ' : 'Download File'}</span>
          </button>
        </div>
        <div style="margin-top:1rem;padding-top:0.85rem;border-top:1px solid rgba(148,163,184,0.16);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;">
          <a href="https://glama.ai/mcp/connectors/com.trendingtechdaily/trending-tech-daily" target="_blank" rel="noopener noreferrer" title="TrendingTech Daily MCP Connector on Glama">
            <img src="https://glama.ai/mcp/connectors/com.trendingtechdaily/trending-tech-daily/badges/score.svg" alt="TrendingTech Daily MCP connector" height="22" style="vertical-align:middle;" />
          </a>
          <a href="https://registry.modelcontextprotocol.io/v0.1/servers?search=trendingtech" target="_blank" rel="noopener noreferrer" class="ttd-mono" style="font-size:0.75rem;color:#94a3b8;text-decoration:underline;">
            Official MCP Registry · v1.2.0
          </a>
        </div>
      </section>
    </div>

    <section aria-labelledby="mcp-pills-heading">
      <h2 id="mcp-pills-heading" style="font-size:1.1rem;font-weight:700;margin-bottom:0.75rem;">
        ${isHe ? 'מדריכי התקנה מהירים לפי שרת MCP:' : 'Dedicated MCP Server Setup Guides:'}
      </h2>
      <div class="ttd-pill-cloud">
        ${MCP_SERVERS.map((s) => `<a class="ttd-pill-link${focusSrv && focusSrv.slug === s.slug ? ' active' : ''}" href="${isHe ? '/he' : ''}/mcp-servers/${esc(s.slug)}">${esc(s.name)}</a>`).join('')}
      </div>
    </section>

    <section aria-labelledby="mcp-faq-heading">
      <h2 id="mcp-faq-heading" style="font-size:1.25rem;font-weight:800;margin-bottom:0.75rem;">
        ${isHe ? 'שאלות נפוצות על הגדרת שרתי MCP' : 'Frequently Asked Questions — Model Context Protocol Setup'}
      </h2>
      <div class="ttd-faq-list">
        ${faqs.map((f) => `<article class="ttd-faq-item"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></article>`).join('')}
      </div>
    </section>
  `;

  const payloadJson = JSON.stringify({
    lang: isHe ? 'he' : 'en',
    focusSlug: focusSrv ? focusSrv.slug : '',
    servers: MCP_SERVERS,
  }).replace(/</g, '\\u003c');

  const html = renderToolPageShell({
    isHe,
    title: meta.title,
    description: meta.description,
    enPath,
    hePath,
    jsonLd,
    mainInnerHtml,
    extraFooterScripts: `<script id="server-mcp-catalog" type="application/json">${payloadJson}</script>
  <script src="/js/mcp-config-builder.js?v=${ASSET_VER}" defer></script>`,
  });

  res.set('Cache-Control', 'public, max-age=300, s-maxage=900, stale-while-revalidate=1800');
  res.type('text/html; charset=utf-8').status(200).send(html);
}

module.exports = {
  handleMcpDirectory: (req, res) => serveMcpDirectory(req, res, false),
  handleHeMcpDirectory: (req, res) => serveMcpDirectory(req, res, true),
};
