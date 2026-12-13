// functions/services/mcpServersCatalog.js
// Curated directory of verified Model Context Protocol (MCP) servers + 1-click
// mcp_config.json generator for Cursor, Claude Desktop, VS Code, Windsurf & Antigravity.
// TrendingTech Daily's own Streamable HTTP MCP server is featured #1 by default.

'use strict';

const MCP_CATALOG_UPDATED = '2026-12-13';

const MCP_SERVERS = [
  {
    slug: 'trendingtech-daily',
    name: 'TrendingTech Daily Intelligence MCP',
    vendor: 'TrendingTech Daily (Official)',
    category: 'Tech News & AI Data',
    category_he: 'מודיעין טק, תמחור וסטטוס AI',
    transport: 'http',
    url: 'https://www.trendingtechdaily.com/api/mcp',
    authType: 'None (Keyless Public)',
    authType_he: 'ללא מפתח (פתוח וחינמי)',
    readOnly: true,
    featuredDefault: true,
    officialDocs: 'https://www.trendingtechdaily.com/docs',
    summary_en: 'Live bilingual tech news search, LLM API token cost calculator, real-time AI outage status radar, local VRAM checker, and 100-tool AI catalog.',
    summary_he: 'גישה חיה לחדשות טק, מחשבון עלויות טוקנים ב-₪/$, מוניטור תקלות AI בזמן אמת, בדיקת VRAM ומאגר כלי ה-AI של האתר — ללא צורך ב-API Key.',
    envVars: [],
  },
  {
    slug: 'github',
    name: 'GitHub Official MCP Server',
    vendor: 'GitHub',
    category: 'Code & Version Control',
    category_he: 'קוד, ריפוזיטוריז ו-PRs',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-github'],
    authType: 'Personal Access Token',
    authType_he: 'טוקן גישה (PAT)',
    readOnly: false,
    featuredDefault: true,
    officialDocs: 'https://github.com/github/github-mcp-server',
    summary_en: 'Inspect repositories, open Pull Requests, review diffs, triage Issues, and inspect GitHub Actions workflows.',
    summary_he: 'ניהול ריפוזיטוריז, פתיחת ובדיקת Pull Requests, ניתוח Issues ובדיקת ריצות GitHub Actions מתוך סוכן הקוד.',
    envVars: ['GITHUB_PERSONAL_ACCESS_TOKEN'],
  },
  {
    slug: 'cloudflare',
    name: 'Cloudflare Workers & Developer MCP',
    vendor: 'Cloudflare',
    category: 'Cloud & Edge Infra',
    category_he: 'ענן, Workers ו-DNS',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', 'mcp-remote', 'https://observability.mcp.cloudflare.com/sse'],
    authType: 'OAuth 2.0 Browser Login',
    authType_he: 'התחברות OAuth בדפדפן',
    readOnly: false,
    featuredDefault: false,
    officialDocs: 'https://developers.cloudflare.com/agents/model-context-protocol/',
    summary_en: 'Query Cloudflare Workers logs, D1 databases, KV namespaces, R2 buckets, and edge performance metrics.',
    summary_he: 'תשאול לוגים של Workers, מסדי נתונים D1, אחסון R2 וניתוח ביצועים ואבטחה ברשת ה-Edge של Cloudflare.',
    envVars: [],
  },
  {
    slug: 'firebase',
    name: 'Google Firebase Official MCP',
    vendor: 'Google Firebase',
    category: 'Cloud & Databases',
    category_he: 'ענן, Firestore ו-Hosting',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', 'firebase-tools@latest', 'experimental:mcp'],
    authType: 'Firebase CLI Session',
    authType_he: 'חיבור Firebase CLI מקומי',
    readOnly: false,
    featuredDefault: false,
    officialDocs: 'https://firebase.google.com/docs/studio/mcp',
    summary_en: 'Manage Firestore collections, security rules, Firebase Auth users, Hosting deployments, and Cloud Functions.',
    summary_he: 'ניהול מסמכי Firestore, חוקי אבטחה, משתמשי Auth ופריסות Hosting ו-Cloud Functions ישירות מה-IDE.',
    envVars: [],
  },
  {
    slug: 'postgres',
    name: 'PostgreSQL Read-Only Schema & Query MCP',
    vendor: 'MCP Reference',
    category: 'Cloud & Databases',
    category_he: 'מסדי נתונים ו-SQL',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-postgres', 'postgresql://localhost:5432/mydb'],
    authType: 'Connection URI',
    authType_he: 'מחרוזת חיבור PostgreSQL',
    readOnly: true,
    featuredDefault: false,
    officialDocs: 'https://modelcontextprotocol.io/examples',
    summary_en: 'Inspect Postgres table schemas, indexes, and run safe read-only analytical SQL transactions.',
    summary_he: 'קריאת סכמות טבלאות, אינדקסים והרצת שאילתות SQL בטרנזקציית קריאה-בלבד בטוחה.',
    envVars: [],
  },
  {
    slug: 'supabase',
    name: 'Supabase Official MCP Server',
    vendor: 'Supabase',
    category: 'Cloud & Databases',
    category_he: 'מסדי נתונים ו-Backend',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@supabase/mcp-server-supabase@latest', '--access-token', '<SUPABASE_ACCESS_TOKEN>'],
    authType: 'Supabase Access Token',
    authType_he: 'טוקן גישה של Supabase',
    readOnly: false,
    featuredDefault: false,
    officialDocs: 'https://supabase.com/docs/guides/getting-started/mcp',
    summary_en: 'Create migrations, inspect RLS policies, query Postgres tables, and manage Edge Functions on Supabase.',
    summary_he: 'יצירת מיגרציות, בדיקת מדיניות אבטחה (RLS), תשאול טבלאות וניהול Edge Functions ב-Supabase.',
    envVars: ['SUPABASE_ACCESS_TOKEN'],
  },
  {
    slug: 'figma',
    name: 'Figma Dev Mode & Design Context MCP',
    vendor: 'Figma',
    category: 'Design & Frontend UI',
    category_he: 'עיצוב, UI ו-Design Tokens',
    transport: 'http',
    url: 'https://mcp.figma.com/mcp',
    authType: 'Figma OAuth',
    authType_he: 'אימות OAuth של Figma',
    readOnly: true,
    featuredDefault: false,
    officialDocs: 'https://help.figma.com/hc/en-us/articles/32132100833559',
    summary_en: 'Extract exact auto-layout specs, design variables, tokens, and Code Connect mappings from Figma frames into production code.',
    summary_he: 'שליפת מפרטי Auto-Layout, משתני עיצוב (Tokens) ורכיבים מקובצי Figma להמרה מדויקת לקוד פרונטאנד.',
    envVars: [],
  },
  {
    slug: 'context7',
    name: 'Context7 Live Library Documentation MCP',
    vendor: 'Upstash',
    category: 'Docs & Knowledge',
    category_he: 'תיעוד ספריות עדכני',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@upstash/context7-mcp@latest'],
    authType: 'None (Optional API Key)',
    authType_he: 'חינמי ללא מפתח חובה',
    readOnly: true,
    featuredDefault: true,
    officialDocs: 'https://github.com/upstash/context7',
    summary_en: 'Inject version-accurate, up-to-date SDK documentation and code examples into coding agents to eliminate hallucinated APIs.',
    summary_he: 'הזרקת תיעוד SDK עדכני ומדויק לפי גרסה לתוך סוכני קוד כדי למנוע שימוש בפקודות API מיושנות.',
    envVars: [],
  },
  {
    slug: 'playwright',
    name: 'Microsoft Playwright Browser Automation MCP',
    vendor: 'Microsoft',
    category: 'Browser & QA Testing',
    category_he: 'אוטומציית דפדפן ובדיקות QA',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@playwright/mcp@latest'],
    authType: 'Local Browser',
    authType_he: 'ריצה מקומית בדפדפן',
    readOnly: false,
    featuredDefault: false,
    officialDocs: 'https://github.com/microsoft/playwright-mcp',
    summary_en: 'Drive a real browser via accessibility trees for E2E testing, responsive layout inspection, and form verification.',
    summary_he: 'הפעלת דפדפן אמיתי לבדיקות קצה-לקצה (E2E), בדיקת רספונסיביות ואימות טפסים דרך עץ הנגישות.',
    envVars: [],
  },
  {
    slug: 'stripe',
    name: 'Stripe Payments & Billing Agent Toolkit MCP',
    vendor: 'Stripe',
    category: 'Payments & SaaS Ops',
    category_he: 'תשלומים, סליקה וחשבוניות',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@stripe/mcp', '--tools=all'],
    authType: 'Restricted API Key',
    authType_he: 'מפתח API מוגבל הרשאות',
    readOnly: false,
    featuredDefault: false,
    officialDocs: 'https://docs.stripe.com/agents',
    summary_en: 'Inspect subscriptions, invoices, payment links, customers, and webhook logs using scoped Stripe API permissions.',
    summary_he: 'בדיקת מנויים, חשבוניות, קישורי תשלום ולוגים של Webhooks ב-Stripe עם הרשאות מבוקרות.',
    envVars: ['STRIPE_SECRET_KEY'],
  },
  {
    slug: 'linear',
    name: 'Linear Issue Tracker & Roadmap MCP',
    vendor: 'Linear',
    category: 'Productivity & PM',
    category_he: 'ניהול משימות ומוצר',
    transport: 'http',
    url: 'https://mcp.linear.app/mcp',
    authType: 'Linear OAuth',
    authType_he: 'התחברות OAuth ל-Linear',
    readOnly: false,
    featuredDefault: false,
    officialDocs: 'https://linear.app/docs/mcp',
    summary_en: 'Search engineering issues, update sprint cycles, link PRs to tickets, and draft technical specs inside Linear.',
    summary_he: 'חיפוש משימות פיתוח, עדכון ספרינטים, קישור PRs לכרטיסים וכתיבת אפיונים טכניים ב-Linear.',
    envVars: [],
  },
  {
    slug: 'notion',
    name: 'Notion Official Workspace MCP',
    vendor: 'Notion',
    category: 'Productivity & PM',
    category_he: 'ניהול ידע ומסמכים',
    transport: 'http',
    url: 'https://mcp.notion.com/mcp',
    authType: 'Notion OAuth',
    authType_he: 'התחברות OAuth ל-Notion',
    readOnly: false,
    featuredDefault: false,
    officialDocs: 'https://developers.notion.com/docs/mcp',
    summary_en: 'Read and update Notion wikis, PRDs, engineering runbooks, and structured databases directly from your agent.',
    summary_he: 'קריאה ועדכון של מסמכי אפיון, מאגרי ידע וטבלאות ב-Notion מתוך סביבת העבודה של הסוכן.',
    envVars: [],
  },
  {
    slug: 'sentry',
    name: 'Sentry Production Error & Trace MCP',
    vendor: 'Sentry',
    category: 'Observability & Security',
    category_he: 'ניטור שגיאות ואבחון באגים',
    transport: 'http',
    url: 'https://mcp.sentry.dev/mcp',
    authType: 'Sentry OAuth',
    authType_he: 'התחברות OAuth ל-Sentry',
    readOnly: true,
    featuredDefault: false,
    officialDocs: 'https://docs.sentry.io/product/sentry-mcp/',
    summary_en: 'Fetch production stack traces, breadcrumbs, release regressions, and Seer root-cause summaries inside your IDE.',
    summary_he: 'שליפת Stack Traces מפרודקשן, שחזור שגיאות וניתוח שורש התקלה ישירות בתוך עורך הקוד.',
    envVars: [],
  },
  {
    slug: 'vercel',
    name: 'Vercel Deployments & Logs MCP',
    vendor: 'Vercel',
    category: 'Cloud & Edge Infra',
    category_he: 'פריסות פרונטאנד ולוגים',
    transport: 'http',
    url: 'https://mcp.vercel.com',
    authType: 'Vercel OAuth',
    authType_he: 'התחברות OAuth ל-Vercel',
    readOnly: false,
    featuredDefault: false,
    officialDocs: 'https://vercel.com/docs/mcp',
    summary_en: 'Inspect preview build logs, runtime errors, project environment settings, and Next.js / AI SDK documentation.',
    summary_he: 'בדיקת לוגים של בנייה וריצה, סביבות Preview ותיעוד Next.js ו-AI SDK בפרויקטים על Vercel.',
    envVars: [],
  },
];

function getMcpServerBySlug(slug) {
  if (!slug) return null;
  const clean = String(slug).toLowerCase().trim();
  return MCP_SERVERS.find((s) => s.slug === clean) || null;
}

/**
 * Builds a ready-to-paste MCP configuration JSON for the chosen IDE/client.
 * Supported clients: 'cursor', 'claude_desktop', 'vscode', 'windsurf', 'antigravity'.
 */
function buildMcpClientConfig({ slugs = [], client = 'cursor' } = {}) {
  const chosenSlugs = Array.isArray(slugs) && slugs.length > 0
    ? slugs
    : MCP_SERVERS.filter((s) => s.featuredDefault).map((s) => s.slug);

  const selected = chosenSlugs
    .map((sl) => getMcpServerBySlug(sl))
    .filter(Boolean);

  const targetClient = String(client || 'cursor').toLowerCase();
  const rootKey = targetClient === 'vscode' ? 'servers' : 'mcpServers';
  const entries = {};

  for (const srv of selected) {
    if (srv.transport === 'http') {
      if (targetClient === 'claude_desktop') {
        // Claude Desktop local config uses mcp-remote wrapper for HTTP servers when configured via claude_desktop_config.json
        entries[srv.slug] = {
          command: 'npx',
          args: ['-y', 'mcp-remote', srv.url],
        };
      } else if (targetClient === 'vscode') {
        entries[srv.slug] = {
          type: 'http',
          url: srv.url,
        };
      } else {
        // Cursor, Antigravity, Windsurf support direct Streamable HTTP `url` / `serverUrl`
        entries[srv.slug] = targetClient === 'windsurf'
          ? { serverUrl: srv.url }
          : { url: srv.url };
      }
    } else {
      const obj = {
        command: srv.command,
        args: srv.args,
      };
      if (Array.isArray(srv.envVars) && srv.envVars.length > 0) {
        obj.env = {};
        for (const k of srv.envVars) {
          obj.env[k] = `<YOUR_${k}>`;
        }
      }
      entries[srv.slug] = obj;
    }
  }

  const filePaths = {
    cursor: '.cursor/mcp.json',
    claude_desktop: '~/Library/Application Support/Claude/claude_desktop_config.json',
    vscode: '.vscode/mcp.json',
    windsurf: '~/.codeium/windsurf/mcp_config.json',
    antigravity: '~/.gemini/antigravity/mcp_config.json',
  };

  const configObject = { [rootKey]: entries };

  return {
    updatedAt: MCP_CATALOG_UPDATED,
    client: targetClient,
    configFilePath: filePaths[targetClient] || '.cursor/mcp.json',
    serverCount: selected.length,
    selectedSlugs: selected.map((s) => s.slug),
    configObject,
    configJson: JSON.stringify(configObject, null, 2),
  };
}

module.exports = {
  MCP_CATALOG_UPDATED,
  MCP_SERVERS,
  getMcpServerBySlug,
  buildMcpClientConfig,
};
