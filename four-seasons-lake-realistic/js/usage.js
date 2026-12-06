// AI usage box: remaining quota for Claude Code, Codex and Antigravity, read from usage.json next to index.html.
// The wallpaper can't read the apps' files itself, so ~/bin/ai_usage_feed.ps1 (a scheduled task) writes that
// file every few minutes from `ai_usage -Agent`. With no file (Wallpaper Engine, a browser, the task not set up)
// the box stays hidden. Countdowns tick locally between fetches, and a window whose reset time has passed shows
// as full, the same rule ai_usage uses.
W.Usage = (() => {
  const FETCH_MS = 60 * 1000, STALE_MIN = 6 * 60;
  const ROWS = [
    { tool: 'claude_code', name: 'Claude Code', h5: '5_hour', wk: 'weekly' },
    { tool: 'codex', name: 'Codex', h5: '5_hour', wk: 'weekly' },
    { tool: 'antigravity', name: 'Gemini', h5: 'gemini_5_hour', wk: 'gemini_weekly' },
    { tool: 'antigravity', name: 'AG Claude', h5: 'claude_gpt_5_hour', wk: 'claude_gpt_weekly' }
  ];
  let data = null, box = null;

  const span = mins => {
    if (mins < 1) return 'now';
    const d = Math.floor(mins / 1440), h = Math.floor(mins % 1440 / 60), m = Math.floor(mins % 60);
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
  };

  function cell(lim, now) {
    if (!lim) return '<div class="u-cell u-none">–</div>';
    let left = lim.remaining_percent, reset = lim.resets_at ? Date.parse(lim.resets_at) : 0;
    if (reset && reset <= now) { left = 100; reset = 0; }
    left = W.clamp(Math.round(left), 0, 100);
    const tone = left < 15 ? ' u-low' : left < 40 ? ' u-mid' : '';
    const when = reset ? span((reset - now) / 60000) : '';
    return `<div class="u-cell${tone}"><div class="u-bar"><i style="width:${left}%"></i></div>` +
      `<div class="u-num">${left}%<span>${when}</span></div></div>`;
  }

  function render() {
    if (!box) return;
    const show = W.S.showusage && data && data.limits && data.limits.length;
    box.className = (show ? '' : 'hidden ') + W.S.usagepos;
    if (!show) return;
    const now = Date.now(), find = (t, l) => data.limits.find(x => x.tool === t && x.limit === l);
    let html = '<div class="u-head"><span></span><span>5 hour</span><span>Week</span></div>';
    const stale = [];
    for (const r of ROWS) {
      const a = find(r.tool, r.h5), b = find(r.tool, r.wk);
      if (!a && !b) continue;
      const asOf = Date.parse((a || b).data_as_of);
      if (now - asOf > STALE_MIN * 60000) stale.push(`${r.name} ${span((now - asOf) / 60000)} old`);
      html += `<div class="u-row"><div class="u-name">${r.name}</div>${cell(a, now)}${cell(b, now)}</div>`;
    }
    const errs = (data.errors || []).map(e => e.split(':')[0] + ' unavailable');
    const foot = [...stale, ...errs].join('  ·  ');
    if (foot) html += `<div class="u-foot">${foot}</div>`;
    box.innerHTML = html;
  }

  async function load() {
    try {
      const res = await fetch('usage.json?t=' + Date.now(), { cache: 'no-store' });
      if (res.ok) data = await res.json();
    } catch (e) { /* no feed here: keep the last data, or stay hidden */ }
    render();
  }

  function init() {
    box = document.getElementById('usage');
    // Re-render when "Show AI usage" or its position changes; main.js owns the listener, so wrap it.
    const l = window.wallpaperPropertyListener;
    if (l && l.applyUserProperties) {
      const apply = l.applyUserProperties;
      l.applyUserProperties = p => { apply.call(l, p); render(); };
    }
    load();
    setInterval(load, FETCH_MS);
    setInterval(render, 30 * 1000);
    addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  }

  return { init, render };
})();
