// github-trending.js — Populates #trending-github-list if not already SSR-hydrated.
(function () {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function formatStars(n) {
    var num = Number(n) || 0;
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(num);
  }

  var CURATED_FALLBACK = [
    { full_name: 'modelcontextprotocol/servers', html_url: 'https://github.com/modelcontextprotocol/servers', description: 'Official reference Model Context Protocol (MCP) servers for AI agents and IDEs.', stargazers_count: 42800, language: 'TypeScript' },
    { full_name: 'ollama/ollama', html_url: 'https://github.com/ollama/ollama', description: 'Run Gemma 4, Qwen 4, DeepSeek V4, and Llama 4 locally on macOS, Linux, and Windows.', stargazers_count: 138000, language: 'Go' },
    { full_name: 'langchain-ai/langgraph', html_url: 'https://github.com/langchain-ai/langgraph', description: 'Build resilient, stateful, multi-actor AI agent workflows as graphs.', stargazers_count: 14900, language: 'Python' },
    { full_name: 'cloudflare/agents', html_url: 'https://github.com/cloudflare/agents', description: 'Build and deploy stateful AI agents on Cloudflare Workers and Durable Objects.', stargazers_count: 5400, language: 'TypeScript' },
    { full_name: 'modjolt/modjolt', html_url: 'https://github.com/modjolt/modjolt', description: 'Local-first vibe modding for Claude Code with Red/Green behavioral verification.', stargazers_count: 25, language: 'JavaScript' }
  ];

  function renderRepos(listEl, loaderEl, repos) {
    if (loaderEl) loaderEl.style.display = 'none';
    listEl.className = 'd-flex flex-column gap-2 p-0 mb-0';
    listEl.innerHTML = repos.slice(0, 5).map(function (repo, idx, arr) {
      var rawDesc = String(repo.description || '');
      var desc = rawDesc ? esc(rawDesc.slice(0, 88)) + (rawDesc.length > 88 ? '…' : '') : '';
      var lang = repo.language ? '<span class="text-muted" style="font-family:var(--font-mono);font-size:0.7rem;">' + esc(repo.language) + '</span>' : '';
      var borderCls = idx < arr.length - 1 ? ' pb-2 border-bottom' : '';
      return (
        '<li class="py-1' + borderCls + '" style="border-color:var(--border-color) !important; list-style:none;">' +
          '<div class="d-flex justify-content-between align-items-start gap-2">' +
            '<div style="min-width:0; flex:1;">' +
              '<a href="' + esc(repo.html_url) + '" target="_blank" rel="noopener noreferrer" class="fw-bold d-block text-truncate" style="color:var(--text-main); text-decoration:none; font-size:0.86rem;">' + esc(repo.full_name) + '</a>' +
              (desc ? '<p class="small text-muted mb-1" style="font-size:0.78rem; line-height:1.35;">' + desc + '</p>' : '') +
              lang +
            '</div>' +
            '<span class="badge flex-shrink-0" style="background:var(--bg-surface-elevated); border:1px solid var(--border-color); color:#facc15; font-family:var(--font-mono); font-size:0.72rem;">★ ' + esc(formatStars(repo.stargazers_count)) + '</span>' +
          '</div>' +
        '</li>'
      );
    }).join('');
  }

  function init() {
    var listEl = document.getElementById('trending-github-list');
    var loaderEl = document.getElementById('trending-github-loader');
    if (!listEl) return;

    // Skip network fetch if SSR already hydrated the list
    if (listEl.children && listEl.children.length > 0) {
      if (loaderEl) loaderEl.style.display = 'none';
      return;
    }

    var since = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString().split('T')[0];
    var q = encodeURIComponent('created:>' + since + ' stars:>25 (topic:ai OR topic:llm OR topic:mcp OR topic:agents OR topic:developer-tools)');
    var apiUrl = 'https://api.github.com/search/repositories?q=' + q + '&sort=stars&order=desc&per_page=8';

    fetch(apiUrl, { headers: { 'Accept': 'application/vnd.github+json' } })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        var clean = (data.items || []).filter(function (r) {
          return r && r.full_name && r.html_url && !/crack|cheat|spoof|bypass|hack-tool|casino|porn/i.test(r.full_name + ' ' + (r.description || ''));
        });
        renderRepos(listEl, loaderEl, clean.length >= 3 ? clean : CURATED_FALLBACK);
      })
      .catch(function () {
        renderRepos(listEl, loaderEl, CURATED_FALLBACK);
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
