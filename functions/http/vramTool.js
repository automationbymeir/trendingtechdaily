// functions/http/vramTool.js
// Bilingual SSR + Markdown Twin handler for Local LLM Hardware & VRAM Simulator ("Will It Run AI?"):
//   • EN: /tools/vram-calculator and /tools/vram-calculator/:slug
//   • HE: /he/tools/vram-calculator and /he/tools/vram-calculator/:slug

'use strict';

const {
  VRAM_LAST_UPDATED,
  QUANTIZATION_PRESETS,
  LOCAL_LLM_MODELS,
  HARDWARE_PROFILES,
  getVramModelBySlug,
  calculateVramCompatibility,
} = require('../services/vramCatalog');
const { wantsMarkdown, setAgentDiscoveryHeaders, buildFrontmatter } = require('./agentNegotiation');
const { BASE_URL, ASSET_VER, esc, renderToolPageShell } = require('./toolPageChrome');

function extractSlug(rawPath, isHe) {
  const clean = String(rawPath || '').replace(/\.md$/i, '').replace(/\/+$/, '');
  const prefix = isHe ? '/he/tools/vram-calculator' : '/tools/vram-calculator';
  if (clean === prefix || clean === '') return '';
  if (clean.startsWith(prefix + '/')) return clean.slice(prefix.length + 1).toLowerCase();
  return '';
}

function buildMeta(focusModel, sim, isHe) {
  const m = focusModel || LOCAL_LLM_MODELS[2];
  if (focusModel) {
    if (isHe) {
      return {
        title: `דרישות חומרה ו-VRAM עבור ${focusModel.name} ב-Ollama (${sim.breakdownGb.totalRequiredGb}GB ב-Q4) | TrendingTech Daily`,
        h1: `מחשבון חומרה ו-VRAM להרצת ${focusModel.name} מקומית`,
        description: `כמה זיכרון צריך להרצת ${focusModel.name} (${focusModel.paramsB}B)? ב-Q4_K_M נדרשים ${sim.breakdownGb.totalRequiredGb}GB VRAM (כולל 8K KV Cache). בדקו מהירות טוקנים לשנייה על RTX 4090/5090 ו-Mac M4.`,
      };
    }
    return {
      title: `${focusModel.name} VRAM Requirements & Local GPU / Mac Speed Calculator | TrendingTech Daily`,
      h1: `Can Your GPU or Mac Run ${focusModel.name}? Local VRAM Calculator`,
      description: `Exact VRAM & Unified Memory requirements for ${focusModel.name} (${focusModel.paramsB}B): ${sim.breakdownGb.totalRequiredGb} GB at Q4_K_M (8K context). Compare tokens/sec across RTX 3060/4090/5090 & Apple Silicon M4.`,
    };
  }

  if (isHe) {
    return {
      title: 'מחשבון חומרה ו-VRAM להרצת AI מקומי ו-Ollama (Gemma 4, Qwen 4, DeepSeek V4) | TrendingTech Daily',
      h1: 'מחשבון חומרה ו-VRAM להרצת מודלי AI מקומיים ("Will It Run?")',
      description: `בדקו אילו מודלי קוד פתוח עדכניים (Gemma 4 27B, Qwen 4 35B-A3B MoE, DeepSeek-V4, Llama 4) ירוצו חלק על כרטיס ה-RTX או ה-Mac שלכם — כולל חישוב משקולות, KV Cache וטוקנים לשנייה.`,
    };
  }

  return {
    title: 'Local LLM VRAM & Hardware Calculator (Dec 2026) — Gemma 4, Qwen 4, DeepSeek V4 & Ollama | TrendingTech Daily',
    h1: 'Local LLM Hardware & VRAM Compatibility Simulator ("Will It Run?")',
    description: 'Calculate exact GPU VRAM & Apple Silicon Unified Memory requirements (model weights + KV cache) and estimated tokens/sec across Google Gemma 4, Qwen 4 MoE, DeepSeek-V4 / R1, Llama 4 Scout, and Phi-4.',
  };
}

function buildFaqs(focusModel, sim, isHe) {
  if (isHe) {
    const list = [
      {
        q: 'איך מחשבים כמה VRAM צריך להרצת מודל שפה מקומי ב-Ollama?',
        a: 'נוסחת הזיכרון הכוללת מורכבת משלושה רכיבים: (1) משקל המודל לפי רמת הכיווץ — בכיווץ 4-ביט מומלץ (Q4_K_M) כל מיליארד פרמטרים צורך כ-0.61GB; (2) זיכרון ה-KV Cache שגדל באופן ליניארי עם חלון ההקשר (Context Window); (3) תקורת מנוע ההרצה (CUDA/Metal) של כ-0.7GB עד 1.5GB.',
      },
      {
        q: 'מה עדיף להרצת מודלים גדולים (70B+) מקומית: כרטיס NVIDIA RTX או Mac Studio עם Unified Memory?',
        a: 'למודלים בגודל 8B עד 32B, כרטיס NVIDIA RTX 4090 (24GB) או RTX 5090 (32GB) מספק מהירות גבוהה פי 2–3 בזכות רוחב פס זיכרון עצום (1,008–1,792 GB/s). לעומת זאת, למודלים של 70B עד 235B MoE, מחשבי MacBook Pro / Mac Studio עם 64GB–192GB Unified Memory הם הפתרון המשתלם והשקט ביותר.',
      },
      {
        q: 'איזה מודל קוד פתוח מקומי הכי טוב היום לעברית ולקוד?',
        a: 'בקטגוריית עד 24GB–32GB VRAM, המודל Google Gemma 4 27B מציג איכות עברית ומולטי-מודאל מעולה, ואילו לכתיבת קוד מקומית מהירה במיוחד Qwen 4 35B-A3B (ארכיטקטורת MoE עם 3B פרמטרים פעילים בלבד!) ו-Qwen3-Coder 32B מובילים בדיוקם.',
      },
    ];
    if (focusModel) {
      list.unshift({
        q: `איזה מחשב או כרטיס מסך מומלץ להרצת ${focusModel.name}?`,
        a: `בכיווץ Q4_K_M עם חלון הקשר של 8,192 טוקנים, ${focusModel.name} דורש כ-${sim.breakdownGb.totalRequiredGb}GB של זיכרון פנוי. החומרה המינימלית המומלצת להרצה חלקה היא ${sim.recommendedHardware.name}.`,
      });
    }
    return list;
  }

  const enList = [
    {
      q: 'How is local LLM VRAM consumption calculated?',
      a: 'Total VRAM equals Model Weights ((Parameters × Bits-per-Weight) ÷ 8) + KV Cache Memory (which scales linearly with active context length and GQA head ratio) + ~0.7–1.5 GB CUDA/Metal compute buffer.',
    },
    {
      q: 'Why do Mixture-of-Experts (MoE) models generate tokens so fast on Apple Silicon?',
      a: 'LLM token generation is memory-bandwidth bound. While an MoE model like Llama 4 Scout (109B total, 17B active) requires enough Unified Memory to hold all 109B weights, only the 17B active weights are read from RAM per token—delivering 17B-class tok/s speeds with 100B+ knowledge capacity.',
    },
    {
      q: 'Does Q4_K_M quantization hurt coding or multilingual accuracy?',
      a: 'Modern k-quant Q4_K_M retains ~97% of FP16 benchmark perplexity while cutting memory requirements by ~70%. For ultra-sensitive math or small (<8B) models, stepping up to Q6_K or Q8_0 preserves >99% fidelity.',
    },
  ];
  if (focusModel) {
    enList.unshift({
      q: `What GPU or Mac is required to run ${focusModel.name} locally?`,
      a: `At Q4_K_M quantization with an 8,192-token context window, ${focusModel.name} requires ${sim.breakdownGb.totalRequiredGb} GB of VRAM/Unified Memory. Minimum recommended hardware for 100% in-memory execution: ${sim.recommendedHardware.name}.`,
    });
  }
  return enList;
}

async function serveVramPage(req, res, isHe) {
  const slug = extractSlug(req.path, isHe);
  let focusModel = null;
  if (slug) {
    focusModel = getVramModelBySlug(slug);
    if (!focusModel) {
      res.status(404).send(isHe ? 'המודל המקומי המבוקש לא נמצא במחשבון.' : 'Requested local LLM slug not found.');
      return;
    }
  }

  const enPath = focusModel ? `/tools/vram-calculator/${focusModel.slug}` : '/tools/vram-calculator';
  const hePath = focusModel ? `/he/tools/vram-calculator/${focusModel.slug}` : '/he/tools/vram-calculator';
  const canonicalPath = isHe ? hePath : enPath;

  setAgentDiscoveryHeaders(res, { canonicalPath, markdownPath: `${canonicalPath}.md` });

  const sim = calculateVramCompatibility({
    modelSlug: (focusModel && focusModel.slug) || req.query.model || 'gemma-4-27b',
    hardwareId: req.query.hw || 'rtx-4090-24gb',
    quantId: req.query.quant || 'Q4_K_M',
    contextTokens: req.query.ctx || 8192,
    kvCacheQuantized: req.query.kvq8 === '1',
  });

  if (req.query.format === 'json') {
    res.set('Cache-Control', 'public, max-age=300, s-maxage=900');
    res.status(200).json(sim);
    return;
  }

  const meta = buildMeta(focusModel, sim, isHe);
  const faqs = buildFaqs(focusModel, sim, isHe);

  if (wantsMarkdown(req)) {
    let md = buildFrontmatter({
      title: meta.title,
      description: meta.description,
      canonical: `${BASE_URL}${canonicalPath}`,
      lastUpdated: VRAM_LAST_UPDATED,
    });
    md += `# ${meta.h1}\n\n> ${meta.description}\n\n`;
    md += `## Hardware Compatibility Matrix for ${sim.model.name} (Q4_K_M · 8K Context · ${sim.breakdownGb.totalRequiredGb} GB Required)\n\n`;
    md += `| Hardware | Total Memory (Usable) | Bandwidth | Fit Verdict | Est. Speed |\n|---|---:|---:|---|---:|\n`;
    for (const h of HARDWARE_PROFILES) {
      const r = calculateVramCompatibility({ modelSlug: sim.model.slug, hardwareId: h.id, quantId: 'Q4_K_M', contextTokens: 8192 });
      md += `| ${h.name} | ${h.vramGb} GB (${h.usableVramGb} GB) | ${h.bandwidthGBs} GB/s | ${r.verdict} | ${r.estimatedTokensPerSec > 0 ? `~${r.estimatedTokensPerSec} tok/s` : 'N/A'} |\n`;
    }
    res.set('Cache-Control', 'public, max-age=300, s-maxage=900');
    res.type('text/markdown; charset=utf-8').status(200).send(md);
    return;
  }

  const isEmbed = req.query.embed === '1';
  const canonicalUrl = `${BASE_URL}${canonicalPath}`;
  const embedIframeSnippet = `<iframe src="${BASE_URL}${isHe ? '/he' : ''}/tools/vram-calculator?embed=1" width="100%" height="760" style="border:1px solid #222;border-radius:14px;" loading="lazy" title="${esc(meta.h1)}"></iframe>\n<p style="font-size:12px;margin-top:6px;">${isHe ? 'מופעל על ידי' : 'Powered by'} <a href="${canonicalUrl}" target="_blank" rel="noopener">${isHe ? 'סימולטור חומרה ו-VRAM של TrendingTech Daily' : 'TrendingTech Daily Local LLM VRAM Calculator'}</a></p>`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: meta.h1,
      url: `${BASE_URL}${canonicalPath}`,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Windows, macOS, Linux',
      inLanguage: isHe ? 'he-IL' : 'en-US',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: meta.description,
      publisher: { '@type': 'Organization', name: 'TrendingTech Daily', url: BASE_URL },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: isHe ? 'טבלת דרישות VRAM ומהירות הרצת מודלי AI מקומיים (2026)' : '2026 Open-Weight Local LLM VRAM & GPU/Mac Bandwidth Dataset',
      description: meta.description,
      url: `${BASE_URL}${canonicalPath}`,
      dateModified: VRAM_LAST_UPDATED,
      isAccessibleForFree: true,
      license: 'https://creativecommons.org/licenses/by/4.0/',
      creator: { '@type': 'Organization', name: 'TrendingTech Daily', url: BASE_URL },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
  ];

  const matrixRowsHtml = HARDWARE_PROFILES.map((h) => {
    const r = calculateVramCompatibility({ modelSlug: sim.model.slug, hardwareId: h.id, quantId: 'Q4_K_M', contextTokens: 8192 });
    const cls = r.verdict === 'fits' ? 'operational' : (r.verdict === 'wont_fit' ? 'outage' : 'degraded');
    const lbl = r.verdict === 'fits'
      ? (isHe ? 'ירוץ חלק' : 'Smooth')
      : r.verdict === 'tight'
        ? (isHe ? 'גבולי' : 'Tight Fit')
        : r.verdict === 'partial_cpu'
          ? (isHe ? 'זליגת CPU' : 'CPU Spill')
          : (isHe ? 'לא נכנס' : 'Too Large');
    return `<tr>
      <td style="font-weight:700;color:#fff;">${esc(h.name)}</td>
      <td class="ttd-mono">${h.vramGb} GB (${h.usableVramGb} GB)</td>
      <td class="ttd-mono">${h.bandwidthGBs} GB/s</td>
      <td class="ttd-mono">${r.breakdownGb.totalRequiredGb} GB</td>
      <td><span class="ttd-status-pill ${cls}">${esc(lbl)}</span></td>
      <td class="ttd-mono" style="font-weight:700;">${r.estimatedTokensPerSec > 0 ? `~${r.estimatedTokensPerSec} tok/s` : '—'}</td>
    </tr>`;
  }).join('');

  const mainInnerHtml = `
    ${isEmbed ? '' : `
    <nav class="ttd-tool-breadcrumb" aria-label="Breadcrumb">
      <a href="${isHe ? '/he' : '/'}">${isHe ? 'ראשי' : 'Home'}</a>
      <span>/</span>
      <a href="${isHe ? '/he/tools/vram-calculator' : '/tools/vram-calculator'}">${isHe ? 'מחשבון VRAM ל-AI מקומי' : 'Local LLM VRAM Calculator'}</a>
      ${focusModel ? `<span>/</span><span aria-current="page">${esc(focusModel.name)}</span>` : ''}
    </nav>`}

    <section class="ttd-tool-hero">
      <div class="ttd-tool-kicker">
        <i class="bi bi-gpu-card" aria-hidden="true"></i>
        <span>${isHe ? 'סימולטור חומרה ו-Ollama · מעודכן דצמבר 2026' : 'Local GPU & Apple Silicon Simulator · Dec 2026'}</span>
      </div>
      <h1>${esc(meta.h1)}</h1>
      <p class="ttd-tool-lead">${esc(meta.description)}</p>
      <div class="ttd-answer-box">
        ${isHe
          ? `<strong>תקציר מהיר (${esc(sim.model.name)}):</strong> בכיווץ מומלץ <span class="ttd-mono">Q4_K_M</span> עם חלון הקשר 8K נדרשים <strong class="ttd-mono">${sim.breakdownGb.totalRequiredGb} GB</strong> של זיכרון פנוי. החומרה המינימלית המומלצת להרצה מלאה בזיכרון: <strong>${esc(sim.recommendedHardware.name)}</strong>.`
          : `<strong>Answer-First Summary (${esc(sim.model.name)}):</strong> Requires <strong class="ttd-mono">${sim.breakdownGb.totalRequiredGb} GB</strong> VRAM/Unified Memory at <span class="ttd-mono">Q4_K_M</span> (8K context). Recommended minimum hardware for 100% in-memory speed: <strong>${esc(sim.recommendedHardware.name)}</strong>.`}
      </div>
    </section>

    <div class="ttd-toolbar">
      <div class="ttd-action-group">
        <a id="vram-whatsapp-btn" class="ttd-btn-ghost" href="https://api.whatsapp.com/send?text=${encodeURIComponent(`${meta.h1} — ${canonicalUrl}`)}" target="_blank" rel="noopener noreferrer" style="border-color:rgba(37,211,102,0.4);color:#4ade80;">
          <i class="bi bi-whatsapp" aria-hidden="true"></i>
          <span>WhatsApp</span>
        </a>
        <button type="button" id="vram-share-btn" class="ttd-btn-ghost">
          <i class="bi bi-link-45deg" aria-hidden="true"></i>
          <span>${isHe ? 'העתק קישור למפרט זה' : 'Copy Hardware Link'}</span>
        </button>
        ${isEmbed ? '' : `
        <button type="button" id="vram-embed-toggle" class="ttd-btn-ghost">
          <i class="bi bi-code-slash" aria-hidden="true"></i>
          <span>${isHe ? 'הטמעת ווידג׳ט בחינם' : 'Embed Free Widget'}</span>
        </button>
        <a class="ttd-btn-ghost" href="${isHe ? enPath : hePath}">
          <i class="bi bi-translate" aria-hidden="true"></i>
          <span>${isHe ? 'English' : 'עברית'}</span>
        </a>`}
      </div>
    </div>

    <div id="vram-embed-box" class="ttd-embed-box" hidden>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.45rem;">
        <label for="vram-embed-snippet" style="display:block;font-size:0.84rem;font-weight:700;margin:0;">
          ${isHe ? 'העתיקו קוד HTML להטמעת סימולטור ה-VRAM באתר או בבלוג שלכם (100% חינם):' : 'Copy this HTML snippet to embed the live VRAM simulator on your docs or blog (100% free):'}
        </label>
        <button type="button" id="vram-copy-embed-btn" class="ttd-btn-ghost" style="padding:0.28rem 0.65rem;font-size:0.78rem;">
          <i class="bi bi-clipboard-check" aria-hidden="true"></i>
          <span>${isHe ? 'העתק קוד הטמעה' : 'Copy Embed HTML'}</span>
        </button>
      </div>
      <textarea id="vram-embed-snippet" class="ttd-embed-code" rows="3" readonly onclick="this.select()" style="width:100%;font-family:monospace;resize:vertical;">${esc(embedIframeSnippet)}</textarea>
    </div>

    <div class="ttd-calc-grid">
      <section class="ttd-card" aria-labelledby="vram-cfg-heading">
        <div class="ttd-card-header">
          <h2 id="vram-cfg-heading" class="ttd-card-title">
            <i class="bi bi-cpu-fill" aria-hidden="true"></i>
            <span>${isHe ? 'בחירת מודל, חומרה וכיווץ' : 'Select Model, Hardware & Quantization'}</span>
          </h2>
        </div>

        <div class="ttd-control-row">
          <label for="vram-model-select" class="ttd-control-label">${isHe ? 'מודל שפה בקוד פתוח (Ollama / llama.cpp)' : 'Open-Weight LLM Model'}</label>
          <select id="vram-model-select" class="ttd-select">
            ${LOCAL_LLM_MODELS.map((m) => `<option value="${esc(m.slug)}"${m.slug === sim.model.slug ? ' selected' : ''}>${esc(m.name)} (${m.paramsB}B)</option>`).join('')}
          </select>
        </div>

        <div class="ttd-control-row">
          <label for="vram-hw-select" class="ttd-control-label">${isHe ? 'כרטיס מסך (GPU) או מחשב Mac' : 'Target GPU or Apple Silicon Mac'}</label>
          <select id="vram-hw-select" class="ttd-select">
            ${HARDWARE_PROFILES.map((h) => `<option value="${esc(h.id)}"${h.id === sim.hardware.id ? ' selected' : ''}>${esc(h.name)} · ${h.bandwidthGBs} GB/s</option>`).join('')}
          </select>
        </div>

        <div class="ttd-control-row">
          <label for="vram-quant-select" class="ttd-control-label">${isHe ? 'רמת כיווץ משקולות (Quantization)' : 'Quantization Precision'}</label>
          <select id="vram-quant-select" class="ttd-select">
            ${QUANTIZATION_PRESETS.map((q) => `<option value="${esc(q.id)}">${esc(isHe ? q.label_he : q.label)}</option>`).join('')}
          </select>
        </div>

        <div class="ttd-control-row">
          <div class="ttd-control-label">
            <label for="vram-ctx-range">${isHe ? 'גודל חלון הקשר פעיל (Context Window)' : 'Active Context Window (Tokens)'}</label>
            <span id="vram-ctx-val" class="ttd-control-val">8,192 tok</span>
          </div>
          <input id="vram-ctx-range" class="ttd-range" type="range" min="2048" max="65536" step="2048" value="8192">
        </div>

        <label class="ttd-check-card">
          <input id="vram-kvq8-check" type="checkbox">
          <div>
            <strong>${isHe ? 'כיווץ KV Cache ל-8 ביט (OLLAMA_KV_CACHE_TYPE=q8_0)' : 'Enable 8-bit KV Cache Quantization (q8_0)'}</strong>
            <div style="color:#9ca7ba;font-size:0.79rem;">${isHe ? 'מצמצם בחצי את צריכת הזיכרון של שיחות ארוכות כמעט ללא פגיעה באיכות' : 'Cuts long-context KV memory footprint by ~48% with negligible quality loss'}</div>
          </div>
        </label>
      </section>

      <section class="ttd-card" aria-labelledby="vram-result-heading">
        <div class="ttd-card-header">
          <h2 id="vram-result-heading" class="ttd-card-title">
            <i class="bi bi-lightning-charge-fill" aria-hidden="true"></i>
            <span>${isHe ? 'תוצאת תאימות ומהירות משוערת' : 'Compatibility Verdict & Speed Estimate'}</span>
          </h2>
        </div>

        <div id="vram-verdict-box" class="ttd-vram-verdict verdict-${esc(sim.verdict)}">
          <div id="vram-verdict-title" style="font-size:1.14rem;font-weight:800;color:#fff;margin-bottom:0.25rem;">
            ${sim.verdict === 'fits' ? (isHe ? `✓ ירוץ חלק בזיכרון המלא (~${sim.estimatedTokensPerSec} טוקנים/שנייה)` : `✓ Runs Smoothly in VRAM (~${sim.estimatedTokensPerSec} tok/s)`) : esc(sim.verdict)}
          </div>
          <div id="vram-verdict-sub" style="font-size:0.88rem;color:#cbd5e1;"></div>
          <div class="ttd-stacked-meter" aria-hidden="true">
            <div id="vram-seg-weights" class="ttd-meter-seg-weights" style="width:60%"></div>
            <div id="vram-seg-kv" class="ttd-meter-seg-kv" style="width:12%"></div>
            <div id="vram-seg-overhead" class="ttd-meter-seg-overhead" style="width:6%"></div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:0.85rem;font-size:0.76rem;color:#cbd5e1;">
            <span><span style="color:#38bdf8;">●</span> ${isHe ? 'משקולות מודל' : 'Model Weights'}</span>
            <span><span style="color:#a855f7;">●</span> KV Cache</span>
            <span><span style="color:#f59e0b;">●</span> ${isHe ? 'תקורת CUDA/Metal' : 'Runtime Buffer'}</span>
          </div>
        </div>

        <div class="ttd-token-stats">
          <div class="ttd-stat-tile">
            <div class="ttd-stat-label">${isHe ? 'סה״כ זיכרון נדרש / זמין' : 'Required / Usable GB'}</div>
            <div id="vram-stat-total" class="ttd-stat-num">${sim.breakdownGb.totalRequiredGb} / ${sim.hardware.usableVramGb} GB</div>
          </div>
          <div class="ttd-stat-tile">
            <div class="ttd-stat-label">${isHe ? 'משקולות המודל' : 'Weights Footprint'}</div>
            <div id="vram-stat-weights" class="ttd-stat-num">${sim.breakdownGb.weightsGb} GB</div>
          </div>
          <div class="ttd-stat-tile">
            <div class="ttd-stat-label">${isHe ? 'זיכרון KV Cache' : 'KV Cache RAM'}</div>
            <div id="vram-stat-kv" class="ttd-stat-num">${sim.breakdownGb.kvCacheGb} GB</div>
          </div>
          <div class="ttd-stat-tile is-tax">
            <div class="ttd-stat-label">${isHe ? 'מהירות יצירה משוערת' : 'Est. Throughput'}</div>
            <div id="vram-stat-tps" class="ttd-stat-num">~${sim.estimatedTokensPerSec} tok/s</div>
          </div>
        </div>

        <div class="ttd-cli-box">
          <code id="vram-ollama-code">${esc(sim.model.ollamaCmd)}</code>
          <button type="button" id="vram-copy-cmd" class="ttd-btn-ghost" style="padding:0.32rem 0.65rem;font-size:0.78rem;">
            ${isHe ? 'העתק פקודה' : 'Copy CLI'}
          </button>
        </div>
      </section>
    </div>

    <section aria-labelledby="vram-matrix-heading">
      <h2 id="vram-matrix-heading" style="font-size:1.25rem;font-weight:800;margin-bottom:0.85rem;">
        ${isHe ? 'טבלת תאימות ומהירות חומרה מלאה למודל הנבחר' : 'Full GPU & Apple Silicon Compatibility Matrix'}
      </h2>
      <div class="ttd-table-wrap">
        <table class="ttd-data-table">
          <thead>
            <tr>
              <th>${isHe ? 'חומרה (GPU / Mac)' : 'Hardware Profile'}</th>
              <th>${isHe ? 'זיכרון (זמין ל-AI)' : 'Total (Usable)'}</th>
              <th>${isHe ? 'רוחב פס' : 'Bandwidth'}</th>
              <th>${isHe ? 'נדרש למודל' : 'Model Need'}</th>
              <th>${isHe ? 'סטטוס תאימות' : 'Fit Status'}</th>
              <th>${isHe ? 'טוקנים לשנייה' : 'Est. Speed'}</th>
            </tr>
          </thead>
          <tbody id="vram-hw-matrix-tbody">${matrixRowsHtml}</tbody>
        </table>
      </div>
    </section>

    ${isEmbed ? '' : `
    <section aria-labelledby="vram-pills-heading">
      <h2 id="vram-pills-heading" style="font-size:1.1rem;font-weight:700;margin-bottom:0.75rem;">
        ${isHe ? 'בדיקת דרישות VRAM לפי מודל קוד פתוח:' : 'Dedicated Local Model VRAM Guides:'}
      </h2>
      <div class="ttd-pill-cloud">
        ${LOCAL_LLM_MODELS.map((m) => `<a class="ttd-pill-link${focusModel && focusModel.slug === m.slug ? ' active' : ''}" href="${isHe ? '/he' : ''}/tools/vram-calculator/${esc(m.slug)}">${esc(m.name)}</a>`).join('')}
      </div>
    </section>

    <section aria-labelledby="vram-faq-heading">
      <h2 id="vram-faq-heading" style="font-size:1.25rem;font-weight:800;margin-bottom:0.75rem;">
        ${isHe ? 'שאלות נפוצות על הרצת מודלי AI מקומיים' : 'Frequently Asked Questions — Local LLM Hardware & Ollama'}
      </h2>
      <div class="ttd-faq-list">
        ${faqs.map((f) => `<article class="ttd-faq-item"><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></article>`).join('')}
      </div>
    </section>`}
  `;

  const payloadJson = JSON.stringify({
    lang: isHe ? 'he' : 'en',
    focusSlug: focusModel ? focusModel.slug : '',
    models: LOCAL_LLM_MODELS,
    hardware: HARDWARE_PROFILES,
    quants: QUANTIZATION_PRESETS,
  }).replace(/</g, '\\u003c');

  const html = renderToolPageShell({
    isHe,
    isEmbed,
    title: meta.title,
    description: meta.description,
    enPath,
    hePath,
    jsonLd,
    mainInnerHtml,
    extraFooterScripts: `<script id="server-vram-catalog" type="application/json">${payloadJson}</script>
  <script src="/js/vram-calculator.js?v=${ASSET_VER}" defer></script>`,
  });

  res.set('Cache-Control', 'public, max-age=300, s-maxage=900, stale-while-revalidate=1800');
  res.type('text/html; charset=utf-8').status(200).send(html);
}

module.exports = {
  handleVramTool: (req, res) => serveVramPage(req, res, false),
  handleHeVramTool: (req, res) => serveVramPage(req, res, true),
};
