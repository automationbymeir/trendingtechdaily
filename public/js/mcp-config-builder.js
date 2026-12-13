// public/js/mcp-config-builder.js
// Interactive MCP Server Stack Selector & 1-Click mcp_config.json Generator.

(function () {
  'use strict';

  var dataEl = document.getElementById('server-mcp-catalog');
  if (!dataEl) return;

  var payload;
  try {
    payload = JSON.parse(dataEl.textContent || '{}');
  } catch (e) {
    return;
  }

  var servers = payload.servers || [];
  var lang = payload.lang === 'he' ? 'he' : 'en';
  var focusSlug = payload.focusSlug || '';

  var selectedSet = new Set();
  servers.forEach(function (s) {
    if (s.featuredDefault || (focusSlug && s.slug === focusSlug)) {
      selectedSet.add(s.slug);
    }
  });

  var currentClient = 'cursor';
  var filePaths = {
    cursor: '.cursor/mcp.json',
    claude_desktop: '~/Library/Application Support/Claude/claude_desktop_config.json',
    vscode: '.vscode/mcp.json',
    windsurf: '~/.codeium/windsurf/mcp_config.json',
    antigravity: '~/.gemini/antigravity/mcp_config.json'
  };

  var elPre = document.getElementById('mcp-json-output');
  var elPathLabel = document.getElementById('mcp-target-path');
  var elCountBadge = document.getElementById('mcp-selected-count');
  var elSearch = document.getElementById('mcp-search-input');

  function buildJsonString() {
    var rootKey = currentClient === 'vscode' ? 'servers' : 'mcpServers';
    var entries = {};

    servers.forEach(function (srv) {
      if (!selectedSet.has(srv.slug)) return;
      if (srv.transport === 'http') {
        if (currentClient === 'claude_desktop') {
          entries[srv.slug] = { command: 'npx', args: ['-y', 'mcp-remote', srv.url] };
        } else if (currentClient === 'vscode') {
          entries[srv.slug] = { type: 'http', url: srv.url };
        } else if (currentClient === 'windsurf') {
          entries[srv.slug] = { serverUrl: srv.url };
        } else {
          entries[srv.slug] = { url: srv.url };
        }
      } else {
        var item = { command: srv.command, args: srv.args };
        if (Array.isArray(srv.envVars) && srv.envVars.length > 0) {
          item.env = {};
          srv.envVars.forEach(function (k) { item.env[k] = '<YOUR_' + k + '>'; });
        }
        entries[srv.slug] = item;
      }
    });

    var wrapper = {};
    wrapper[rootKey] = entries;
    return JSON.stringify(wrapper, null, 2);
  }

  function renderOutput() {
    var json = buildJsonString();
    if (elPre) elPre.textContent = json;
    if (elPathLabel) elPathLabel.textContent = filePaths[currentClient] || '.cursor/mcp.json';
    if (elCountBadge) elCountBadge.textContent = String(selectedSet.size);

    document.querySelectorAll('[data-mcp-card]').forEach(function (card) {
      var slug = card.getAttribute('data-mcp-card');
      var cb = card.querySelector('input[type="checkbox"]');
      var active = selectedSet.has(slug);
      card.classList.toggle('is-selected', active);
      if (cb) cb.checked = active;
    });
  }

  document.querySelectorAll('[data-mcp-checkbox]').forEach(function (cb) {
    cb.addEventListener('change', function () {
      var slug = cb.getAttribute('data-mcp-checkbox');
      if (cb.checked) selectedSet.add(slug);
      else selectedSet.delete(slug);
      renderOutput();
    });
  });

  document.querySelectorAll('[data-mcp-client]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      currentClient = btn.getAttribute('data-mcp-client') || 'cursor';
      document.querySelectorAll('[data-mcp-client]').forEach(function (b) {
        var act = b === btn;
        b.classList.toggle('active', act);
        b.setAttribute('aria-pressed', act ? 'true' : 'false');
      });
      renderOutput();
    });
  });

  if (elSearch) {
    elSearch.addEventListener('input', function () {
      var q = (elSearch.value || '').trim().toLowerCase();
      document.querySelectorAll('[data-mcp-card]').forEach(function (card) {
        var hay = (card.getAttribute('data-search-hay') || '').toLowerCase();
        card.style.display = (!q || hay.includes(q)) ? '' : 'none';
      });
    });
  }

  var copyBtn = document.getElementById('mcp-copy-json-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var json = buildJsonString();
      if (navigator.clipboard) {
        navigator.clipboard.writeText(json).then(function () {
          var orig = copyBtn.textContent;
          copyBtn.textContent = lang === 'he' ? '✓ הקונפיגורציה הועתקה!' : '✓ JSON Copied!';
          setTimeout(function () { copyBtn.textContent = orig; }, 2200);
        });
      }
    });
  }

  var downloadBtn = document.getElementById('mcp-download-json-btn');
  if (downloadBtn) {
    downloadBtn.addEventListener('click', function () {
      var blob = new Blob([buildJsonString()], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = currentClient === 'vscode' ? 'mcp.json' : 'mcp_config.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  renderOutput();
})();
