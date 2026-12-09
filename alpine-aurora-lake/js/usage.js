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

  // Drag the box anywhere with the left button, like the clock. The box ignores the pointer (desktop input only
  // arrives as forwarded events), so the listeners sit on the window and test its bounds. The spot is kept as
  // fractions of the screen and remembers which "AI usage position" preset it replaced; picking another preset
  // clears it.
  const KEY = 'alpineAuroraLake.usageSpot', GRAB = 6, THRESHOLD = 4;
  let spot = null, drag = null;
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Number.isFinite(s.x) && Number.isFinite(s.y)) spot = s;
  } catch (e) { /* no storage: still drags, just isn't remembered */ }
  const saveSpot = () => {
    try { if (spot) localStorage.setItem(KEY, JSON.stringify(spot)); else localStorage.removeItem(KEY); } catch (e) {}
  };

  function place() {
    if (!box) return;
    const st = box.style;
    if (!spot) { st.left = st.top = st.right = st.bottom = ''; return; }
    st.right = st.bottom = 'auto';
    st.left = W.clamp(spot.x * innerWidth, 0, Math.max(0, innerWidth - box.offsetWidth)) + 'px';
    st.top = W.clamp(spot.y * innerHeight, 0, Math.max(0, innerHeight - box.offsetHeight)) + 'px';
  }

  function endDrag() {
    if (drag && drag.moved) saveSpot();
    drag = null;
  }

  addEventListener('pointerdown', e => {
    endDrag(); // a release over another window never reaches the page
    if (e.button !== 0 || !box || box.classList.contains('hidden')) return;
    const r = box.getBoundingClientRect();
    if (e.clientX < r.left - GRAB || e.clientX > r.right + GRAB || e.clientY < r.top - GRAB || e.clientY > r.bottom + GRAB) return;
    drag = { sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, moved: false };
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    if (!e.buttons) { endDrag(); return; }
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < THRESHOLD) return;
    drag.moved = true;
    spot = { x: (e.clientX - drag.ox) / innerWidth, y: (e.clientY - drag.oy) / innerHeight, base: W.S.usagepos };
    place();
  });
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);
  addEventListener('resize', place);

  const span = mins => {
    if (mins <= 0) return 'now';
    if (mins < 1) return `${Math.ceil(mins * 60)}s`;
    if (mins < 10) return `${Math.floor(mins)}m ${String(Math.floor(mins * 60 % 60)).padStart(2, '0')}s`;
    const d = Math.floor(mins / 1440), h = Math.floor(mins % 1440 / 60), m = Math.floor(mins % 60);
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
  };

  function cell(lim, now) {
    if (!lim) return '<div class="u-cell u-none">–</div>';
    let left = lim.remaining_percent, reset = lim.resets_at ? Date.parse(lim.resets_at) : 0;
    if (reset && reset <= now) { left = 100; reset = 0; }
    left = W.clamp(Math.round(left), 0, 100);
    const tone = left < 20 ? ' u-low' : left < 50 ? ' u-mid' : '';
    const when = reset ? span((reset - now) / 60000) : '';
    return `<div class="u-cell${tone}"><div class="u-num">${left}%<span>${when}</span></div>` +
      `<div class="u-bar"><i style="width:${left}%"></i></div></div>`;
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
      if (now - asOf > STALE_MIN * 60000) stale.push(`${r.name} last updated ${span((now - asOf) / 60000)} ago`);
      html += `<div class="u-row"><div class="u-name">${r.name}</div>${cell(a, now)}${cell(b, now)}</div>`;
    }
    const errs = (data.errors || []).map(e => e.split(':')[0] + ' unavailable');
    const foot = [...stale, ...errs].join('  ·  ');
    if (foot) html += `<div class="u-foot">${foot}</div>`;
    box.innerHTML = html;
    place(); // the box's size can change with the text, so keep it on screen
    schedule(now);
  }

  // Keep the countdowns live: redraw every 15 s, every second in a window's last 10 minutes, and exactly when a
  // window resets, so it flips to 100% on the spot. A minute after a reset, fetch again for the real numbers.
  let tick = 0, refetch = 0;
  function schedule(now) {
    clearTimeout(tick);
    const resets = (data && data.limits || []).map(l => l.resets_at ? Date.parse(l.resets_at) : 0).filter(t => t > now);
    const next = resets.length ? Math.min(...resets) : Infinity;
    const wait = next - now <= 10 * 60000 ? 1000 - now % 1000 : 15000;
    tick = setTimeout(render, Math.min(wait, next - now + 50));
    if (next - now <= 15000 && !refetch) refetch = setTimeout(() => { refetch = 0; load(); }, next - now + 60000);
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
      l.applyUserProperties = p => {
        apply.call(l, p);
        if (p.usagepos && spot && spot.base !== p.usagepos.value) { spot = null; drag = null; saveSpot(); }
        render();
      };
    }
    load();
    setInterval(load, FETCH_MS);
    addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  }

  return { init, render };
})();
